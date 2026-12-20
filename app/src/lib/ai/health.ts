// Provider health from the app's own request log (ai_requests), never from "a key is set". Pure, unit-tested.
export type CallRow = { provider: string; model: string; status: string; latency_ms: number | null; created_at: string };
export type Health = { calls: number; ok: number; failures: number; failRate: number; lastStatus: string | null; lastAt: string | null; p50: number | null; p95: number | null; state: "unknown" | "healthy" | "degraded" | "down" | "cooling_down" };

export const WINDOW_MS = 30 * 60 * 1000;
export const RATE_LIMIT_COOLDOWN_MS = 60 * 1000;
/** How far back routing remembers a model that hangs or fails: a quiet site may see one question an hour. */
export const MEMORY_MS = 6 * 60 * 60 * 1000;
const FAIL = new Set(["timeout", "provider_error", "rate_limited", "network", "auth", "bad_response"]);

const pct = (xs: number[], p: number) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

/** Health of one model over the last 30 minutes. "cooling_down": rate-limited less than a minute ago (back off). */
export function healthOf(rows: CallRow[], provider: string, model: string, now = Date.now()): Health {
  const mine = rows.filter((r) => r.provider === provider && r.model === model && now - Date.parse(r.created_at) <= WINDOW_MS)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const counted = mine.filter((r) => r.status === "ok" || FAIL.has(r.status));
  const ok = counted.filter((r) => r.status === "ok").length;
  const failures = counted.length - ok;
  const last = mine[0] ?? null;
  const lat = mine.filter((r) => r.status === "ok" && r.latency_ms != null).map((r) => Number(r.latency_ms));
  const failRate = counted.length ? failures / counted.length : 0;
  const lastThree = counted.slice(0, 3);
  const state: Health["state"] =
    last?.status === "rate_limited" && now - Date.parse(last.created_at) < RATE_LIMIT_COOLDOWN_MS ? "cooling_down"
    : lastThree.length === 3 && lastThree.every((r) => r.status !== "ok") ? "down"
    : counted.length >= 5 && failRate >= 0.7 ? "degraded"
    : counted.length ? "healthy" : "unknown";
  return { calls: counted.length, ok, failures, failRate: Math.round(failRate * 100) / 100, lastStatus: last?.status ?? null, lastAt: last?.created_at ?? null, p50: pct(lat, 0.5), p95: pct(lat, 0.95), state };
}

/**
 * Order to try models in: the configured order, except that models currently degraded, down or cooling down move to
 * the back (still tried as a last resort). Stable, so equally healthy models keep the owner's configured order.
 */
export function rankByHealth<T extends { id: string; model: string }>(tries: T[], rows: CallRow[], now = Date.now()): T[] {
  const bad = (t: T) => { const s = healthOf(rows, t.id, t.model, now).state; return s === "degraded" || s === "down" || s === "cooling_down" || failingLately(rows, t.id, t.model, now) ? 1 : 0; };
  return tries.map((t, i) => ({ t, i, b: bad(t) })).sort((a, b) => a.b - b.b || a.i - b.i).map((x) => x.t);
}

/**
 * True when this model's last two calls in the past six hours both failed (for example, both hung until the timeout) with
 * no success after them. Routing then tries it after the others instead of making every student wait for it again;
 * one success puts it back in its configured place.
 */
export function failingLately(rows: CallRow[], provider: string, model: string, now = Date.now()): boolean {
  const mine = rows.filter((r) => r.provider === provider && r.model === model && now - Date.parse(r.created_at) <= MEMORY_MS && (r.status === "ok" || FAIL.has(r.status)))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return mine.length >= 2 && mine[0].status !== "ok" && mine[1].status !== "ok";
}
