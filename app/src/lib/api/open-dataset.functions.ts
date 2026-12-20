// Content Studio: import credited open-dataset questions as drafts. Admin only, checked on the server. The server
// downloads the dataset itself from its public record (licence and SHA-256 checked), so nothing is uploaded by hand.
// Every row lands as a draft; students see a question only after it is reviewed and published in Question review.
// Importing again adds nothing new (fixed ids, ON CONFLICT DO NOTHING) and never overwrites an edited question.
import { createServerFn } from "@tanstack/react-start";

import { rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { DatasetError, loadDataset } from "../content/open-datasets/ssc-banglatutor.fetch.server";
import { DATASET, type Planned, planItems, provenanceOf } from "../content/open-datasets/ssc-banglatutor.plan";
import { audit } from "../learning/engine.server";

type Fail = { ok: false; code: string; detail?: string };
const fail = (code: string, detail?: string): Fail => ({ ok: false, code, detail });

async function guard() {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (!sameOrigin()) return { error: fail("bad_origin") } as const;
  const admin = await requireAdmin();
  if (!admin) return { error: fail("not_admin") } as const;
  return { DB, admin, error: null } as const;
}

export type OpenDatasetStatus = { dataset: typeof DATASET; total: number; draft: number; reviewed: number; published: number; bySubject: { subject: string; n: number }[] };

export const openDatasetStatus = createServerFn({ method: "POST" }).handler(async () => {
  const g = await guard();
  if (g.error) return g.error;
  const rows = await g.DB.prepare(
    `SELECT t.subject_key AS subject, q.review_status AS review, q.status, COUNT(*) AS n
       FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id
      WHERE q.provenance LIKE ? GROUP BY t.subject_key, q.review_status, q.status`,
  ).bind(`%"doi":"${DATASET.doi}"%`).all<{ subject: string; review: string | null; status: string; n: number }>();
  const r = rows.results ?? [];
  const sum = (f: (x: (typeof r)[number]) => boolean) => r.filter(f).reduce((n, x) => n + Number(x.n), 0);
  const subjects = [...new Set(r.map((x) => x.subject))];
  return {
    ok: true as const,
    dataset: DATASET,
    total: sum(() => true),
    draft: sum((x) => x.status !== "published" && (x.review ?? "draft") === "draft"),
    reviewed: sum((x) => x.status !== "published" && x.review === "reviewed"),
    published: sum((x) => x.status === "published"),
    bySubject: subjects.map((s) => ({ subject: s, n: sum((x) => x.subject === s) })),
  } satisfies OpenDatasetStatus & { ok: true };
});

const BATCH = 200;
const COLS = 10;

/** One INSERT for a batch of planned items, each placed on its Class 9 chapter by subject and chapter number. */
function insertBatch(items: Planned[], ts: string): { sql: string; args: (string | number | null)[] } {
  const rows = items.map(() => `(${Array(COLS).fill("?").join(", ")})`).join(", ");
  const args = items.flatMap((q) => [q.id, q.subject, q.chapter, q.prompt, JSON.stringify(q.options), q.answer, q.hint, q.difficulty, provenanceOf(q), ts]);
  const sql = `INSERT INTO questions (id, chapter_id, type, answer_kind, prompt, options, answer, hint, explanation, source, difficulty, language, status, review_status, provenance, created_at, updated_at)
    SELECT v.id, c.id, 'mcq', 'choice', v.prompt, v.options, v.answer, v.hint, NULL, 'educerro_authored', CAST(v.difficulty AS INTEGER), 'bn', 'draft', 'draft', v.prov, v.ts, v.ts
      FROM (VALUES ${rows}) AS v(id, subject, pos, prompt, options, answer, hint, difficulty, prov, ts)
      JOIN textbooks t ON t.grade = 9 AND t.subject_key = v.subject
      JOIN chapters c ON c.textbook_id = t.id AND c.position = CAST(v.pos AS INTEGER)
    ON CONFLICT (id) DO NOTHING`;
  return { sql, args };
}

export const importOpenDataset = createServerFn({ method: "POST" }).handler(async () => {
  const g = await guard();
  if (g.error) return g.error;
  if (!(await rateLimit(`open-dataset-import:${g.admin.id}`, 3, 3600))) return fail("rate_limited");
  let loaded;
  try {
    loaded = await loadDataset();
  } catch (e) {
    return fail(e instanceof DatasetError ? e.code : "download_failed", e instanceof Error ? e.message : String(e));
  }
  const ts = new Date().toISOString();
  const plan = planItems(loaded.raw, ts);
  let added = 0;
  for (let i = 0; i < plan.items.length; i += BATCH) {
    const { sql, args } = insertBatch(plan.items.slice(i, i + BATCH), ts);
    const r = await g.DB.prepare(sql).bind(...args).run();
    added += r.meta?.changes ?? 0;
  }
  const result = { added, planned: plan.items.length, alreadyThere: plan.items.length - added, rows: plan.report.rows, held: plan.report.held, unreadable: loaded.unreadable, sha256: loaded.sha256 };
  await audit(g.DB, g.admin.id, "open_dataset_import", DATASET.doi, result);
  return { ok: true as const, ...result };
});
