// TopicWise: topics inside chapters, with five separate coverage dimensions per topic (never one blended percentage):
// curriculum coverage (does checked material exist?), learning coverage (has the student opened it?), assessment
// coverage (has the student answered its questions?), mastery evidence (the mastery rule), revision status (due items).
// Students see only topics an admin checked or a teacher reviewed. Admins create and review topics here.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { requireAdmin } from "../curriculum/admin.server";
import { STUDENT_VISIBLE } from "../curriculum/retrieval.server";
import { audit } from "../learning/engine.server";
import { topicState } from "../learning/quiz";
import { masteryStatus } from "../learning/rules";
import { TOPIC_SELECT, evidence, type TopicRow } from "../learning/topics.server";

type Fail = { ok: false; code: string; detail?: string };
const fail = (code: string, detail?: string): Fail => ({ ok: false, code, detail });
const now = () => new Date().toISOString();
type D1 = NonNullable<ReturnType<typeof bindings>["DB"]>;

export const listTopics = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  const me = await currentUser();
  if (!DB || !me) return fail("signed_out");
  const rows = (await DB.prepare(`${TOPIC_SELECT} WHERE tp.review_status IN ('checked', 'teacher_reviewed') ORDER BY t.subject_key, c.position, tp.position`).all<TopicRow>()).results ?? [];
  // Chapters that have published questions but no reviewed topic: shown honestly as "topics not yet defined".
  const gaps = (await DB.prepare(`SELECT c.id, c.title, c.position, t.subject_key, COUNT(q.id) AS n,
      SUM(CASE WHEN q.skill IS NULL OR q.skill NOT IN (SELECT skill FROM topics WHERE chapter_id = c.id AND skill IS NOT NULL AND review_status IN ('checked', 'teacher_reviewed')) THEN 1 ELSE 0 END) AS unlinked
    FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.status = 'published' GROUP BY c.id, t.subject_key, t.title`).all<{ id: string; title: string; position: number; subject_key: string; n: number; unlinked: number }>()).results ?? [];
  const chapters = (await DB.prepare("SELECT COUNT(*) AS n FROM chapters").first<{ n: number }>())?.n ?? 0;
  const withTopics = new Set(rows.map((r) => r.chapter_id)).size;
  return { ok: true as const, topics: await evidence(DB, me.id, rows), unlinked: gaps.filter((g) => g.unlinked > 0), chapters, chaptersWithTopics: withTopics };
});

export const getTopic = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { DB } = bindings();
    const me = await currentUser();
    if (!DB || !me) return fail("signed_out");
    const t = await DB.prepare(`${TOPIC_SELECT} WHERE tp.id = ? AND tp.review_status IN ('checked', 'teacher_reviewed')`).bind(data.id).first<TopicRow>();
    if (!t) return fail("not_found");
    const [ev] = await evidence(DB, me.id, [t]);
    const [objectives, passage, history] = await Promise.all([
      DB.prepare("SELECT text, source_page FROM objectives WHERE chapter_id = ? ORDER BY position").bind(t.chapter_id).all<{ text: string; source_page: number | null }>(),
      t.source_passage_id ? DB.prepare(`SELECT p.id, p.text, p.page, p.review_status, t.page_offset, t.title, t.language, t.license_status FROM passages p JOIN textbooks t ON t.id = p.textbook_id WHERE p.id = ? AND ${STUDENT_VISIBLE}`).bind(t.source_passage_id).first<{ id: number; text: string; page: number; review_status: string | null; page_offset: number | null; title: string; language: string; license_status: string }>() : Promise.resolve(null),
      t.skill ? DB.prepare("SELECT a.correct, a.created_at, a.mode, a.misconception FROM attempts a JOIN questions q ON q.id = a.question_id WHERE a.user_id = ? AND q.chapter_id = ? AND q.skill = ? ORDER BY a.id DESC LIMIT 20").bind(me.id, t.chapter_id, t.skill).all<{ correct: number; created_at: string; mode: string; misconception: string | null }>() : Promise.resolve({ results: [] }),
    ]);
    const offset = (await DB.prepare("SELECT page_offset FROM textbooks WHERE id = ?").bind(t.textbook_id).first<{ page_offset: number | null }>())?.page_offset ?? null;
    // Only links a person has reviewed, between topics that are themselves reviewed (G10).
    const prereqs = (await DB.prepare(`SELECT r.id, r.title, r.title_en, tp.justification, tp.review_status FROM topic_prerequisites tp JOIN topics r ON r.id = tp.requires_topic_id
        WHERE tp.topic_id = ? AND tp.review_status IN ('checked', 'teacher_reviewed') AND r.review_status IN ('checked', 'teacher_reviewed') ORDER BY r.title`).bind(t.id).all<{ id: string; title: string; title_en: string | null; justification: string; review_status: string }>()).results ?? [];
    const subtopics = (await DB.prepare("SELECT id, title, title_en FROM topics WHERE parent_id = ? AND review_status IN ('checked', 'teacher_reviewed') ORDER BY position").bind(t.id).all<{ id: string; title: string; title_en: string | null }>()).results ?? [];
    return {
      ok: true as const,
      prereqs,
      subtopics,
      topic: ev,
      objectives: (objectives.results ?? []).map((o) => ({ text: o.text, printedPage: o.source_page !== null && offset !== null ? o.source_page - offset : null })),
      passage: passage ? { id: passage.id, text: passage.text, pdfPage: passage.page, printedPage: passage.page_offset !== null ? passage.page - passage.page_offset : null, reviewStatus: passage.review_status, book: passage.title, language: passage.language, license: passage.license_status } : null,
      history: history.results ?? [],
    };
  });

