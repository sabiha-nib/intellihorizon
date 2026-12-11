// Learning Coach: the student-facing side of the agents and workflows. Profile and next steps come from graded
// answers only; workflow outputs (Mistake Replay, interventions, revision sessions, tutor-session summaries) are read
// here and acted on elsewhere in the app. Admin observability and approvals are at the bottom.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { D1Database } from "@cloudflare/workers-types";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { studentContext } from "../curriculum/student.server";
import { runTask } from "../agents/runtime.server";
import { agentStats } from "../agents/store.server";
import { execute } from "../agents/framework";
import { buildRegistry } from "../agents/agents";
import { aiAvailable } from "../ai/orchestrator.server";
import { compareScores, type Evidence } from "../learning/adaptive";
import { appEngine } from "../workflows/hooks.server";
import { MAX_BYTES, b64ToBytes, sniff } from "./upload.functions";
import { emitEndedSessions } from "../workflows/definitions";

type Fail = { ok: false; code: string };
const fail = (code: string): Fail => ({ ok: false, code });
type Env = Record<string, string | undefined>;
/** JSON-safe value for server-function results (the framework checks results are serialisable). */
export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
const json = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null)) as Json;

async function guard() {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (!sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, env: bindings() as unknown as Env, error: null } as const;
}

async function evidence(DB: D1Database, userId: string): Promise<{ ev: Evidence[]; titles: Record<string, string> }> {
  const rows = (await DB.prepare("SELECT a.chapter_id, a.correct, a.misconception, a.created_at, a.latency_ms, a.hint_used, q.difficulty, q.type, c.title FROM attempts a JOIN questions q ON q.id = a.question_id JOIN chapters c ON c.id = a.chapter_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 600")
    .bind(userId).all<{ chapter_id: string; correct: number; misconception: string | null; created_at: string; latency_ms: number | null; hint_used: number | null; difficulty: number | null; type: string; title: string }>()).results ?? [];
  const titles: Record<string, string> = {};
  for (const r of rows) titles[r.chapter_id] = r.title;
  return { titles, ev: rows.map((r) => ({ topic: r.chapter_id, correct: !!Number(r.correct), difficulty: r.difficulty === null ? null : Number(r.difficulty), latencyMs: r.latency_ms === null ? null : Number(r.latency_ms), hintUsed: r.hint_used === null ? null : !!Number(r.hint_used), misconception: r.misconception, bloom: r.type === "numeric" ? "apply" : "remember", at: r.created_at })) };
}

/** Profile, next steps and workflow outputs. Also lets due workflows advance (no background worker on Vercel). */
export const coachOverview = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard();
  if (g.error) return g.error;
  const e = appEngine();
  // Housekeeping, bounded and never blocking the page: finished tutor sessions, today's revision, due runs.
  await emitEndedSessions(g.DB, e, g.me.id).catch(() => 0);
  const day = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
  const due = await g.DB.prepare("SELECT COUNT(*) AS n FROM review_state WHERE user_id = ? AND due_at <= ?").bind(g.me.id, new Date().toISOString()).first<{ n: number }>();
  if (Number(due?.n ?? 0) > 0) await e.emit(g.DB, "revision_due", `revision:${g.me.id}:${day}`, g.me.id, { day }).catch(() => undefined);
  await e.tick(g.DB, { userId: g.me.id, limit: 3 }).catch(() => undefined);

  const { ev, titles } = await evidence(g.DB, g.me.id);
  const r = await runTask("learning_plan", { history: ev, titles }, { DB: g.DB, env: g.env, userId: g.me.id });
  const outputs = (await g.DB.prepare("SELECT id, kind, ref, body, status, due_at, created_at FROM wf_outputs WHERE user_id = ? AND status = 'open' AND kind <> 'approval_request' ORDER BY created_at DESC LIMIT 40").bind(g.me.id)
    .all<{ id: string; kind: string; ref: string | null; body: string; status: string; due_at: string | null; created_at: string }>()).results ?? [];
  return {
    ok: true as const,
    profile: json(r.state.out.profile),
    recommendations: json((r.state.out.adapt as { recommendations: unknown[] } | undefined)?.recommendations ?? []),
    titles,
    outputs: outputs.map((o) => ({ ...o, body: JSON.parse(o.body) as Json })),
    trace: { taskId: r.trace.taskId, agents: r.trace.steps.map((s) => s.agent), ms: r.trace.ms, modelCalls: r.trace.totals.modelCalls },
  };
});

