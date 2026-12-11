// Structured creative questions (সৃজনশীল) and board-format model tests. Admins author items as drafts; an item reaches
// students only after it passes its checks, is marked reviewed and is explicitly published (also enforced by the
// database trigger cq_publish_guard). Students sit timed papers; answers are saved part by part on the server, so a
// refresh or a dropped connection loses nothing already saved. After submitting, the student marks each part against
// the reviewed rubric (self-marking); the result is labelled as practice, never as an official board mark.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { catalog, studentContext } from "../curriculum/student.server";
import { audit } from "../learning/engine.server";
import { CQ_LABELS, CQ_LEVELS, cqChecks, examResult, markPart, secondsLeft, type CqItemInput, type RubricLine } from "../learning/cq";

type Fail = { ok: false; code: string; detail?: string };
const fail = (code: string, detail?: string): Fail => ({ ok: false, code, ...(detail ? { detail } : {}) });
const now = () => new Date().toISOString();
const GRACE_SEC = 30;

async function adminGuard(mutation: boolean) {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (mutation && !sameOrigin()) return { error: fail("bad_origin") } as const;
  const admin = await requireAdmin();
  if (!admin) return { error: fail("not_admin") } as const;
  return { DB, admin, error: null } as const;
}
async function studentGuard(mutation: boolean) {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (mutation && !sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, error: null } as const;
}
type DB = NonNullable<ReturnType<typeof bindings>["DB"]>;

type PartRow = { id: string; item_id: string; label: string; level: string; marks: number; prompt: string; model_answer: string; rubric: string };
type ItemRow = { id: string; chapter_id: string; topic_id: string | null; language: string; stem: string; source: string; source_page: number | null; provenance: string; status: string; review_status: string; reviewed_at: string | null; published_at: string | null; chapter_title?: string; book_title?: string; subject_key?: string; grade?: number };

async function loadParts(DB: DB, itemIds: string[]): Promise<PartRow[]> {
  if (!itemIds.length) return [];
  return (await DB.prepare(`SELECT * FROM cq_parts WHERE item_id IN (${itemIds.map(() => "?").join(",")})`).bind(...itemIds).all<PartRow>()).results ?? [];
}
const order = (l: string) => CQ_LABELS.indexOf(l as never);
const asInput = (it: ItemRow, parts: PartRow[]): CqItemInput => {
  let prov: Record<string, unknown> = {};
  try { prov = JSON.parse(it.provenance); } catch { prov = {}; }
  return {
    stem: it.stem, source: it.source as CqItemInput["source"], sourcePage: it.source_page, evidence: typeof prov.evidence === "string" ? prov.evidence : null,
    parts: parts.filter((p) => p.item_id === it.id).sort((a, b) => order(a.label) - order(b.label)).map((p) => ({ label: p.label as never, level: p.level as never, marks: Number(p.marks), prompt: p.prompt, modelAnswer: p.model_answer, rubric: JSON.parse(p.rubric) as RubricLine[] })),
  };
};

/* ─────────── Authoring and review (admin) ─────────── */

