// IntelliHorizon agent framework. A small, typed orchestration layer, not a free-form agent chat:
//   - agents are registered with a declared responsibility, capabilities, the tools they may use, and zod contracts
//     for input and output (messages between agents are validated at every step);
//   - a run executes a static plan (a DAG of steps chosen by the supervisor for the task type): steps whose
//     dependencies are done run in parallel; a step can be conditional; nothing can add steps at run time, so agents
//     cannot create loops;
//   - every run has hard budgets (steps, wall time, model calls, tokens, retries, tool depth) and can be cancelled;
//   - every step is traced (agent, status, timings, attempts, tool and model calls, evidence ids, errors), and a
//     run with an idempotency key that already finished returns its stored result instead of running twice.
// Deterministic agents are plain code. LLM agents call the existing provider orchestrator (ai/orchestrator.server.ts),
// so daily caps, spending limits and ai_requests logging stay in one place.
import { z } from "zod";

export type AgentKind = "deterministic" | "llm" | "human";
export type Budgets = { maxSteps: number; maxDurationMs: number; maxModelCalls: number; maxTokens: number; maxRetries: number; maxToolDepth: number };
export const DEFAULT_BUDGETS: Budgets = { maxSteps: 12, maxDurationMs: 45000, maxModelCalls: 4, maxTokens: 12000, maxRetries: 2, maxToolDepth: 3 };

export class BudgetExceeded extends Error {
  constructor(public budget: keyof Budgets, detail = "") { super(`budget_exceeded:${budget}${detail ? `:${detail}` : ""}`); }
}
export class PermissionDenied extends Error {
  constructor(public agent: string, public tool: string) { super(`permission_denied:${agent}:${tool}`); }
}
export class Cancelled extends Error { constructor() { super("cancelled"); } }
export class StepTimeout extends Error { constructor(public step: string, ms: number) { super(`timeout:${step}:${ms}ms`); } }
/** An agent throws this for a failure worth retrying (a provider hiccup); anything else fails the step at once. */
export class Retryable extends Error {}

export type ToolSpec<A = unknown, R = unknown> = { id: string; description: string; args: z.ZodType<A>; run: (args: A, ctx: AgentContext) => Promise<R> };

export type TraceStep = {
  step: string; agent: string; kind: AgentKind; status: "ok" | "skipped" | "failed" | "awaiting_approval" | "cancelled";
  startedAt: number; ms: number; attempts: number; tools: { tool: string; ms: number; ok: boolean }[]; modelCalls: number; tokens: number;
  evidence: string[]; summary: string; error?: string;
};
export type Trace = {
  taskId: string; taskType: string; plan: string[]; status: "ok" | "partial" | "failed" | "cancelled" | "awaiting_approval" | "duplicate";
  startedAt: number; ms: number; steps: TraceStep[]; totals: { steps: number; modelCalls: number; tokens: number; retries: number; tools: number };
  budgets: Budgets; error?: string;
};

export type AgentContext = {
  taskId: string;
  agent: string;
  signal: AbortSignal;
  /** Call a registered tool. Only tools the agent declared are allowed; nested tool calls are depth-limited. */
  tool<R = unknown>(id: string, args: unknown): Promise<R>;
  /** Account for one model call (LLM agents call this before calling a provider). Throws when over budget. */
  chargeModel(tokens: number): void;
  /** Record evidence identifiers (passage ids, attempt ids) the step relied on. */
  evidence(...ids: (string | number)[]): void;
  /** Concise, student-safe note about what the step did (no hidden reasoning). */
  note(text: string): void;
  deadlineAt: number;
  services: Record<string, unknown>;
};

export type AgentSpec<I = unknown, O = unknown> = {
  id: string;
  responsibility: string;
  kind: AgentKind;
  capabilities: string[];
  tools: string[];
  input: z.ZodType<I>;
  output: z.ZodType<O>;
  timeoutMs: number;
  retries: number;
  run: (input: I, ctx: AgentContext) => Promise<O>;
};

export class Registry {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the registry holds agents of different input/output types; each is checked by its own zod schema
  private agents = new Map<string, AgentSpec<any, any>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same as above, for tools
  private tools = new Map<string, ToolSpec<any, any>>();
  register<I, O>(a: AgentSpec<I, O>): this {
    if (this.agents.has(a.id)) throw new Error(`agent_already_registered:${a.id}`);
    if (!a.responsibility.trim() || !a.capabilities.length) throw new Error(`agent_incomplete:${a.id}`);
    this.agents.set(a.id, a);
    return this;
  }
  registerTool<A, R>(t: ToolSpec<A, R>): this {
    if (this.tools.has(t.id)) throw new Error(`tool_already_registered:${t.id}`);
    this.tools.set(t.id, t);
    return this;
  }
  agent(id: string) { const a = this.agents.get(id); if (!a) throw new Error(`unknown_agent:${id}`); return a; }
  tool(id: string) { const t = this.tools.get(id); if (!t) throw new Error(`unknown_tool:${id}`); return t; }
  has(id: string) { return this.agents.has(id); }
  list() { return [...this.agents.values()].map((a) => ({ id: a.id, kind: a.kind, responsibility: a.responsibility, capabilities: a.capabilities, tools: a.tools })); }
  /** Capability discovery: agents that declare a capability, deterministic first (cheaper and reproducible). */
  withCapability(cap: string) { return [...this.agents.values()].filter((a) => a.capabilities.includes(cap)).sort((x, y) => Number(x.kind !== "deterministic") - Number(y.kind !== "deterministic")).map((a) => a.id); }
  /** Tool registry view (for documentation and tests). */
  listTools() { return [...this.tools.values()].map((t) => ({ id: t.id, description: t.description })); }
}

