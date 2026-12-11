import { useEffect, useState } from "react";

import { call } from "../auth/messages";
import { aiObservability, decideApproval } from "../../lib/api/coach.functions";

type Data = Extract<Awaited<ReturnType<typeof aiObservability>>, { ok: true }>;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Agents and workflows: success and failure rates, model calls, timings, dead-lettered runs and pending approvals. */
export function AgentOps() {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = () => void call(aiObservability()).then((r) => (r.ok ? setD(r as Data) : setMsg(r.code)));
  useEffect(load, []);
  const decide = async (runId: string, step: string, approved: boolean) => { const r = await call(decideApproval({ data: { runId, step, approved } })); setMsg(r.ok ? `Run ${runId.slice(0, 8)}: ${(r as { status: string }).status}` : r.code); load(); };
  if (!d) return <p>{msg ?? "Loading…"}</p>;
  const ag = d.agents as { tasks: { task: string; runs: number; successRate: number; failureRate: number; modelCalls: number; p50ms: number }[]; agents: { agent: string; runs: number; failureRate: number; retries: number; p50ms: number }[] };
  return (
    <div className="space-y-6" data-testid="agent-ops">
      <h2 className="font-display text-xl font-bold">Agents and workflows (last 7 days)</h2>
      {msg && <p role="status">{msg}</p>}
      <table className="w-full text-sm"><caption className="text-left font-semibold">Tasks</caption><thead><tr><th className="text-left">Task</th><th>Runs</th><th>Success</th><th>Failed</th><th>Model calls</th><th>Median ms</th></tr></thead>
        <tbody>{ag.tasks.map((t) => <tr key={t.task}><td>{t.task}</td><td>{t.runs}</td><td>{pct(t.successRate)}</td><td>{pct(t.failureRate)}</td><td>{t.modelCalls}</td><td>{t.p50ms}</td></tr>)}</tbody></table>
      <table className="w-full text-sm"><caption className="text-left font-semibold">Agents</caption><thead><tr><th className="text-left">Agent</th><th>Steps</th><th>Failed</th><th>Retries</th><th>Median ms</th></tr></thead>
        <tbody>{ag.agents.map((a) => <tr key={a.agent}><td>{a.agent}</td><td>{a.runs}</td><td>{pct(a.failureRate)}</td><td>{a.retries}</td><td>{a.p50ms}</td></tr>)}</tbody></table>
      <table className="w-full text-sm"><caption className="text-left font-semibold">Workflow runs</caption><thead><tr><th className="text-left">Workflow</th><th>Status</th><th>Runs</th></tr></thead>
        <tbody>{d.workflows.map((w) => <tr key={`${w.workflow}${w.status}`}><td>{w.workflow}</td><td>{w.status}</td><td>{w.n}</td></tr>)}</tbody></table>
      <p className="text-sm">{d.events} events received (repeated deliveries are ignored by their dedup key).</p>
      <section><h3 className="font-semibold">Dead-lettered runs</h3>{d.dead.length ? <ul className="text-sm">{d.dead.map((r) => <li key={r.id}>{r.workflow} · {r.last_error} · {r.updated_at}</li>)}</ul> : <p className="text-sm">None.</p>}</section>
      <section><h3 className="font-semibold">Waiting for approval</h3>{d.approvals.length ? <ul className="space-y-2 text-sm">{d.approvals.map((a) => <li key={a.run_id} className="flex flex-wrap items-center gap-2"><span>{JSON.stringify(a.body)}</span><button className="h-9 rounded-[10px] bg-right px-3 font-semibold text-sheet" onClick={() => void decide(a.run_id, a.ref, true)}>Approve</button><button className="h-9 rounded-[10px] border px-3" onClick={() => void decide(a.run_id, a.ref, false)}>Reject</button></li>)}</ul> : <p className="text-sm">Nothing waiting.</p>}</section>
    </div>
  );
}