const partShape = z.object({
  label: z.enum(CQ_LABELS), level: z.enum(CQ_LEVELS), marks: z.number().int().min(1).max(10),
  prompt: z.string().min(2).max(2000), modelAnswer: z.string().min(1).max(6000),
  rubric: z.array(z.object({ points: z.number().int().min(1).max(10), criterion: z.string().min(2).max(400) })).min(1).max(8),
});
export const saveCqItem = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    id: z.string().uuid().nullable(), chapterId: z.string().uuid(), language: z.enum(["bn", "en"]), stem: z.string().min(10).max(4000),
    source: z.enum(["textbook_exercise", "teacher_authored", "ai_draft"]), sourcePage: z.number().int().min(1).max(2000).nullable(),
    evidence: z.string().max(1000).nullable().default(null), parts: z.array(partShape).min(1).max(4),
  }))
  .handler(async ({ data }) => {
    const g = await adminGuard(true);
    if (g.error) return g.error;
    const ch = await g.DB.prepare("SELECT id FROM chapters WHERE id = ?").bind(data.chapterId).first();
    if (!ch) return fail("chapter_not_found");
    const ts = now();
    const prov = JSON.stringify({ origin: data.source, enteredBy: g.admin.id, ...(data.evidence ? { evidence: data.evidence } : {}), ...(data.sourcePage ? { sourcePage: data.sourcePage } : {}) });
    const id = data.id ?? crypto.randomUUID();
    if (data.id) {
      const ex = await g.DB.prepare("SELECT id FROM cq_items WHERE id = ?").bind(data.id).first();
      if (!ex) return fail("not_found");
      // Any edit sends the item back to draft: it must be reviewed and published again.
      await g.DB.prepare("UPDATE cq_items SET chapter_id = ?, language = ?, stem = ?, source = ?, source_page = ?, provenance = ?, status = 'draft', review_status = 'draft', reviewed_by = NULL, reviewed_at = NULL, published_by = NULL, published_at = NULL, updated_at = ? WHERE id = ?")
        .bind(data.chapterId, data.language, data.stem.trim(), data.source, data.sourcePage, prov, ts, id).run();
      await g.DB.prepare("DELETE FROM cq_parts WHERE item_id = ?").bind(id).run();
    } else {
      await g.DB.prepare("INSERT INTO cq_items (id, chapter_id, language, stem, source, source_page, provenance, status, review_status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', 'draft', ?, ?, ?)")
        .bind(id, data.chapterId, data.language, data.stem.trim(), data.source, data.sourcePage, prov, g.admin.id, ts, ts).run();
    }
    for (const p of data.parts) {
      const rubric = p.rubric.map((r, i) => ({ id: `r${i + 1}`, points: r.points, criterion: r.criterion.trim() }));
      await g.DB.prepare("INSERT INTO cq_parts (id, item_id, label, level, marks, prompt, model_answer, rubric) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), id, p.label, p.level, p.marks, p.prompt.trim(), p.modelAnswer.trim(), JSON.stringify(rubric)).run();
    }
    await audit(g.DB, g.admin.id, data.id ? "cq_edited" : "cq_created", id, { chapterId: data.chapterId });
    return { ok: true as const, id };
  });

export const listCqItems = createServerFn({ method: "POST" })
  .inputValidator(z.object({ status: z.enum(["draft", "reviewed", "published"]) }))
  .handler(async ({ data }) => {
    const g = await adminGuard(false);
    if (g.error) return g.error;
    const items = (await g.DB.prepare(`SELECT i.*, c.title AS chapter_title, t.title AS book_title, t.subject_key, t.grade FROM cq_items i JOIN chapters c ON c.id = i.chapter_id JOIN textbooks t ON t.id = c.textbook_id
      WHERE i.review_status = ? ORDER BY t.grade, t.subject_key, c.position, i.created_at LIMIT 200`).bind(data.status).all<ItemRow>()).results ?? [];
    const parts = await loadParts(g.DB, items.map((i) => i.id));
    const counts = (await g.DB.prepare("SELECT review_status, COUNT(*) AS n FROM cq_items GROUP BY review_status").all<{ review_status: string; n: number }>()).results ?? [];
    return { ok: true as const, counts, items: items.map((it) => { const inp = asInput(it, parts); return { ...it, parts: inp.parts, checks: cqChecks(inp) }; }) };
  });

export const reviewCqItem = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), action: z.enum(["mark_reviewed", "publish", "unpublish", "return_to_draft"]) }))
  .handler(async ({ data }) => {
    const g = await adminGuard(true);
    if (g.error) return g.error;
    const it = await g.DB.prepare("SELECT * FROM cq_items WHERE id = ?").bind(data.id).first<ItemRow>();
    if (!it) return fail("not_found");
    const checks = cqChecks(asInput(it, await loadParts(g.DB, [it.id])));
    const ts = now();
    if (data.action === "mark_reviewed") {
      if (it.review_status !== "draft") return fail("not_a_draft");
      if (checks.length) return fail("checks_failed", checks.join(","));
      await g.DB.prepare("UPDATE cq_items SET review_status = 'reviewed', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?").bind(g.admin.id, ts, ts, it.id).run();
    } else if (data.action === "publish") {
      if (it.review_status !== "reviewed") return fail("review_first");
      if (checks.length) return fail("checks_failed", checks.join(","));
      await g.DB.prepare("UPDATE cq_items SET review_status = 'published', status = 'published', published_by = ?, published_at = ?, updated_at = ? WHERE id = ?").bind(g.admin.id, ts, ts, it.id).run();
    } else if (data.action === "unpublish") {
      if (it.review_status !== "published") return fail("not_published");
      await g.DB.prepare("UPDATE cq_items SET status = 'draft', review_status = 'reviewed', published_by = NULL, published_at = NULL, updated_at = ? WHERE id = ?").bind(ts, it.id).run();
    } else {
      await g.DB.prepare("UPDATE cq_items SET status = 'draft', review_status = 'draft', reviewed_by = NULL, reviewed_at = NULL, published_by = NULL, published_at = NULL, updated_at = ? WHERE id = ?").bind(ts, it.id).run();
    }
    await audit(g.DB, g.admin.id, `cq_${data.action}`, it.id, null);
    return { ok: true as const };
  });

