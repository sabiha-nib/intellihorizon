// Persistence for agent runs: traces for observability, and idempotency (a run with a known key returns its result).
import type { D1Database } from "@cloudflare/workers-types";

import { execute, type Plan, type Registry, type RunOptions, type RunState, type Trace } from "./framework";

export async function runAndStore(DB: D1Database, reg: Registry, plan: Plan<RunState>, input: unknown, opts: RunOptions & { userId?: string | null; idemKey?: string | null } = {}) {
  if (opts.idemKey) {
    const prev = await DB.prepare("SELECT trace, result FROM agent_runs WHERE idem_key = ? AND status IN ('ok', 'partial')").bind(opts.idemKey).first<{ trace: string; result: string | null }>();
    if (prev?.result) return execute(reg, plan, input, { ...opts, previous: { trace: JSON.parse(prev.trace) as Trace, result: JSON.parse(prev.result) as RunState } });
  }
  const r = await execute(reg, plan, input, opts);
  const t = r.trace;
  // Inputs are never stored, and outputs only when an idempotency key needs them (they can hold a student's text);
  // the trace keeps agents, timings, evidence ids and decisions.
  await DB.prepare("INSERT INTO agent_runs (id, task_type, idem_key, user_id, status, trace, result, model_calls, ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(t.taskId, t.taskType, opts.idemKey ?? null, opts.userId ?? null, t.status, JSON.stringify(t), opts.idemKey && (t.status === "ok" || t.status === "partial") ? JSON.stringify({ input: null, out: r.state.out }) : null, t.totals.modelCalls, t.ms, new Date().toISOString())
    .run().catch(() => undefined);
  return r;
}

/** Aggregate observability for admin: success and failure rates, model calls and timing per task type and agent. */
export async function agentStats(DB: D1Database, sinceIso: string) {
  const rows = (await DB.prepare("SELECT task_type, status, trace, model_calls, ms FROM agent_runs WHERE created_at >= ? ORDER BY created_at DESC LIMIT 2000").bind(sinceIso).all<{ task_type: string; status: string; trace: string; model_calls: number; ms: number }>()).results ?? [];
  const byTask = new Map<string, { runs: number; ok: number; failed: number; modelCalls: number; ms: number[] }>();
  const byAgent = new Map<string, { runs: number; failed: number; retries: number; ms: number[] }>();
  for (const r of rows) {
    const t = byTask.get(r.task_type) ?? { runs: 0, ok: 0, failed: 0, modelCalls: 0, ms: [] };
    t.runs++; if (r.status === "ok" || r.status === "partial") t.ok++; else if (r.status === "failed") t.failed++;
    t.modelCalls += Number(r.model_calls); t.ms.push(Number(r.ms)); byTask.set(r.task_type, t);
    try {
      for (const s of (JSON.parse(r.trace) as Trace).steps) {
        if (s.status === "skipped") continue;
        const a = byAgent.get(s.agent) ?? { runs: 0, failed: 0, retries: 0, ms: [] };
        a.runs++; if (s.status === "failed") a.failed++; a.retries += Math.max(0, s.attempts - 1); a.ms.push(s.ms); byAgent.set(s.agent, a);
      }
    } catch { /* a malformed trace is skipped */ }
  }
  const p50 = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 0);
  return {
    tasks: [...byTask].map(([task, v]) => ({ task, runs: v.runs, successRate: v.runs ? v.ok / v.runs : 0, failureRate: v.runs ? v.failed / v.runs : 0, modelCalls: v.modelCalls, p50ms: p50(v.ms) })),
    agents: [...byAgent].map(([agent, v]) => ({ agent, runs: v.runs, failureRate: v.runs ? v.failed / v.runs : 0, retries: v.retries, p50ms: p50(v.ms) })),
  };
}