export const dismissOutput = createServerFn({ method: "POST" }).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data }) => {
  const g = await guard();
  if (g.error) return g.error;
  await g.DB.prepare("UPDATE wf_outputs SET status = 'done' WHERE id = ? AND user_id = ?").bind(data.id, g.me.id).run();
  return { ok: true as const };
});

/** Handwritten or typed mathematics: read (photo needs a vision provider), check each step exactly, explain the first wrong one. */
export const analyzeWorking = createServerFn({ method: "POST" })
  .inputValidator(z.object({ transcript: z.string().max(4000).nullable().default(null), image: z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().max(Math.ceil((MAX_BYTES * 4) / 3) + 8) }).nullable().default(null), lang: z.enum(["bn", "en"]).default("bn") }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    if (!data.transcript && !data.image) return fail("empty");
    if (data.image && !aiAvailable(g.env, { vision: true })) return fail("photo_reading_off");
    // Same photo rules as the existing photo reader: one shared hourly budget for photos, size cap, real image bytes.
    if (!(await rateLimit(data.image ? `photo:${g.me.id}` : `working:${g.me.id}`, data.image ? 15 : 30, 3600))) return fail("rate_limited");
    if (data.image) {
      let bytes: Uint8Array;
      try { bytes = b64ToBytes(data.image.base64); } catch { return fail("bad_image"); }
      if (bytes.length > MAX_BYTES) return fail("too_large");
      if (sniff(bytes) !== data.image.mime) return fail("bad_image");
    }
    const student = await studentContext(g.DB, g.me.id);
    const r = await runTask("math_photo", { image: data.image, transcript: data.transcript, grade: student.grade, medium: student.medium, lang: data.lang, topicTerms: [] }, { DB: g.DB, env: g.env, userId: g.me.id });
    const read = r.state.out.read as { transcript: string; uncertain: string[]; steps: { line: string; status: string }[]; firstWrong: number | null; needsConfirmation: boolean } | undefined;
    if (!read) return fail(r.trace.steps[0]?.error?.includes("unreadable") ? "unreadable" : "reader_unavailable");
    return { ok: true as const, ...read, explanation: json(r.state.out.teach), quality: json(r.state.out.quality), trace: { taskId: r.trace.taskId, agents: r.trace.steps.filter((s) => s.status !== "skipped").map((s) => s.agent), ms: r.trace.ms } };
  });

/** Voice turn: the browser's speech recogniser gives a transcript; this cleans it and finds its language and search words. */
export const voiceTurn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ transcript: z.string().min(1).max(2000), recognizerLang: z.enum(["bn-BD", "en-US", "en-GB", "unknown"]).default("unknown") }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    if (!(await rateLimit(`voice:${g.me.id}`, 120, 3600))) return fail("rate_limited");
    const r = await execute(buildRegistry(), { taskType: "voice_turn", steps: [{ id: "voice", agent: "voice", input: () => data }] }, data);
    if (r.trace.status !== "ok") return fail("unavailable_now");
    return { ok: true as const, voice: json(r.state.out.voice) };
  });