/* ─────────── Model tests (students) ─────────── */

/** Published creative questions available to this student: their own class and version only. */
async function availableItems(DB: DB, userId: string) {
  const ctx = await studentContext(DB, userId);
  if (!ctx.grade) return { items: [] as ItemRow[], ctx };
  const books = await catalog(DB, ctx.grade, ctx.medium ?? "bangla");
  if (!books.length) return { items: [] as ItemRow[], ctx };
  const items = (await DB.prepare(`SELECT i.*, c.title AS chapter_title, t.title AS book_title, t.subject_key FROM cq_items i JOIN chapters c ON c.id = i.chapter_id JOIN textbooks t ON t.id = c.textbook_id
    WHERE i.status = 'published' AND c.textbook_id IN (${books.map(() => "?").join(",")}) ORDER BY t.subject_key, c.position, i.created_at`).bind(...books.map((b) => b.id)).all<ItemRow>()).results ?? [];
  return { items, ctx };
}

export const cqHome = createServerFn({ method: "GET" }).handler(async () => {
  const g = await studentGuard(false);
  if (g.error) return g.error;
  const { items } = await availableItems(g.DB, g.me.id);
  const bySubject = new Map<string, { subject: string; count: number; chapters: Map<string, { id: string; title: string; count: number }> }>();
  for (const it of items) {
    const s = bySubject.get(it.subject_key!) ?? { subject: it.subject_key!, count: 0, chapters: new Map() };
    s.count++;
    const c = s.chapters.get(it.chapter_id) ?? { id: it.chapter_id, title: it.chapter_title!, count: 0 };
    c.count++;
    s.chapters.set(it.chapter_id, c);
    bySubject.set(it.subject_key!, s);
  }
  const exams = (await g.DB.prepare("SELECT id, status, started_at, submitted_at, result, item_ids, answer_count FROM cq_exams WHERE user_id = ? ORDER BY started_at DESC LIMIT 10").bind(g.me.id).all<{ id: string; status: string; started_at: string; submitted_at: string | null; result: string | null; item_ids: string; answer_count: number }>()).results ?? [];
  return {
    ok: true as const, total: items.length,
    subjects: [...bySubject.values()].map((s) => ({ subject: s.subject, count: s.count, chapters: [...s.chapters.values()] })),
    exams: exams.map((e) => ({ id: e.id, status: e.status, startedAt: e.started_at, submittedAt: e.submitted_at, questions: (JSON.parse(e.item_ids) as string[]).length, answerCount: Number(e.answer_count), result: e.result ? JSON.parse(e.result) : null })),
  };
});

export const startCqExam = createServerFn({ method: "POST" })
  .inputValidator(z.object({ subject: z.string().max(40), chapterIds: z.array(z.string().uuid()).max(40).default([]), questions: z.number().int().min(1).max(11), answerCount: z.number().int().min(1).max(11), minutes: z.number().int().min(1).max(240) }))
  .handler(async ({ data }) => {
    const g = await studentGuard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`cq-start:${g.me.id}`, 30, 3600))) return fail("rate_limited");
    if (data.answerCount > data.questions) return fail("answer_count_too_high");
    const { items } = await availableItems(g.DB, g.me.id);
    let pool = items.filter((i) => i.subject_key === data.subject);
    if (data.chapterIds.length) pool = pool.filter((i) => data.chapterIds.includes(i.chapter_id));
    if (!pool.length) return fail("no_cq_questions");
    // Spread across chapters: shuffle, then take round-robin by chapter.
    const shuffled = pool.map((x) => ({ x, r: crypto.getRandomValues(new Uint32Array(1))[0] })).sort((a, b) => a.r - b.r).map((y) => y.x);
    const byCh = new Map<string, ItemRow[]>();
    for (const it of shuffled) byCh.set(it.chapter_id, [...(byCh.get(it.chapter_id) ?? []), it]);
    const picked: string[] = [];
    while (picked.length < data.questions && [...byCh.values()].some((l) => l.length)) for (const l of byCh.values()) { const n = l.shift(); if (n && picked.length < data.questions) picked.push(n.id); }
    const answerCount = Math.min(data.answerCount, picked.length);
    const id = crypto.randomUUID();
    await g.DB.prepare("INSERT INTO cq_exams (id, user_id, item_ids, answer_count, duration_sec, status, started_at) VALUES (?, ?, ?, ?, ?, 'active', ?)")
      .bind(id, g.me.id, JSON.stringify(picked), answerCount, data.minutes * 60, now()).run();
    return { ok: true as const, id, questions: picked.length, answerCount };
  });