export type Step<S> = {
  id: string;
  agent: string;
  dependsOn?: string[];
  /** Build this step's input from the run state (outputs of earlier steps, keyed by step id, plus the task input). */
  input: (state: S) => unknown;
  /** Skip the step unless this holds (conditional routing). */
  when?: (state: S) => boolean;
  /** A failed optional step leaves the run "partial" instead of failing it. */
  optional?: boolean;
};
export type Plan<S> = { taskType: string; steps: Step<S>[] };
export type RunState = { input: unknown; out: Record<string, unknown> };

/** Rejects plans with unknown agents, duplicate ids, missing dependencies or cycles, before anything runs. */
export function validatePlan(reg: Registry, plan: Plan<RunState>, budgets: Budgets): void {
  const ids = new Set<string>();
  for (const s of plan.steps) {
    if (ids.has(s.id)) throw new Error(`duplicate_step:${s.id}`);
    ids.add(s.id);
    reg.agent(s.agent);
  }
  for (const s of plan.steps) for (const d of s.dependsOn ?? []) if (!ids.has(d)) throw new Error(`missing_dependency:${s.id}->${d}`);
  if (plan.steps.length > budgets.maxSteps) throw new BudgetExceeded("maxSteps", `${plan.steps.length}`);
  const seen = new Set<string>(), stack = new Set<string>();
  const byId = new Map(plan.steps.map((s) => [s.id, s]));
  const visit = (id: string) => {
    if (stack.has(id)) throw new Error(`cycle:${id}`);
    if (seen.has(id)) return;
    stack.add(id);
    for (const d of byId.get(id)!.dependsOn ?? []) visit(d);
    stack.delete(id); seen.add(id);
  };
  for (const s of plan.steps) visit(s.id);
}

