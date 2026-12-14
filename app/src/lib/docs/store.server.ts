// Persistence for /docs in the existing app_settings table (key → JSON text), so no new migration is needed.
// Keys: docs:config, docs:draft, docs:published, docs:history (last 15 published versions, newest first).
import type { D1Database } from "@cloudflare/workers-types";

import { defaultContent } from "./defaults";
import { defaultConfig, type DocsConfig } from "./schedule";
import type { DocsContent, DocsPublished } from "./types";

export const HISTORY_LIMIT = 15;
export type HistoryEntry = DocsPublished & { note: string };

async function getJson<T>(DB: D1Database, key: string): Promise<T | null> {
  try {
    const r = await DB.prepare("SELECT value FROM app_settings WHERE key = ?").bind(key).first<{ value: string }>();
    return r ? (JSON.parse(r.value) as T) : null;
  } catch {
    return null;
  }
}
export async function putJson(DB: D1Database, key: string, value: unknown): Promise<void> {
  await DB.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").bind(key, JSON.stringify(value)).run();
}

export async function readConfig(DB: D1Database | undefined): Promise<DocsConfig> {
  const base = defaultConfig();
  const c = DB ? await getJson<Partial<DocsConfig>>(DB, "docs:config") : null;
  return c ? { ...base, ...c } : base;
}
export async function readPublished(DB: D1Database | undefined): Promise<DocsPublished> {
  const p = DB ? await getJson<DocsPublished>(DB, "docs:published") : null;
  return p ?? { version: 0, publishedAt: null, publishedBy: null, content: defaultContent() };
}
export async function readDraft(DB: D1Database): Promise<{ savedAt: string; content: DocsContent } | null> {
  return getJson(DB, "docs:draft");
}
export async function readHistory(DB: D1Database): Promise<HistoryEntry[]> {
  return (await getJson<HistoryEntry[]>(DB, "docs:history")) ?? [];
}
