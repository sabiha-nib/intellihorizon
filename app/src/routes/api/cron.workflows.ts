import { createFileRoute } from "@tanstack/react-router";

import { bindings } from "../../lib/bindings.server";
import { timingSafeEqual } from "../../lib/auth/crypto.server";
import { appEngine } from "../../lib/workflows/hooks.server";

// Advances due workflow runs (delays and retries). Optional: runs are also advanced on students' own requests.
// Needs CRON_SECRET (sent as "Authorization: Bearer <secret>", as Vercel Cron does); without it the route is off.
export const Route = createFileRoute("/api/cron/workflows")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = bindings() as unknown as Record<string, string | undefined>;
        const secret = env.CRON_SECRET ?? "";
        const got = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        const enc = new TextEncoder();
        if (secret.length < 16 || !timingSafeEqual(enc.encode(got), enc.encode(secret))) return Response.json({ ok: false }, { status: 404 });
        const { DB } = bindings();
        if (!DB) return Response.json({ ok: false, code: "unavailable_now" }, { status: 503 });
        const r = await appEngine().tick(DB, { limit: 50 });
        // Retention: agent traces 30 days; finished workflow runs (and their steps) 180 days. Student-facing outputs
        // (Mistake Replay and the like) stay until the student marks them done.
        const d = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
        await DB.prepare("DELETE FROM agent_runs WHERE created_at < ?").bind(d(30)).run();
        await DB.prepare("DELETE FROM wf_steps WHERE run_id IN (SELECT id FROM wf_runs WHERE status IN ('succeeded', 'cancelled') AND updated_at < ?)").bind(d(180)).run();
        return Response.json({ ok: true, ...r }, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
