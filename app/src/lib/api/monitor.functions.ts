// Client error reports and the admin view of recent errors.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { recordEvent } from "../monitor.server";
import { healthOf } from "../ai/health";
import { recentCalls } from "../ai/orchestrator.server";
import { configuredProviders } from "../ai/providers";

export const reportClientError = createServerFn({ method: "POST" })
  .inputValidator(z.object({ message: z.string().max(2000), route: z.string().max(300).nullable().default(null), kind: z.enum(["error", "unhandledrejection", "boundary"]) }))
  .handler(async ({ data }) => {
    if (!sameOrigin()) return { ok: false as const, code: "bad_origin" };
    const me = await currentUser().catch(() => null);
    // Per account (or one shared bucket for visitors) so a broken page can't flood the log.
    if (!(await rateLimit(`client-error:${me?.id ?? "visitor"}`, 60, 3600))) return { ok: false as const, code: "rate_limited" };
    await recordEvent({ level: "error", source: "client", message: `${data.kind}: ${data.message}`, route: data.route });
    return { ok: true as const };
  });

export const recentErrors = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  if (!DB) return { ok: false as const, code: "unavailable_now" };
  if (!(await requireAdmin())) return { ok: false as const, code: "not_admin" };
  const rows = (await DB.prepare(`SELECT fingerprint, source, level, MAX(message) AS message, MAX(route) AS route, COUNT(*) AS n, MAX(created_at) AS last, MAX(request_id) AS request_id
     FROM app_errors WHERE created_at >= ? GROUP BY fingerprint, source, level ORDER BY MAX(created_at) DESC LIMIT 50`).bind(new Date(Date.now() - 7 * 86400000).toISOString())
    .all<{ fingerprint: string; source: string; level: string; message: string; route: string | null; n: number; last: string; request_id: string }>()).results ?? [];
  return { ok: true as const, errors: rows.map((r) => ({ ...r, n: Number(r.n) })), alerting: !!(process.env.ALERT_WEBHOOK_URL ?? "").trim() };
});

/** Live health of every configured model, from this app's own calls in the last 30 minutes (not from key presence). */
export const providerHealth = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  if (!DB) return { ok: false as const, code: "unavailable_now" };
  if (!(await requireAdmin())) return { ok: false as const, code: "not_admin" };
  const env = bindings() as unknown as Record<string, string | undefined>;
  const models = configuredProviders(env).flatMap((c) => [{ id: c.id, model: c.model, role: "main" as const }, ...(c.fallbackModels ?? []).map((m) => ({ id: c.id, model: m, role: "fallback" as const }))]);
  const rows = await recentCalls(DB);
  return { ok: true as const, models: models.map((m) => ({ ...m, health: healthOf(rows, m.id, m.model) })) };
});

/** Admin: sends one test message to the alert webhook, so the owner can confirm alerts really arrive. */
export const sendTestAlert = createServerFn({ method: "POST" }).handler(async () => {
  if (!sameOrigin()) return { ok: false as const, code: "bad_origin" };
  const admin = await requireAdmin();
  if (!admin) return { ok: false as const, code: "not_admin" };
  const { postAlert } = await import("../monitor.server");
  const r = await postAlert(process.env.ALERT_WEBHOOK_URL ?? "", `IntelliHorizon test alert sent by an admin at ${new Date().toISOString()}. If you can read this, error alerts will reach this channel.`);
  return { ok: true as const, ...r };
});