/** Career Navigator: exploratory pathways from stated interests, linked to chapters in the student's own books. */
export const exploreCareers = createServerFn({ method: "POST" })
  .inputValidator(z.object({ interests: z.array(z.string().min(1).max(60)).min(1).max(6) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    if (!(await rateLimit(`career:${g.me.id}`, 30, 3600))) return fail("rate_limited");
    const student = await studentContext(g.DB, g.me.id);
    const { ev } = await evidence(g.DB, g.me.id);
    const r = await runTask("career", { interests: data.interests, grade: student.grade ?? 7, history: ev }, { DB: g.DB, env: g.env, userId: g.me.id });
    return { ok: true as const, career: json(r.state.out.career), strengths: ((r.state.out.profile as { topics?: { topic: string; status: string }[] } | undefined)?.topics ?? []).filter((t) => t.status === "secure").map((t) => t.topic) };
  });

/** Observed score change on one chapter: answers before a date against answers after it. Never a causal claim. */
export const scoreChange = createServerFn({ method: "POST" })
  .inputValidator(z.object({ chapterId: z.string().uuid(), since: z.string().datetime() }))
  .handler(async ({ data }) => {
    const g = await guard();
    if (g.error) return g.error;
    if (!(await rateLimit(`score:${g.me.id}`, 120, 3600))) return fail("rate_limited");
    const { ev } = await evidence(g.DB, g.me.id);
    const mine = ev.filter((e) => e.topic === data.chapterId);
    return { ok: true as const, comparison: json(compareScores(data.chapterId, mine.filter((e) => e.at <= data.since), mine.filter((e) => e.at > data.since))) };
  });

export const markChapterDone = createServerFn({ method: "POST" }).inputValidator(z.object({ chapterId: z.string().uuid() })).handler(async ({ data }) => {
  const g = await guard();
  if (g.error) return g.error;
  if (!(await rateLimit(`chapterdone:${g.me.id}`, 30, 3600))) return fail("rate_limited");
  const { runs } = await appEngine().emit(g.DB, "chapter_completed", `chapter:${g.me.id}:${data.chapterId}:${new Date().toISOString().slice(0, 10)}`, g.me.id, { chapterId: data.chapterId });
  const out = runs.length ? await g.DB.prepare("SELECT s.output FROM wf_steps s WHERE s.run_id = ? AND s.step = 'verify'").bind(runs[0]).first<{ output: string }>() : null;
  return { ok: true as const, verified: out ? (JSON.parse(out.output) as Json) : null };
});

/* ─────────── Admin: observability and approvals ─────────── */

export const aiObservability = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  if (!DB || !sameOrigin()) return fail("unavailable_now");
  if (!(await requireAdmin())) return fail("not_admin");
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [agents, wf, dead, approvals] = await Promise.all([
    agentStats(DB, since),
    DB.prepare("SELECT workflow, status, COUNT(*) AS n FROM wf_runs WHERE created_at >= ? GROUP BY workflow, status ORDER BY workflow").bind(since).all<{ workflow: string; status: string; n: number }>(),
    DB.prepare("SELECT id, workflow, last_error, updated_at FROM wf_runs WHERE status = 'dead' ORDER BY updated_at DESC LIMIT 20").all<{ id: string; workflow: string; last_error: string | null; updated_at: string }>(),
    DB.prepare("SELECT o.run_id, o.ref, o.body, o.created_at FROM wf_outputs o WHERE o.kind = 'approval_request' AND o.status = 'open' ORDER BY o.created_at LIMIT 50").all<{ run_id: string; ref: string; body: string; created_at: string }>(),
  ]);
  const dupes = await DB.prepare("SELECT COUNT(*) AS n FROM wf_events WHERE created_at >= ?").bind(since).first<{ n: number }>();
  return { ok: true as const, agents, workflows: wf.results ?? [], dead: dead.results ?? [], approvals: (approvals.results ?? []).map((a) => ({ ...a, body: JSON.parse(a.body) as Json })), events: Number(dupes?.n ?? 0), registry: json(buildRegistry().list()), definitions: json(appEngine().list()) };
});

export const decideApproval = createServerFn({ method: "POST" })
  .inputValidator(z.object({ runId: z.string().uuid(), step: z.string().max(60), approved: z.boolean() }))
  .handler(async ({ data }) => {
    const { DB } = bindings();
    if (!DB || !sameOrigin()) return fail("unavailable_now");
    const admin = await requireAdmin();
    if (!admin) return fail("not_admin");
    try { return { ok: true as const, status: await appEngine().decide(DB, data.runId, data.step, data.approved, admin.id) }; }
    catch (e) { return fail((e as Error).message); }
  });