/* ─────────── Admin: create and review topics ─────────── */

async function adminGuard() {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (!sameOrigin()) return { error: fail("bad_origin") } as const;
  const admin = await requireAdmin();
  if (!admin) return { error: fail("not_admin") } as const;
  return { DB, admin, error: null } as const;
}

export const adminTopics = createServerFn({ method: "POST" })
  .inputValidator(z.object({ chapterId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await adminGuard();
    if (g.error) return g.error;
    const [topics, skills] = await Promise.all([
      g.DB.prepare(`${TOPIC_SELECT} WHERE tp.chapter_id = ? ORDER BY tp.position`).bind(data.chapterId).all<TopicRow>(),
      g.DB.prepare("SELECT skill, COUNT(*) AS n FROM questions WHERE chapter_id = ? AND status = 'published' AND skill IS NOT NULL GROUP BY skill").bind(data.chapterId).all<{ skill: string; n: number }>(),
    ]);
    const ids = (topics.results ?? []).map((x) => x.id);
    const prereqs = ids.length ? ((await g.DB.prepare(`SELECT tp.topic_id, tp.requires_topic_id, tp.justification, tp.source_passage_id, tp.review_status, r.title AS requires_title FROM topic_prerequisites tp JOIN topics r ON r.id = tp.requires_topic_id WHERE tp.topic_id IN (${ids.map(() => "?").join(",")}) ORDER BY tp.created_at`).bind(...ids)
      .all<{ topic_id: string; requires_topic_id: string; justification: string; source_passage_id: number | null; review_status: string; requires_title: string }>()).results ?? []) : [];
    // Candidate prerequisites: other topics in the same book (any chapter), so links stay within one curriculum.
    const candidates = (await g.DB.prepare(`SELECT tp.id, tp.title, c.position AS chapter_position FROM topics tp JOIN chapters c ON c.id = tp.chapter_id
        WHERE c.textbook_id = (SELECT textbook_id FROM chapters WHERE id = ?) AND tp.review_status != 'rejected' ORDER BY c.position, tp.position`).bind(data.chapterId).all<{ id: string; title: string; chapter_position: number }>()).results ?? [];
    return { ok: true as const, topics: topics.results ?? [], skills: skills.results ?? [], prereqs, candidates };
  });

/** Would adding "topic requires requires" close a loop? Walks existing prerequisite links from requires. */
async function makesCycle(DB: D1, topicId: string, requiresId: string): Promise<boolean> {
  const seen = new Set<string>();
  let frontier = [requiresId];
  while (frontier.length && seen.size < 500) {
    if (frontier.includes(topicId)) return true;
    frontier.forEach((x) => seen.add(x));
    const rows = (await DB.prepare(`SELECT requires_topic_id AS id FROM topic_prerequisites WHERE review_status != 'rejected' AND topic_id IN (${frontier.map(() => "?").join(",")})`).bind(...frontier).all<{ id: string }>()).results ?? [];
    frontier = rows.map((r) => r.id).filter((x) => !seen.has(x));
  }
  return false;
}

export const savePrerequisite = createServerFn({ method: "POST" })
  .inputValidator(z.object({ topicId: z.string().uuid(), requiresTopicId: z.string().uuid(), justification: z.string().min(10).max(600), sourcePassageId: z.number().int().positive().nullable() }))
  .handler(async ({ data }) => {
    const g = await adminGuard();
    if (g.error) return g.error;
    if (data.topicId === data.requiresTopicId) return fail("same_topic", "A topic can't be its own prerequisite.");
    const both = (await g.DB.prepare("SELECT tp.id, c.textbook_id FROM topics tp JOIN chapters c ON c.id = tp.chapter_id WHERE tp.id IN (?, ?)").bind(data.topicId, data.requiresTopicId).all<{ id: string; textbook_id: string }>()).results ?? [];
    if (both.length !== 2 || both[0].textbook_id !== both[1].textbook_id) return fail("different_book", "Both topics must be in the same book.");
    if (await makesCycle(g.DB, data.topicId, data.requiresTopicId)) return fail("cycle", "That link would make a loop of prerequisites.");
    if (data.sourcePassageId) {
      const p = await g.DB.prepare("SELECT id FROM passages WHERE id = ? AND textbook_id = ?").bind(data.sourcePassageId, both[0].textbook_id).first();
      if (!p) return fail("passage_not_in_book", "That passage isn't in this book.");
    }
    try {
      await g.DB.prepare("INSERT INTO topic_prerequisites (topic_id, requires_topic_id, justification, source_passage_id, review_status, created_by, created_at) VALUES (?, ?, ?, ?, 'draft', ?, ?)")
        .bind(data.topicId, data.requiresTopicId, data.justification.trim(), data.sourcePassageId, g.admin.id, now()).run();
    } catch { return fail("duplicate", "That prerequisite is already recorded."); }
    await audit(g.DB, g.admin.id, "prerequisite_created", `topic:${data.topicId}`, { requires: data.requiresTopicId });
    return { ok: true as const };
  });

export const reviewPrerequisite = createServerFn({ method: "POST" })
  .inputValidator(z.object({ topicId: z.string().uuid(), requiresTopicId: z.string().uuid(), status: z.enum(["checked", "teacher_reviewed", "draft"]).or(z.literal("delete")) }))
  .handler(async ({ data }) => {
    const g = await adminGuard();
    if (g.error) return g.error;
    const row = await g.DB.prepare("SELECT review_status FROM topic_prerequisites WHERE topic_id = ? AND requires_topic_id = ?").bind(data.topicId, data.requiresTopicId).first<{ review_status: string }>();
    if (!row) return fail("not_found");
    if (data.status === "teacher_reviewed" && row.review_status !== "checked") return fail("must_be_checked_first");
    if (data.status === "delete") await g.DB.prepare("DELETE FROM topic_prerequisites WHERE topic_id = ? AND requires_topic_id = ?").bind(data.topicId, data.requiresTopicId).run();
    else await g.DB.prepare("UPDATE topic_prerequisites SET review_status = ?, reviewed_by = ?, reviewed_at = ? WHERE topic_id = ? AND requires_topic_id = ?").bind(data.status, data.status === "draft" ? null : g.admin.id, data.status === "draft" ? null : now(), data.topicId, data.requiresTopicId).run();
    await audit(g.DB, g.admin.id, `prerequisite_${data.status}`, `topic:${data.topicId}`, { requires: data.requiresTopicId, from: row.review_status });
    return { ok: true as const };
  });

export const saveTopic = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    id: z.string().uuid().nullable(),
    chapterId: z.string().uuid(),
    title: z.string().min(2).max(120),
    titleEn: z.string().max(120).nullable(),
    skill: z.string().max(40).nullable(),
    sourcePassageId: z.number().int().positive().nullable(),
    provenance: z.string().min(5).max(300),
    parentId: z.string().uuid().nullable().default(null),
  }))
  .handler(async ({ data }) => {
    const g = await adminGuard();
    if (g.error) return g.error;
    if (data.sourcePassageId) {
      const p = await g.DB.prepare("SELECT p.id FROM passages p JOIN chapters c ON c.textbook_id = p.textbook_id AND p.page BETWEEN c.start_page AND c.end_page WHERE p.id = ? AND c.id = ?").bind(data.sourcePassageId, data.chapterId).first();
      if (!p) return fail("passage_not_in_chapter", "That passage isn't inside this chapter's pages.");
    }
    if (data.parentId) {
      if (data.parentId === data.id) return fail("bad_parent", "A topic can't be its own parent.");
      const par = await g.DB.prepare("SELECT parent_id FROM topics WHERE id = ? AND chapter_id = ?").bind(data.parentId, data.chapterId).first<{ parent_id: string | null }>();
      if (!par) return fail("bad_parent", "The parent topic must be in the same chapter.");
      if (par.parent_id) return fail("bad_parent", "Subtopics go one level deep: choose a top-level topic as the parent.");
    }
    const ts = now();
    const title = data.title.normalize("NFC").trim();
    try {
      if (data.id) {
        // Any edit returns the topic to draft: it has to be reviewed again before students see it.
        await g.DB.prepare("UPDATE topics SET title = ?, title_en = ?, skill = ?, source_passage_id = ?, provenance = ?, review_status = 'draft', reviewed_by = NULL, reviewed_at = NULL WHERE id = ? AND chapter_id = ?")
          .bind(title, data.titleEn, data.skill, data.sourcePassageId, data.provenance, data.id, data.chapterId).run();
        await g.DB.prepare("UPDATE topics SET parent_id = ? WHERE id = ?").bind(data.parentId, data.id).run();
      } else {
        const pos = (await g.DB.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS n FROM topics WHERE chapter_id = ?").bind(data.chapterId).first<{ n: number }>())?.n ?? 1;
        await g.DB.prepare("INSERT INTO topics (id, chapter_id, position, title, title_en, skill, source_passage_id, provenance, review_status, created_by, created_at, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)")
          .bind(crypto.randomUUID(), data.chapterId, pos, title, data.titleEn, data.skill, data.sourcePassageId, data.provenance, g.admin.id, ts, data.parentId).run();
      }
    } catch {
      return fail("duplicate_topic", "This chapter already has a topic with that title.");
    }
    await audit(g.DB, g.admin.id, data.id ? "topic_edited" : "topic_created", data.chapterId, { title });
    return { ok: true as const };
  });

export const reviewTopic = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["checked", "teacher_reviewed", "rejected", "draft"]), confirmed: z.boolean().default(false), teacherName: z.string().max(80).nullable().default(null), note: z.string().max(300).nullable().default(null) }))
  .handler(async ({ data }) => {
    const g = await adminGuard();
    if (g.error) return g.error;
    const t = await g.DB.prepare("SELECT review_status FROM topics WHERE id = ?").bind(data.id).first<{ review_status: string }>();
    if (!t) return fail("not_found");
    if (data.status === "checked" && !data.confirmed) return fail("confirm_required", "Confirm the topic title appears in the book (heading, contents page or checked passage).");
    if (data.status === "teacher_reviewed" && (data.teacherName?.trim().length ?? 0) < 2) return fail("teacher_name_required", "Record the name of the teacher who reviewed it.");
    if (data.status === "teacher_reviewed" && t.review_status !== "checked") return fail("must_be_checked_first");
    if (data.status === "rejected" && !data.note?.trim()) return fail("note_required", "Say why it is rejected.");
    const note = data.status === "teacher_reviewed" ? `Teacher: ${data.teacherName!.trim()}${data.note ? ` — ${data.note}` : ""}` : data.note;
    await g.DB.prepare("UPDATE topics SET review_status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?").bind(data.status, note, g.admin.id, now(), data.id).run();
    await audit(g.DB, g.admin.id, `topic_${data.status}`, `topic:${data.id}`, { from: t.review_status });
    return { ok: true as const };
  });