export type RunOptions = {
  taskId?: string;
  budgets?: Partial<Budgets>;
  signal?: AbortSignal;
  services?: Record<string, unknown>;
  /** Stored result of an earlier run with the same idempotency key (looked up by the caller's store). */
  previous?: { trace: Trace; result: RunState } | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

/** Runs a plan. Never throws for agent failures: the trace says what happened. Throws only for an invalid plan. */
export async function execute(reg: Registry, plan: Plan<RunState>, input: unknown, opts: RunOptions = {}): Promise<{ trace: Trace; state: RunState }> {
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const budgets: Budgets = { ...DEFAULT_BUDGETS, ...opts.budgets };
  const taskId = opts.taskId ?? crypto.randomUUID();
  if (opts.previous) return { trace: { ...opts.previous.trace, status: "duplicate" }, state: opts.previous.result };
  validatePlan(reg, plan, budgets);
  const t0 = now();
  const deadlineAt = t0 + budgets.maxDurationMs;
  const state: RunState = { input, out: {} };
  const trace: Trace = { taskId, taskType: plan.taskType, plan: plan.steps.map((s) => `${s.id}:${s.agent}`), status: "ok", startedAt: t0, ms: 0, steps: [], totals: { steps: 0, modelCalls: 0, tokens: 0, retries: 0, tools: 0 }, budgets };
  const ac = new AbortController();
  const onAbort = () => ac.abort();
  opts.signal?.addEventListener("abort", onAbort);
  const done = new Set<string>(), failed = new Set<string>(), skipped = new Set<string>();
  let fatal: string | null = null, partial = false, waiting = false;

  const runStep = async (s: Step<RunState>): Promise<void> => {
    const a = reg.agent(s.agent);
    const rec: TraceStep = { step: s.id, agent: a.id, kind: a.kind, status: "ok", startedAt: now(), ms: 0, attempts: 0, tools: [], modelCalls: 0, tokens: 0, evidence: [], summary: "" };
    trace.steps.push(rec);
    if (s.when && !s.when(state)) { rec.status = "skipped"; skipped.add(s.id); return; }
    trace.totals.steps++;
    let depth = 0;
    const ctx: AgentContext = {
      taskId, agent: a.id, signal: ac.signal, deadlineAt, services: opts.services ?? {},
      tool: async <R>(id: string, args: unknown): Promise<R> => {
        if (!a.tools.includes(id)) throw new PermissionDenied(a.id, id);
        if (depth >= budgets.maxToolDepth) throw new BudgetExceeded("maxToolDepth");
        const t = reg.tool(id);
        const parsed = t.args.parse(args);
        depth++; trace.totals.tools++;
        const ts = now();
        try { const r = (await t.run(parsed, ctx)) as R; rec.tools.push({ tool: id, ms: now() - ts, ok: true }); return r; }
        catch (e) { rec.tools.push({ tool: id, ms: now() - ts, ok: false }); throw e; }
        finally { depth--; }
      },
      chargeModel: (tokens: number) => {
        if (trace.totals.modelCalls + 1 > budgets.maxModelCalls) throw new BudgetExceeded("maxModelCalls");
        if (trace.totals.tokens + tokens > budgets.maxTokens) throw new BudgetExceeded("maxTokens");
        trace.totals.modelCalls++; trace.totals.tokens += tokens; rec.modelCalls++; rec.tokens += tokens;
      },
      evidence: (...ids) => { for (const i of ids) rec.evidence.push(String(i)); },
      note: (t) => { rec.summary = t.slice(0, 240); },
    };
    let lastErr: unknown = null;
    const maxAttempts = 1 + Math.min(a.retries, budgets.maxRetries);
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (ac.signal.aborted) { rec.status = "cancelled"; rec.error = "cancelled"; failed.add(s.id); return; }
      rec.attempts = attempt;
      if (attempt > 1) { trace.totals.retries++; await sleep(Math.min(200 * 2 ** (attempt - 2), 2000)); }
      try {
        const left = deadlineAt - now();
        if (left <= 0) throw new BudgetExceeded("maxDurationMs");
        const inp = a.input.parse(s.input(state));
        const ms = Math.min(a.timeoutMs, left);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const out = await Promise.race([
          a.run(inp, ctx),
          new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new StepTimeout(s.id, ms)), ms); }),
          new Promise<never>((_, rej) => ac.signal.addEventListener("abort", () => rej(new Cancelled()), { once: true })),
        ]).finally(() => clearTimeout(timer));
        const parsed = a.output.parse(out);
        if (a.kind === "human" && (parsed as { approved?: boolean | null })?.approved == null) { rec.status = "awaiting_approval"; waiting = true; state.out[s.id] = parsed; return; }
        state.out[s.id] = parsed;
        // Never copy output content into the trace (it can contain a student's words): only its shape.
        if (!rec.summary) rec.summary = `ok: ${Object.keys((parsed as Record<string, unknown>) ?? {}).slice(0, 8).join(", ")}`;
        rec.status = "ok"; rec.error = undefined;
        done.add(s.id);
        return;
      } catch (e) {
        lastErr = e;
        rec.error = (e as Error).message?.slice(0, 200) ?? String(e);
        const retry = e instanceof Retryable || e instanceof StepTimeout;
        if (!retry || e instanceof BudgetExceeded || e instanceof Cancelled) break;
      } finally {
        rec.ms = now() - rec.startedAt;
      }
    }
    rec.status = lastErr instanceof Cancelled ? "cancelled" : "failed";
    failed.add(s.id);
    if (s.optional) partial = true; else fatal = fatal ?? `${s.id}: ${rec.error}`;
  };

  const pending = new Map(plan.steps.map((s) => [s.id, s]));
  try {
    while (pending.size && !fatal && !waiting) {
      if (ac.signal.aborted) { fatal = "cancelled"; break; }
      const ready = [...pending.values()].filter((s) => (s.dependsOn ?? []).every((d) => done.has(d) || skipped.has(d) || (failed.has(d) && plan.steps.find((x) => x.id === d)?.optional)));
      const blocked = [...pending.values()].filter((s) => (s.dependsOn ?? []).some((d) => failed.has(d) && !plan.steps.find((x) => x.id === d)?.optional));
      for (const b of blocked) { pending.delete(b.id); skipped.add(b.id); trace.steps.push({ step: b.id, agent: b.agent, kind: reg.agent(b.agent).kind, status: "skipped", startedAt: now(), ms: 0, attempts: 0, tools: [], modelCalls: 0, tokens: 0, evidence: [], summary: "dependency failed" }); }
      if (!ready.length) break;
      for (const s of ready) pending.delete(s.id);
      await Promise.all(ready.map(runStep));
    }
  } finally {
    opts.signal?.removeEventListener("abort", onAbort);
  }
  // Steps that never ran (the run failed, was cancelled or stopped for approval) are listed, so the trace is complete.
  for (const s of pending.values()) trace.steps.push({ step: s.id, agent: s.agent, kind: reg.agent(s.agent).kind, status: "skipped", startedAt: now(), ms: 0, attempts: 0, tools: [], modelCalls: 0, tokens: 0, evidence: [], summary: fatal ? "not run: an earlier step failed" : waiting ? "not run: waiting for approval" : "not run" });
  trace.ms = now() - t0;
  trace.status = ac.signal.aborted ? "cancelled" : fatal ? "failed" : waiting ? "awaiting_approval" : partial ? "partial" : "ok";
  if (fatal) trace.error = fatal;
  return { trace, state };
}
