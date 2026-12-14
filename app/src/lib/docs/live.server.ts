// Live system view for /docs. Every figure is read from the running database or the deployed source when asked,
// then cached for 60 seconds so a busy judging window does not turn into database load. Only aggregates leave here:
// no names, emails or anyone's answers. A query that fails (table missing before a migration) reports null, never 0.
import type { D1Database } from "@cloudflare/workers-types";

import { configuredProviders, PROVIDER_IDS } from "../ai/providers";
import { bindings } from "../bindings.server";
import { exposedApis, httpRoutes } from "./api-inventory";
import type { LiveData, LiveFeature } from "./types";

const TTL = 60;
let cache: { at: number; data: LiveData } | null = null;

const FN_SOURCES = import.meta.glob("../api/*.functions.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const ROUTE_SOURCES = import.meta.glob("../../routes/api/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

async function n(DB: D1Database | undefined, sql: string, ...args: (string | number)[]): Promise<number | null> {
  if (!DB) return null;
  try {
    const r = await DB.prepare(sql).bind(...args).first<{ n: number | string | null }>();
    return r ? Number(r.n ?? 0) : 0;
  } catch {
    return null;
  }
}

const FEATURES: { name: string; route: string; sql: string; metric: (v: number) => string }[] = [
  { name: "IntelliTutor", route: "/tutor", sql: "SELECT COUNT(*) AS n FROM tutor_threads", metric: (v) => `${v} conversations` },
  { name: "Practice sessions", route: "/practice", sql: "SELECT COUNT(*) AS n FROM learning_sessions", metric: (v) => `${v} sessions` },
  { name: "Question bank", route: "/learn", sql: "SELECT COUNT(*) AS n FROM questions WHERE status = 'published'", metric: (v) => `${v} published questions` },
  { name: "Model tests (creative questions)", route: "/model-test", sql: "SELECT COUNT(*) AS n FROM cq_items", metric: (v) => `${v} creative questions` },
  { name: "Spaced revision", route: "/revision", sql: "SELECT COUNT(*) AS n FROM review_state", metric: (v) => `${v} scheduled reviews` },
  { name: "Mistakes log", route: "/mistakes", sql: "SELECT COUNT(*) AS n FROM attempts WHERE correct = 0", metric: (v) => `${v} wrong answers tracked` },
  { name: "Formula vault", route: "/formulas", sql: "SELECT COUNT(*) AS n FROM formulas", metric: (v) => `${v} formulas` },
  { name: "Knowledge map", route: "/knowledge-map", sql: "SELECT COUNT(*) AS n FROM topics", metric: (v) => `${v} topics` },
  { name: "Weekly plan", route: "/plan", sql: "SELECT COUNT(*) AS n FROM plan_tasks", metric: (v) => `${v} plan tasks` },
  { name: "Notes", route: "/notes", sql: "SELECT COUNT(*) AS n FROM notes", metric: (v) => `${v} notes` },
  { name: "Learning coach", route: "/coach", sql: "SELECT COUNT(*) AS n FROM wf_outputs", metric: (v) => `${v} coach outputs` },
  { name: "Study goals and leaderboard", route: "/leaderboard", sql: "SELECT COUNT(*) AS n FROM study_goals", metric: (v) => `${v} goals` },
  { name: "Judge demo access", route: "/judge", sql: "SELECT COUNT(*) AS n FROM demo_access WHERE active = 1", metric: (v) => (v ? "enabled" : "turned off") },
  { name: "Content Studio", route: "/admin", sql: "SELECT COUNT(*) AS n FROM import_jobs", metric: (v) => `${v} import jobs` },
];

async function compute(): Promise<LiveData> {
  const b = bindings();
  const DB = b.DB;
  const since7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [students, active7, books, chapters, passages, questions, answers, threads] = await Promise.all([
    n(DB, "SELECT COUNT(*) AS n FROM users WHERE COALESCE(is_demo, 0) = 0 AND status = 'active'"),
    n(DB, "SELECT COUNT(DISTINCT user_id) AS n FROM attempts WHERE created_at >= ?", since7),
    n(DB, "SELECT COUNT(*) AS n FROM textbooks"),
    n(DB, "SELECT COUNT(*) AS n FROM chapters"),
    n(DB, "SELECT COUNT(*) AS n FROM passages"),
    n(DB, "SELECT COUNT(*) AS n FROM questions WHERE status = 'published'"),
    n(DB, "SELECT COUNT(*) AS n FROM attempts"),
    n(DB, "SELECT COUNT(*) AS n FROM tutor_threads"),
  ]);
  const features: LiveFeature[] = await Promise.all(FEATURES.map(async (f) => {
    const v = await n(DB, f.sql);
    return { name: f.name, route: f.route, status: v === null ? "unavailable" : "live", metric: v === null ? null : f.metric(v) } as LiveFeature;
  }));
  let events: { type: string; n: number }[] = [];
  let aiRequests7d: { status: string; n: number }[] = [];
  let migrations: number | null = null;
  if (DB) {
    try {
      const wf = await DB.prepare("SELECT type, COUNT(*) AS n FROM wf_events WHERE created_at >= ? GROUP BY type ORDER BY n DESC LIMIT 12").bind(since30).all<{ type: string; n: number }>();
      events = (wf.results ?? []).map((r) => ({ type: `workflow: ${r.type}`, n: Number(r.n) }));
    } catch { /* table not migrated yet */ }
    try {
      const au = await DB.prepare("SELECT action AS type, COUNT(*) AS n FROM audit_log WHERE created_at >= ? GROUP BY action ORDER BY n DESC LIMIT 8").bind(since30).all<{ type: string; n: number }>();
      events = [...events, ...(au.results ?? []).map((r) => ({ type: `audit: ${r.type}`, n: Number(r.n) }))];
    } catch { /* ignore */ }
    try {
      const ai = await DB.prepare("SELECT status, COUNT(*) AS n FROM ai_requests WHERE created_at >= ? GROUP BY status ORDER BY n DESC").bind(since7).all<{ status: string; n: number }>();
      aiRequests7d = (ai.results ?? []).map((r) => ({ status: r.status, n: Number(r.n) }));
    } catch { /* ignore */ }
    migrations = await n(DB, "SELECT COUNT(*) AS n FROM ih_migrations");
  }
  const set = configuredProviders(b as unknown as Record<string, string | undefined>).map((c) => c.id);
  const env = process.env as Record<string, string | undefined>;
  const aiTotal = aiRequests7d.reduce((a, r) => a + r.n, 0);
  return {
    generatedAt: new Date().toISOString(),
    cachedForSeconds: TTL,
    counts: [
      { label: "Registered accounts", value: students, note: "judge demo workspaces not counted" },
      { label: "Students who answered a question in the last 7 days", value: active7 },
      { label: "Questions answered, all time", value: answers },
      { label: "Tutor conversations", value: threads },
      { label: "AI requests in the last 7 days", value: DB ? aiTotal : null },
      { label: "NCTB textbooks registered", value: books },
      { label: "Chapters", value: chapters },
      { label: "Textbook passages imported", value: passages },
      { label: "Published practice questions", value: questions },
    ],
    features,
    apis: exposedApis(FN_SOURCES),
    httpRoutes: httpRoutes(ROUTE_SOURCES),
    events,
    ai: PROVIDER_IDS.map((id) => ({ provider: id, status: set.includes(id) ? "configured" : "not_configured" })),
    aiRequests7d,
    deploy: { commit: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, env: env.VERCEL_ENV ?? (env.NODE_ENV || null), migrations },
  };
}

export async function liveData(fresh = false): Promise<LiveData> {
  if (!fresh && cache && Date.now() - cache.at < TTL * 1000) return cache.data;
  const data = await compute();
  cache = { at: Date.now(), data };
  return data;
}
