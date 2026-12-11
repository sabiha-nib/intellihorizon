// Application-native workflow engine (chosen over n8n / Zapier / Make: no extra hosting or cost, student data stays in
// the app's own database, workflows are typed code reviewed like the rest of the app; see docs/AI-ECOSYSTEM.md).
//
// A workflow is versioned, typed code: a trigger (an event type), an input schema and a list of steps. Steps are
// actions from a fixed registry (no user code runs), conditions, parallel groups, delays and human approvals.
// Reliability: every trigger is an event with a dedup key (a repeated delivery is ignored); each (workflow, event)
// has exactly one run; finished steps are recorded, so an interrupted run resumes at the next step; a failing step is
// retried with backoff, then the run waits and is retried later, and after MAX_ATTEMPTS it is dead-lettered and
// reported. Vercel has no background worker, so due runs are advanced by tick(), called on students' own requests
// and by the cron endpoint.
import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";

export type WfState = Record<string, unknown> & { event: Record<string, unknown> };
export type ActionCtx = { DB: D1Database; userId: string | null; runId: string; state: WfState; now: () => Date; services: Record<string, unknown> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- args are validated by each action's zod schema before run() is called
export type Action = { id: string; description: string; args: z.ZodTypeAny; run: (ctx: ActionCtx, args: any) => Promise<unknown> };

export type StepDef =
  | { id: string; kind: "action"; action: string; args?: (s: WfState) => unknown; when?: (s: WfState) => boolean; retries?: number }
  | { id: string; kind: "parallel"; steps: Extract<StepDef, { kind: "action" }>[]; when?: (s: WfState) => boolean }
  | { id: string; kind: "delay"; ms: (s: WfState) => number; when?: (s: WfState) => boolean }
  | { id: string; kind: "approval"; reason: string; when?: (s: WfState) => boolean };

export type Workflow = { id: string; version: number; trigger: string; description: string; input: z.ZodTypeAny; steps: StepDef[] };

export const MAX_ATTEMPTS = 4;
const iso = (d: Date) => d.toISOString();

export class WorkflowEngine {
  private actions = new Map<string, Action>();
  private workflows = new Map<string, Workflow>();
  constructor(private opts: { now?: () => Date; sleep?: (ms: number) => Promise<void>; services?: Record<string, unknown>; notify?: (msg: string) => Promise<void> } = {}) {}
  private now() { return (this.opts.now ?? (() => new Date()))(); }

  action(a: Action) { if (this.actions.has(a.id)) throw new Error(`action_exists:${a.id}`); this.actions.set(a.id, a); return this; }
  define(w: Workflow) {
    if (this.workflows.has(w.id)) throw new Error(`workflow_exists:${w.id}`);
    const ids = new Set<string>();
    const check = (s: StepDef) => { if (ids.has(s.id)) throw new Error(`duplicate_step:${w.id}:${s.id}`); ids.add(s.id); if (s.kind === "action" && !this.actions.has(s.action)) throw new Error(`unknown_action:${s.action}`); if (s.kind === "parallel") s.steps.forEach(check); };
    w.steps.forEach(check);
    this.workflows.set(w.id, w);
    return this;
  }
  list() { return [...this.workflows.values()].map((w) => ({ id: w.id, version: w.version, trigger: w.trigger, description: w.description, steps: w.steps.map((s) => `${s.kind}:${s.id}`) })); }
  triggers() { return [...new Set([...this.workflows.values()].map((w) => w.trigger))]; }

  /** Records an event once (by dedupKey) and starts every workflow it triggers. A repeated event returns duplicate: true and starts nothing. */
  async emit(DB: D1Database, type: string, dedupKey: string, userId: string | null, payload: Record<string, unknown>): Promise<{ duplicate: boolean; runs: string[] }> {
    const flows = [...this.workflows.values()].filter((w) => w.trigger === type);
    if (!flows.length) throw new Error(`no_workflow_for:${type}`);
    const eventId = crypto.randomUUID();
    const ins = await DB.prepare("INSERT INTO wf_events (id, type, dedup_key, user_id, payload, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (dedup_key) DO NOTHING")
      .bind(eventId, type, dedupKey, userId, JSON.stringify(payload), iso(this.now())).run();
    if (!Number(ins.meta?.changes ?? 0)) return { duplicate: true, runs: [] };
    const runs: string[] = [];
    for (const w of flows) {
      const parsed = w.input.safeParse(payload);
      const id = crypto.randomUUID(), ts = iso(this.now());
      await DB.prepare("INSERT INTO wf_runs (id, workflow, version, event_id, user_id, status, step_index, state, attempts, run_after, last_error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 0, NULL, ?, ?, ?) ON CONFLICT (workflow, event_id) DO NOTHING")
        .bind(id, w.id, w.version, eventId, userId, parsed.success ? "running" : "failed", JSON.stringify({ event: parsed.success ? parsed.data : payload }), parsed.success ? null : `invalid_input: ${parsed.error.issues[0]?.message ?? ""}`.slice(0, 300), ts, ts).run();
      runs.push(id);
      if (parsed.success) await this.advance(DB, id);
    }
    return { duplicate: false, runs };
  }

  /** Runs a workflow from its current step until it finishes, waits, needs approval or fails. Safe to call twice. */
  async advance(DB: D1Database, runId: string): Promise<string> {
    const run = await DB.prepare("SELECT id, workflow, version, user_id, status, step_index, state, attempts, updated_at FROM wf_runs WHERE id = ?").bind(runId)
      .first<{ id: string; workflow: string; version: number; user_id: string | null; status: string; step_index: number; state: string; attempts: number; updated_at: string }>();
    if (!run) throw new Error("run_not_found");
    if (["succeeded", "dead", "cancelled", "awaiting_approval"].includes(run.status)) return run.status;
    const w = this.workflows.get(run.workflow);
    if (!w || w.version !== Number(run.version)) { await this.set(DB, runId, { status: "failed", last_error: "workflow_version_missing" }); return "failed"; }
    // Claim the run so two concurrent callers don't both execute it.
    // Optimistic claim: only the caller that still sees the run as it was read may proceed.
    const stamp = `${iso(this.now())}#${crypto.randomUUID().slice(0, 8)}`;
    const claim = await DB.prepare("UPDATE wf_runs SET status = 'running', updated_at = ? WHERE id = ? AND status IN ('running', 'waiting', 'failed') AND updated_at = ?").bind(stamp, runId, run.updated_at).run();
    if (!Number(claim.meta?.changes ?? 0)) return "busy";
    const state = JSON.parse(run.state) as WfState;
    let i = Number(run.step_index);
    while (i < w.steps.length) {
      const s = w.steps[i];
      if (s.when && !s.when(state)) { await this.record(DB, runId, i, s.id, "skipped", null, 0, 1); i++; await this.set(DB, runId, { step_index: i, state }); continue; }
      if (s.kind === "delay") {
        if (state[`__delay_${s.id}`]) { i++; await this.set(DB, runId, { step_index: i, state }); continue; }
        state[`__delay_${s.id}`] = true;
        const at = new Date(this.now().getTime() + s.ms(state));
        await this.record(DB, runId, i, s.id, "waiting", { until: iso(at) }, 0, 1);
        await this.set(DB, runId, { status: "waiting", run_after: iso(at), state, step_index: i });
        return "waiting";
      }
      if (s.kind === "approval") {
        const decision = state[`__approval_${s.id}`] as { approved: boolean; by: string } | undefined;
        if (!decision) {
          await DB.prepare("INSERT INTO wf_outputs (id, run_id, user_id, kind, ref, body, status, created_at) VALUES (?, ?, COALESCE(?, (SELECT user_id FROM wf_runs WHERE id = ?)), 'approval_request', ?, ?, 'open', ?) ON CONFLICT DO NOTHING")
            .bind(crypto.randomUUID(), runId, run.user_id, runId, s.id, JSON.stringify({ reason: s.reason, workflow: w.id }), iso(this.now())).run().catch(() => undefined);
          await this.set(DB, runId, { status: "awaiting_approval", state, step_index: i });
          return "awaiting_approval";
        }
        await this.record(DB, runId, i, s.id, decision.approved ? "approved" : "rejected", decision, 0, 1);
        if (!decision.approved) { await this.set(DB, runId, { status: "cancelled", state, last_error: "rejected_by_reviewer" }); return "cancelled"; }
        i++; await this.set(DB, runId, { step_index: i, state }); continue;
      }
      const group = s.kind === "parallel" ? s.steps : [s];
      try {
        const outs = await Promise.all(group.map((a) => this.runAction(DB, run, state, a, i)));
        group.forEach((a, k) => { state[a.id] = outs[k]; });
      } catch (e) {
        const attempts = Number(run.attempts) + 1;
        const msg = (e as Error).message.slice(0, 300);
        if (attempts >= MAX_ATTEMPTS) {
          await this.set(DB, runId, { status: "dead", attempts, last_error: msg, state });
          await this.opts.notify?.(`workflow ${w.id} run ${runId} dead-lettered at step ${s.id}: ${msg}`).catch(() => undefined);
          return "dead";
        }
        const backoff = 60_000 * 2 ** (attempts - 1);
        await this.set(DB, runId, { status: "failed", attempts, last_error: msg, run_after: iso(new Date(this.now().getTime() + backoff)), state, step_index: i });
        return "failed";
      }
      i++;
      await this.set(DB, runId, { step_index: i, state, attempts: 0 });
    }
    await this.set(DB, runId, { status: "succeeded", state, run_after: null, last_error: null });
    return "succeeded";
  }

  private async runAction(DB: D1Database, run: { id: string; user_id: string | null }, state: WfState, s: Extract<StepDef, { kind: "action" }>, index: number) {
    if (s.when && !s.when(state)) { await this.record(DB, run.id, index, s.id, "skipped", null, 0, 1); return null; }
    const a = this.actions.get(s.action)!;
    const args = a.args.parse(s.args ? s.args(state) : {});
    const tries = 1 + (s.retries ?? 1);
    let last: unknown;
    for (let k = 1; k <= tries; k++) {
      const t0 = Date.now();
      try {
        const out = await a.run({ DB, userId: run.user_id, runId: run.id, state, now: () => this.now(), services: this.opts.services ?? {} }, args);
        await this.record(DB, run.id, index, s.id, "ok", out, Date.now() - t0, k);
        return out;
      } catch (e) {
        last = e;
        await this.record(DB, run.id, index, s.id, "error", { error: (e as Error).message.slice(0, 200) }, Date.now() - t0, k);
        if (k < tries) await (this.opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(100 * 2 ** (k - 1));
      }
    }
    throw last;
  }

  private async record(DB: D1Database, runId: string, index: number, step: string, status: string, output: unknown, ms: number, attempt: number) {
    await DB.prepare("INSERT INTO wf_steps (run_id, step_index, step, status, output, ms, attempt, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (run_id, step_index, step, attempt) DO UPDATE SET status = excluded.status, output = excluded.output, ms = excluded.ms, at = excluded.at")
      .bind(runId, index, step, status, output === null || output === undefined ? null : JSON.stringify(output).slice(0, 4000), ms, attempt, iso(this.now())).run();
  }

  private async set(DB: D1Database, runId: string, f: { status?: string; step_index?: number; state?: WfState; attempts?: number; run_after?: string | null; last_error?: string | null }) {
    const cols: string[] = [], vals: unknown[] = [];
    if (f.status !== undefined) { cols.push("status = ?"); vals.push(f.status); }
    if (f.step_index !== undefined) { cols.push("step_index = ?"); vals.push(f.step_index); }
    if (f.state !== undefined) { cols.push("state = ?"); vals.push(JSON.stringify(f.state)); }
    if (f.attempts !== undefined) { cols.push("attempts = ?"); vals.push(f.attempts); }
    if (f.run_after !== undefined) { cols.push("run_after = ?"); vals.push(f.run_after); }
    if (f.last_error !== undefined) { cols.push("last_error = ?"); vals.push(f.last_error); }
    cols.push("updated_at = ?"); vals.push(iso(this.now()));
    await DB.prepare(`UPDATE wf_runs SET ${cols.join(", ")} WHERE id = ?`).bind(...vals, runId).run();
  }

  /** Advances runs whose wait or retry time has come. Bounded per call so a student's request stays fast. */
  async tick(DB: D1Database, opts: { userId?: string | null; limit?: number } = {}): Promise<{ advanced: number }> {
    const rows = (await DB.prepare(`SELECT id FROM wf_runs WHERE status IN ('waiting', 'failed') AND run_after IS NOT NULL AND run_after <= ? ${opts.userId ? "AND user_id = ?" : ""} ORDER BY run_after LIMIT ?`)
      .bind(...[iso(this.now()), ...(opts.userId ? [opts.userId] : []), opts.limit ?? 5]).all<{ id: string }>()).results ?? [];
    for (const r of rows) await this.advance(DB, r.id).catch(() => undefined);
    return { advanced: rows.length };
  }

  async cancel(DB: D1Database, runId: string) { await this.set(DB, runId, { status: "cancelled", run_after: null }); }

  /** Records a reviewer's decision on an approval step and continues the run. */
  async decide(DB: D1Database, runId: string, step: string, approved: boolean, by: string) {
    const r = await DB.prepare("SELECT state, status FROM wf_runs WHERE id = ?").bind(runId).first<{ state: string; status: string }>();
    if (!r || r.status !== "awaiting_approval") throw new Error("not_awaiting_approval");
    const state = JSON.parse(r.state) as WfState;
    state[`__approval_${step}`] = { approved, by };
    await DB.prepare("UPDATE wf_outputs SET status = ? WHERE run_id = ? AND kind = 'approval_request' AND ref = ?").bind(approved ? "approved" : "rejected", runId, step).run();
    await this.set(DB, runId, { status: "running", state });
    return this.advance(DB, runId);
  }
}
