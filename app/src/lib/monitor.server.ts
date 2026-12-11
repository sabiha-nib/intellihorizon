// Server-side error recording: one structured JSON log line (Vercel keeps these), a row in app_errors for the admin
// view, and an optional alert webhook (ALERT_WEBHOOK_URL: Slack-compatible JSON), throttled per error fingerprint.
// Monitoring is not "active" until real events have been seen in production; this only provides the pipeline.
import { bindings } from "./bindings.server";
import { fingerprint, redact, type Level, type Source } from "./observability";

const ALERT_THROTTLE_MS = 10 * 60 * 1000;

/** Posts one Slack-compatible message to the alert webhook. Only https URLs; never throws. */
export async function postAlert(url: string, text: string, fetcher: typeof fetch = fetch): Promise<{ configured: boolean; delivered: boolean; status: number | null }> {
  const u = (url ?? "").trim();
  if (!u.startsWith("https://")) return { configured: false, delivered: false, status: null };
  try {
    const res = await fetcher(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(5000) });
    return { configured: true, delivered: res.ok, status: res.status };
  } catch {
    return { configured: true, delivered: false, status: null };
  }
}

export async function recordEvent(e: { level: Level; source: Source; message: string; route?: string | null; requestId?: string | null }, fetcher: typeof fetch = fetch): Promise<{ fingerprint: string; alerted: boolean }> {
  const message = redact(e.message);
  const route = e.route ? redact(e.route, 200).replace(/\?.*$/, "") : null;
  const fp = fingerprint(e.source, message);
  const requestId = e.requestId ?? crypto.randomUUID();
  const at = new Date().toISOString();
  console.log(JSON.stringify({ at, level: e.level, source: e.source, message, route, requestId, fingerprint: fp }));
  let alerted = false;
  try {
    const { DB } = bindings();
    if (!DB) return { fingerprint: fp, alerted };
    const recent = await DB.prepare("SELECT COUNT(*) AS n FROM app_errors WHERE fingerprint = ? AND created_at >= ?").bind(fp, new Date(Date.now() - ALERT_THROTTLE_MS).toISOString()).first<{ n: number }>();
    await DB.prepare("INSERT INTO app_errors (request_id, level, source, route, message, fingerprint, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(requestId, e.level, e.source, route, message, fp, at).run();
    const url = (process.env.ALERT_WEBHOOK_URL ?? "").trim();
    if (e.level === "error" && Number(recent?.n ?? 0) === 0) {
      alerted = (await postAlert(url, `IntelliHorizon ${e.source} error on ${route ?? "?"}: ${message} (request ${requestId}, fingerprint ${fp})`, fetcher)).delivered;
    }
  } catch {
    // Monitoring must never break the request it is reporting on.
  }
  return { fingerprint: fp, alerted };
}
