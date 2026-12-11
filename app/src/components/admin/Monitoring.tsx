// Operations view: live model health (from this app's own recent calls) and recent errors (redacted, grouped).
import { useEffect, useState } from "react";

import { providerHealth, recentErrors, sendTestAlert } from "../../lib/api/monitor.functions";
import { call } from "../auth/messages";
import { Badge, Button } from "../universe/ui";

type H = Extract<Awaited<ReturnType<typeof providerHealth>>, { ok: true }>;
type E = Extract<Awaited<ReturnType<typeof recentErrors>>, { ok: true }>;
const TONE = { healthy: "mint", unknown: "neutral", degraded: "amber", down: "again", cooling_down: "amber" } as const;

export function Monitoring() {
  const [h, setH] = useState<H | null>(null);
  const [e, setE] = useState<E | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const testAlert = async () => {
    setAlertMsg("Sending…");
    const r = await call(sendTestAlert());
    if (!r.ok) return setAlertMsg(`Couldn't send: ${r.code}`);
    const x = r as { configured: boolean; delivered: boolean; status: number | null };
    setAlertMsg(!x.configured ? "No alert webhook is set (ALERT_WEBHOOK_URL, https). Nothing was sent." : x.delivered ? `The webhook accepted it (HTTP ${x.status}). Check that the message arrived in your channel; alerting is only confirmed once it has.` : `The webhook didn't accept it${x.status ? ` (HTTP ${x.status})` : ""}. Check the URL.`);
  };
  const load = () => {
    void call(providerHealth()).then((r) => (r.ok ? setH(r as H) : setErr(r.code)));
    void call(recentErrors()).then((r) => (r.ok ? setE(r as E) : setErr(r.code)));
  };
  useEffect(load, []);
  return (
    <div className="space-y-5" data-testid="monitoring">
      <div className="flex items-center justify-between gap-2"><h3 className="font-display text-lg font-bold">Model health (last 30 minutes)</h3><Button size="sm" variant="secondary" onClick={load}>Refresh</Button></div>
      {err && <p role="alert" className="text-again">{err}</p>}
      <p className="text-sm text-ink-mid">Judged from this app's own calls, not from whether a key is set. Degraded, down or cooling-down models are tried last automatically; a rate-limited model is left alone for a minute.</p>
      {!h ? <p>Loading…</p> : !h.models.length ? <p className="text-ink-mid">No AI provider is configured.</p> : (
        <table className="w-full text-left text-sm"><thead><tr className="text-ink-low">{["Model", "State", "Calls", "Failed", "p50", "p95", "Last result"].map((x) => <th key={x} className="py-1 pr-3 font-semibold">{x}</th>)}</tr></thead>
          <tbody>{h.models.map((m) => (
            <tr key={`${m.id}/${m.model}`} className="border-t border-line"><td className="py-1.5 pr-3">{m.id} · {m.model}{m.role === "fallback" ? " (fallback)" : ""}</td>
              <td className="pr-3"><Badge tone={TONE[m.health.state]}>{m.health.state.replace("_", " ")}</Badge></td><td className="pr-3 tnum">{m.health.calls}</td><td className="pr-3 tnum">{m.health.failures}</td>
              <td className="pr-3 tnum">{m.health.p50 != null ? `${(m.health.p50 / 1000).toFixed(1)} s` : "–"}</td><td className="pr-3 tnum">{m.health.p95 != null ? `${(m.health.p95 / 1000).toFixed(1)} s` : "–"}</td><td className="pr-3">{m.health.lastStatus ?? "–"}</td></tr>
          ))}</tbody></table>
      )}
      <h3 className="font-display text-lg font-bold">Recent errors (7 days)</h3>
      <p className="text-sm text-ink-mid">Messages are redacted before they are stored: no names, emails, phone numbers, ids, tokens or Bangla text. {e ? (e.alerting ? "Alerts go to the configured webhook (at most one per error per 10 minutes)." : "No alert webhook is configured (ALERT_WEBHOOK_URL), so nobody is notified; errors are only listed here and in the server log.") : ""}</p>
      <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={() => void testAlert()}>Send a test alert</Button>{alertMsg && <p role="status" className="text-sm" data-testid="test-alert">{alertMsg}</p>}</div>
      {!e ? <p>Loading…</p> : !e.errors.length ? <p className="text-ink-mid">No errors recorded.</p> : (
        <ul className="space-y-2">{e.errors.map((x) => (
          <li key={x.fingerprint + x.source} className="rounded-[12px] border border-line p-3 text-sm"><p className="font-semibold">{x.source} · {x.level} · ×{x.n} · last {x.last.slice(0, 16).replace("T", " ")}</p><p className="break-words">{x.message}</p><p className="text-ink-low">{x.route ?? ""} · request {x.request_id}</p></li>
        ))}</ul>
      )}
    </div>
  );
}
