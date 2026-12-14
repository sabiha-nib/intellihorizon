// /docs: public pitch and technical documentation behind an admin-controlled switch and schedule.
// Reading: anyone while the page is open; admins always (marked as a preview when the public is shut out).
// Writing: admins only, same-origin, audited. Stored in app_settings, so no migration is needed.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { defaultContent } from "../docs/defaults";
import { liveData } from "../docs/live.server";
import { HISTORY_LIMIT, putJson, readConfig, readDraft, readHistory, readPublished, type HistoryEntry } from "../docs/store.server";
import { availability, checkConfig, type DocsConfig } from "../docs/schedule";
import type { DocsPayload } from "../docs/types";
import { audit } from "../learning/engine.server";

const fail = (code: string) => ({ ok: false as const, code });

export const getDocs = createServerFn({ method: "GET" }).handler(async (): Promise<DocsPayload> => {
  const { DB } = bindings();
  const config = await readConfig(DB);
  const a = availability(config, new Date());
  const admin = !!(await requireAdmin().catch(() => null));
  if (!a.open && !admin) {
    return { ok: true, open: false, reason: a.reason, opensAt: a.open ? null : a.opensAt, closedAt: a.open ? null : a.closedAt, admin: false };
  }
  const [doc, live] = await Promise.all([readPublished(DB), liveData()]);
  return { ok: true, open: true, preview: !a.open, admin, config, doc, live };
});

/* ─────────── Admin ─────────── */

async function adminDb() {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  const me = await requireAdmin();
  if (!me) return { error: fail("not_admin") } as const;
  return { DB, me, error: null } as const;
}

export const docsAdminState = createServerFn({ method: "GET" }).handler(async () => {
  const g = await adminDb();
  if (g.error) return g.error;
  const [config, published, draft, history, live] = await Promise.all([readConfig(g.DB), readPublished(g.DB), readDraft(g.DB), readHistory(g.DB), liveData()]);
  return {
    ok: true as const,
    config,
    availability: availability(config, new Date()),
    published: { version: published.version, publishedAt: published.publishedAt, publishedBy: published.publishedBy },
    content: draft?.content ?? published.content,
    draftSavedAt: draft?.savedAt ?? null,
    history: history.map((h) => ({ version: h.version, publishedAt: h.publishedAt, note: h.note })),
    live,
  };
});

const configShape = z.object({
  enabled: z.boolean(),
  mode: z.enum(["window", "duration", "always"]),
  start: z.string().max(40),
  end: z.string().max(40),
  durationHours: z.number().min(0).max(24 * 366),
});

export const saveDocsConfig = createServerFn({ method: "POST" })
  .inputValidator(configShape)
  .handler(async ({ data }) => {
    if (!sameOrigin()) return fail("bad_origin");
    const g = await adminDb();
    if (g.error) return g.error;
    const next: DocsConfig = { ...data, updatedAt: new Date().toISOString(), updatedBy: g.me.id };
    const problem = checkConfig(next);
    if (problem) return fail(problem);
    await putJson(g.DB, "docs:config", next);
    await audit(g.DB, g.me.id, "docs_visibility_changed", "docs", { enabled: next.enabled, mode: next.mode, start: next.start, end: next.end, durationHours: next.durationHours });
    return { ok: true as const, config: next, availability: availability(next, new Date()) };
  });

// A data URL photo is at most ~90 KB after the browser resizes it to 256×256.
const PHOTO = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const contentShape = z.object({
  teamName: z.string().max(120),
  team: z.array(z.object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1).max(120),
    role: z.string().trim().max(160),
    email: z.union([z.literal(""), z.string().trim().email().max(200)]),
    photo: z.string().max(120_000).regex(PHOTO).nullable(),
  })).max(24),
  sections: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    part: z.enum(["pitch", "tech"]),
    title: z.string().trim().min(1).max(120),
    body: z.string().max(40_000),
    hidden: z.boolean(),
  })).min(1).max(60).refine((s) => new Set(s.map((x) => x.id)).size === s.length, "duplicate_section_id"),
});

export const saveDocsDraft = createServerFn({ method: "POST" })
  .inputValidator(z.object({ content: contentShape }))
  .handler(async ({ data }) => {
    if (!sameOrigin()) return fail("bad_origin");
    const g = await adminDb();
    if (g.error) return g.error;
    const savedAt = new Date().toISOString();
    await putJson(g.DB, "docs:draft", { savedAt, content: data.content });
    return { ok: true as const, savedAt };
  });

export const publishDocs = createServerFn({ method: "POST" })
  .inputValidator(z.object({ content: contentShape, note: z.string().max(200).default("") }))
  .handler(async ({ data }) => {
    if (!sameOrigin()) return fail("bad_origin");
    const g = await adminDb();
    if (g.error) return g.error;
    const prev = await readPublished(g.DB);
    const history = await readHistory(g.DB);
    const entry: HistoryEntry = { version: Math.max(prev.version, history[0]?.version ?? 0) + 1, publishedAt: new Date().toISOString(), publishedBy: g.me.id, content: data.content, note: data.note.trim() };
    await putJson(g.DB, "docs:published", { version: entry.version, publishedAt: entry.publishedAt, publishedBy: entry.publishedBy, content: entry.content });
    await putJson(g.DB, "docs:history", [entry, ...history].slice(0, HISTORY_LIMIT));
    await putJson(g.DB, "docs:draft", { savedAt: entry.publishedAt, content: entry.content });
    await audit(g.DB, g.me.id, "docs_published", "docs", { version: entry.version, note: entry.note });
    return { ok: true as const, version: entry.version, publishedAt: entry.publishedAt };
  });

/** Loads an older version into the draft. It goes live only when the admin publishes it again. */
export const loadDocsVersion = createServerFn({ method: "POST" })
  .inputValidator(z.object({ version: z.number().int().min(0) }))
  .handler(async ({ data }) => {
    if (!sameOrigin()) return fail("bad_origin");
    const g = await adminDb();
    if (g.error) return g.error;
    const content = data.version === 0 ? defaultContent() : (await readHistory(g.DB)).find((h) => h.version === data.version)?.content;
    if (!content) return fail("version_not_found");
    const savedAt = new Date().toISOString();
    await putJson(g.DB, "docs:draft", { savedAt, content });
    return { ok: true as const, content, savedAt };
  });