type ExamRow = { id: string; user_id: string; item_ids: string; answer_count: number; duration_sec: number; status: string; started_at: string; submitted_at: string | null; marked_at: string | null; result: string | null };
const loadExam = (DB: DB, userId: string, id: string) => DB.prepare("SELECT * FROM cq_exams WHERE id = ? AND user_id = ?").bind(id, userId).first<ExamRow>();

export const getCqExam = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await studentGuard(false);
    if (g.error) return g.error;
    const e = await loadExam(g.DB, g.me.id, data.id);
    if (!e) return fail("not_found");
    const ids = JSON.parse(e.item_ids) as string[];
    const items = (await g.DB.prepare(`SELECT i.*, c.title AS chapter_title, t.title AS book_title, t.subject_key FROM cq_items i JOIN chapters c ON c.id = i.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE i.id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<ItemRow>()).results ?? [];
    const parts = await loadParts(g.DB, ids);
    const resp = new Map(((await g.DB.prepare("SELECT part_id, answer, criteria_met, awarded FROM cq_responses WHERE exam_id = ?").bind(e.id).all<{ part_id: string; answer: string | null; criteria_met: string | null; awarded: number | null }>()).results ?? []).map((r) => [r.part_id, r]));
    const done = e.status !== "active";
    return {
      ok: true as const,
      exam: { id: e.id, status: e.status, startedAt: e.started_at, submittedAt: e.submitted_at, durationSec: Number(e.duration_sec), answerCount: Number(e.answer_count), secondsLeft: e.status === "active" ? secondsLeft(e.started_at, Number(e.duration_sec)) : null, result: e.result ? JSON.parse(e.result) : null },
      items: ids.map((id) => items.find((i) => i.id === id)).filter((i): i is ItemRow => !!i).map((it) => ({
        id: it.id, stem: it.stem, language: it.language, chapter: it.chapter_title, book: it.book_title, source: it.source,
        parts: parts.filter((p) => p.item_id === it.id).sort((a, b) => order(a.label) - order(b.label)).map((p) => {
          const r = resp.get(p.id);
          // The model answer and marking scheme are shown only after the paper is submitted.
          return { id: p.id, label: p.label, level: p.level, marks: Number(p.marks), prompt: p.prompt, answer: r?.answer ?? null,
            ...(done ? { modelAnswer: p.model_answer, rubric: JSON.parse(p.rubric) as RubricLine[], criteriaMet: r?.criteria_met ? (JSON.parse(r.criteria_met) as string[]) : [], awarded: r?.awarded ?? null } : {}) };
        }),
      })),
    };
  });

export const saveCqAnswer = createServerFn({ method: "POST" })
  .inputValidator(z.object({ examId: z.string().uuid(), partId: z.string().uuid(), answer: z.string().max(8000) }))
  .handler(async ({ data }) => {
    const g = await studentGuard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`cq-save:${g.me.id}`, 900, 3600))) return fail("rate_limited");
    const e = await loadExam(g.DB, g.me.id, data.examId);
    if (!e) return fail("not_found");
    if (e.status !== "active") return fail("already_submitted");
    if ((Date.now() - Date.parse(e.started_at)) / 1000 > Number(e.duration_sec) + GRACE_SEC) return fail("time_up");
    const ids = JSON.parse(e.item_ids) as string[];
    const part = await g.DB.prepare(`SELECT id FROM cq_parts WHERE id = ? AND item_id IN (${ids.map(() => "?").join(",")})`).bind(data.partId, ...ids).first();
    if (!part) return fail("not_in_exam");
    const answer = data.answer.normalize("NFC").trim() || null;
    await g.DB.prepare(`INSERT INTO cq_responses (exam_id, part_id, answer, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (exam_id, part_id) DO UPDATE SET answer = excluded.answer, updated_at = excluded.updated_at`).bind(e.id, data.partId, answer, now()).run();
    return { ok: true as const, saved: true };
  });

export const submitCqExam = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await studentGuard(true);
    if (g.error) return g.error;
    const e = await loadExam(g.DB, g.me.id, data.id);
    if (!e) return fail("not_found");
    if (e.status !== "active") return { ok: true as const, already: true };
    await g.DB.prepare("UPDATE cq_exams SET status = 'submitted', submitted_at = ? WHERE id = ? AND user_id = ? AND status = 'active'").bind(now(), e.id, g.me.id).run();
    return { ok: true as const, already: false };
  });

/** Self-marking: the student ticks the rubric lines their answer meets; marks follow the reviewed rubric. */
export const markCqPart = createServerFn({ method: "POST" })
  .inputValidator(z.object({ examId: z.string().uuid(), partId: z.string().uuid(), criteriaMet: z.array(z.string().regex(/^r\d{1,2}$/)).max(8) }))
  .handler(async ({ data }) => {
    const g = await studentGuard(true);
    if (g.error) return g.error;
    const e = await loadExam(g.DB, g.me.id, data.examId);
    if (!e) return fail("not_found");
    if (e.status !== "submitted") return fail(e.status === "active" ? "submit_first" : "already_marked");
    const ids = JSON.parse(e.item_ids) as string[];
    const p = await g.DB.prepare(`SELECT id, marks, rubric FROM cq_parts WHERE id = ? AND item_id IN (${ids.map(() => "?").join(",")})`).bind(data.partId, ...ids).first<{ id: string; marks: number; rubric: string }>();
    if (!p) return fail("not_in_exam");
    const rubric = JSON.parse(p.rubric) as RubricLine[];
    const met = data.criteriaMet.filter((c) => rubric.some((r) => r.id === c));
    const awarded = markPart(rubric, met, Number(p.marks));
    await g.DB.prepare(`INSERT INTO cq_responses (exam_id, part_id, answer, criteria_met, awarded, updated_at) VALUES (?, ?, NULL, ?, ?, ?)
      ON CONFLICT (exam_id, part_id) DO UPDATE SET criteria_met = excluded.criteria_met, awarded = excluded.awarded, updated_at = excluded.updated_at`).bind(e.id, p.id, JSON.stringify(met), awarded, now()).run();
    return { ok: true as const, awarded };
  });

export const finishCqMarking = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await studentGuard(true);
    if (g.error) return g.error;
    const e = await loadExam(g.DB, g.me.id, data.id);
    if (!e) return fail("not_found");
    if (e.status === "marked" && e.result) return { ok: true as const, result: JSON.parse(e.result) };
    if (e.status !== "submitted") return fail("submit_first");
    const ids = JSON.parse(e.item_ids) as string[];
    const parts = await loadParts(g.DB, ids);
    const resp = ((await g.DB.prepare("SELECT part_id, answer, awarded FROM cq_responses WHERE exam_id = ?").bind(e.id).all<{ part_id: string; answer: string | null; awarded: number | null }>()).results ?? []);
    const items = ids.map((id) => ({ id, parts: parts.filter((p) => p.item_id === id).map((p) => ({ id: p.id, label: p.label as never, level: p.level as never, marks: Number(p.marks) })) }));
    const r = examResult(items, Number(e.answer_count), resp.map((x) => ({ partId: x.part_id, answer: x.answer, awarded: x.awarded == null ? null : Number(x.awarded) })));
    if (r.unmarkedParts > 0) return fail("parts_unmarked", String(r.unmarkedParts));
    const result = { ...r, seconds: Math.round((Date.parse(e.submitted_at ?? now()) - Date.parse(e.started_at)) / 1000), durationSec: Number(e.duration_sec), marking: "self" as const };
    await g.DB.prepare("UPDATE cq_exams SET status = 'marked', marked_at = ?, result = ? WHERE id = ? AND user_id = ? AND status = 'submitted'").bind(now(), JSON.stringify(result), e.id, g.me.id).run();
    return { ok: true as const, result };
  });
