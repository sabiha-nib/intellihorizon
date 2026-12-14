// Implementations of the five public MCP servers listed in catalog.ts. Read-only and public: they return the
// curriculum catalogue, published questions (answers only after an attempt), reviewed formulas and topics, and the
// published /docs content when /docs is open. Never textbook passage text, account data or anyone's answers.
import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";

import { ACTIVE_VERSION } from "../curriculum/config";
import { realChapterSql } from "../curriculum/answer-key";
import { SUBJECTS, SUPPORTED_GRADES, bookGrade, subjectIdsForGrade } from "../curriculum/registry";
import { sectionMarkdown } from "../docs/export";
import { liveData } from "../docs/live.server";
import { availability, dhakaLabel } from "../docs/schedule";
import { readConfig, readPublished } from "../docs/store.server";
import { grade } from "../learning/rules";
import { MCP_SERVERS } from "./catalog";
import { ToolError, type McpServer, type McpTool } from "./protocol";

export type McpCtx = { DB: D1Database; origin: string };

const VERSION = "1.0.0";
const REVIEWED = "('checked', 'teacher_reviewed')";
// A chapter is public when its book is in the active curriculum version, not retired, and it is a real chapter (not the answer key).
const LIVE_CHAPTER = `t.version_id = '${ACTIVE_VERSION}' AND t.status != 'retired' AND ${realChapterSql("c")}`;

const id = z.string().trim().min(1).max(120);
const limit = (max: number, dflt: number) => z.number().int().min(1).max(max).default(dflt);
const all = async <T>(DB: D1Database, sql: string, ...args: (string | number)[]) => ((await DB.prepare(sql).bind(...args).all<T>()).results ?? []) as T[];
const one = <T>(DB: D1Database, sql: string, ...args: (string | number)[]) => DB.prepare(sql).bind(...args).first<T>();
const likeOf = (q: string) => `%${q.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
const json = <T>(s: string | null): T | null => { if (!s) return null; try { return JSON.parse(s) as T; } catch { return null; } };

function tool<C, S extends z.ZodObject>(server: string, name: string, input: S, run: (args: z.output<S>, ctx: C) => Promise<unknown>): McpTool<C> {
  const info = MCP_SERVERS.find((s) => s.name === server)?.tools.find((t) => t.name === name);
  if (!info) throw new Error(`MCP tool ${server}/${name} is missing from catalog.ts`);
  return { ...info, input, run: run as McpTool<C>["run"] };
}

function server(name: string, instructions: string, tools: McpTool<McpCtx>[]): McpServer<McpCtx> {
  const info = MCP_SERVERS.find((s) => s.name === name);
  if (!info) throw new Error(`MCP server ${name} is missing from catalog.ts`);
  return { name, title: info.title, version: VERSION, instructions, tools };
}

async function chapterOrFail(DB: D1Database, chapterId: string) {
  const c = await one<{ id: string; title: string; label: string | null; position: number; start_page: number | null; end_page: number | null; book_id: string; book_title: string; grade: number; subject_key: string; subject_name: string }>(DB,
    `SELECT c.id, c.title, c.label, c.position, c.start_page, c.end_page, t.id AS book_id, t.title AS book_title, t.grade, t.subject_key, t.subject_name
       FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE c.id = ? AND ${LIVE_CHAPTER}`, chapterId);
  if (!c) throw new ToolError(`No chapter with id "${chapterId}". Use the curriculum server's list_chapters to find chapter ids.`);
  return c;
}

const curriculum = server("curriculum", "Browse the NCTB Bangla Medium curriculum: list_subjects, then list_textbooks, then list_chapters, then get_chapter. Ids from one call are inputs to the next.", [
  tool("curriculum", "list_subjects", z.object({}), async () => ({
    subjects: SUBJECTS.map((s) => ({ id: s.id, name: s.label.en, name_bn: s.label.bn, classes: SUPPORTED_GRADES.filter((g) => subjectIdsForGrade(g).includes(s.id)) })),
  })),
  tool("curriculum", "list_textbooks", z.object({ class: z.number().int().min(1).max(12).optional().describe("Class (grade), e.g. 7"), subject: z.string().max(40).optional().describe("Subject id from list_subjects, e.g. mathematics") }), async (a, { DB }) => {
    const where = [`t.version_id = ?`, `t.status != 'retired'`];
    const args: (string | number)[] = [ACTIVE_VERSION];
    if (a.class !== undefined) { where.push("t.grade = ?"); args.push(bookGrade(a.class)); }
    if (a.subject) { where.push("t.subject_key = ?"); args.push(a.subject); }
    const rows = await all<{ id: string; title: string; grade: number; subject_key: string; subject_name: string; language: string; edition: string | null; official_url: string | null; chapters: number }>(DB,
      `SELECT t.id, t.title, t.grade, t.subject_key, t.subject_name, t.language, t.edition, t.official_url,
              (SELECT COUNT(*) FROM chapters c WHERE c.textbook_id = t.id AND ${realChapterSql("c")}) AS chapters
         FROM textbooks t WHERE ${where.join(" AND ")} ORDER BY t.grade, t.subject_key, t.title LIMIT 100`, ...args);
    return { textbooks: rows.map((r) => ({ id: r.id, title: r.title, classes: r.grade === 9 ? [9, 10] : [r.grade], subject: r.subject_key, subject_name: r.subject_name, language: r.language, edition: r.edition, official_url: r.official_url, chapters: Number(r.chapters) })) };
  }),
  tool("curriculum", "list_chapters", z.object({ textbook_id: id.describe("Textbook id from list_textbooks") }), async (a, { DB }) => {
    const book = await one<{ id: string; title: string }>(DB, "SELECT id, title FROM textbooks WHERE id = ? AND version_id = ? AND status != 'retired'", a.textbook_id, ACTIVE_VERSION);
    if (!book) throw new ToolError(`No textbook with id "${a.textbook_id}". Use list_textbooks to find textbook ids.`);
    const rows = await all<{ id: string; position: number; label: string | null; title: string; start_page: number | null; end_page: number | null }>(DB,
      `SELECT c.id, c.position, c.label, c.title, c.start_page, c.end_page FROM chapters c WHERE c.textbook_id = ? AND ${realChapterSql("c")} ORDER BY c.position`, book.id);
    return { textbook: book, chapters: rows.map((c) => ({ id: c.id, position: c.position, label: c.label, title: c.title, printed_pages: c.start_page !== null && c.end_page !== null ? `${c.start_page}–${c.end_page}` : null })) };
  }),
  tool("curriculum", "get_chapter", z.object({ chapter_id: id.describe("Chapter id from list_chapters") }), async (a, { DB, origin }) => {
    const c = await chapterOrFail(DB, a.chapter_id);
    const [q, f, tp] = await Promise.all([
      one<{ n: number }>(DB, "SELECT COUNT(*) AS n FROM questions WHERE chapter_id = ? AND status = 'published'", c.id),
      one<{ n: number }>(DB, `SELECT COUNT(*) AS n FROM formulas WHERE chapter_id = ? AND review_status IN ${REVIEWED}`, c.id),
      one<{ n: number }>(DB, `SELECT COUNT(*) AS n FROM topics WHERE chapter_id = ? AND review_status IN ${REVIEWED}`, c.id),
    ]);
    return {
      id: c.id, title: c.title, label: c.label, position: c.position,
      printed_pages: c.start_page !== null && c.end_page !== null ? `${c.start_page}–${c.end_page}` : null,
      textbook: { id: c.book_id, title: c.book_title, subject: c.subject_key, subject_name: c.subject_name, classes: c.grade === 9 ? [9, 10] : [c.grade] },
      published_questions: Number(q?.n ?? 0), reviewed_formulas: Number(f?.n ?? 0), reviewed_topics: Number(tp?.n ?? 0),
      app_url: `${origin}/chapters/${encodeURIComponent(c.id)}`,
    };
  }),
]);

type QuestionRow = { id: string; type: "mcq" | "numeric" | "short"; prompt: string; options: string | null; answer: string; answer_kind: string | null; misconceptions: string | null; explanation: string | null; hint: string | null; unit: string | null; difficulty: number | null; source: string; source_page: number | null; language: string };

const practice = server("practice", "Use list_questions with a chapter id (from the curriculum server) to get published questions without answers. Send an answer with check_answer to grade it; the explanation comes back with the result. For multiple choice, answer with the option key.", [
  tool("practice", "list_questions", z.object({ chapter_id: id, limit: limit(20, 10), offset: z.number().int().min(0).max(5000).default(0) }), async (a, { DB }) => {
    const c = await chapterOrFail(DB, a.chapter_id);
    const rows = await all<QuestionRow>(DB, "SELECT * FROM questions WHERE chapter_id = ? AND status = 'published' ORDER BY difficulty, id LIMIT ? OFFSET ?", c.id, a.limit, a.offset);
    const total = await one<{ n: number }>(DB, "SELECT COUNT(*) AS n FROM questions WHERE chapter_id = ? AND status = 'published'", c.id);
    return {
      chapter: { id: c.id, title: c.title, textbook: c.book_title }, total: Number(total?.n ?? 0), offset: a.offset,
      questions: rows.map((q) => ({ id: q.id, type: q.type, prompt: q.prompt, options: json<unknown>(q.options), unit: q.unit, hint: q.hint, difficulty: q.difficulty, language: q.language, source: q.source === "textbook_exercise" ? "Textbook exercise" : "Written for IntelliHorizon", printed_page: q.source_page })),
    };
  }),
  tool("practice", "check_answer", z.object({ question_id: id, answer: z.string().trim().min(1).max(500) }), async (a, { DB }) => {
    const q = await one<QuestionRow>(DB, `SELECT q.* FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.id = ? AND q.status = 'published' AND ${LIVE_CHAPTER}`, a.question_id);
    if (!q) throw new ToolError(`No published question with id "${a.question_id}".`);
    const g = grade(q, a.answer);
    if (!g.readable) return { question_id: q.id, readable: false, message: "The answer could not be read. Send a number, an option key or a short answer." };
    return { question_id: q.id, readable: true, correct: g.correct, correct_answer: q.answer, explanation: q.explanation, common_mistake: g.misconception };
  }),
]);

type FormulaRow = { id: string; name: string; name_en: string | null; expression: string; variables: string | null; units: string | null; explanation: string | null; example: string | null; printed_page: number | null; chapter_id: string; chapter_title: string; book_title: string };
const FORMULA_SELECT = `SELECT f.id, f.name, f.name_en, f.expression, f.variables, f.units, f.explanation, f.example, f.printed_page, c.id AS chapter_id, c.title AS chapter_title, t.title AS book_title
  FROM formulas f JOIN chapters c ON c.id = f.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE f.review_status IN ${REVIEWED} AND ${LIVE_CHAPTER}`;
const formulaOut = (f: FormulaRow, full: boolean) => ({
  id: f.id, name: f.name, name_en: f.name_en, expression: f.expression, chapter: { id: f.chapter_id, title: f.chapter_title, textbook: f.book_title }, printed_page: f.printed_page,
  ...(full ? { variables: json<unknown>(f.variables) ?? f.variables, units: json<unknown>(f.units) ?? f.units, explanation: f.explanation, example: f.example } : {}),
});

const formulas = server("formulas", "Search reviewed textbook formulas with search_formulas (by name, expression or chapter), then get_formula for variables, units and a worked example.", [
  tool("formulas", "search_formulas", z.object({ query: z.string().trim().max(80).optional(), chapter_id: id.optional(), limit: limit(50, 20) }), async (a, { DB }) => {
    if (!a.query && !a.chapter_id) throw new ToolError("Give a query, a chapter_id, or both.");
    const where: string[] = []; const args: (string | number)[] = [];
    if (a.chapter_id) { where.push("f.chapter_id = ?"); args.push(a.chapter_id); }
    if (a.query) { const l = likeOf(a.query.normalize("NFC")); where.push("(f.name LIKE ? ESCAPE '\\' OR f.name_en LIKE ? ESCAPE '\\' OR f.expression LIKE ? ESCAPE '\\')"); args.push(l, l, l); }
    const rows = await all<FormulaRow>(DB, `${FORMULA_SELECT} AND ${where.join(" AND ")} ORDER BY c.position, f.name LIMIT ?`, ...args, a.limit);
    return { formulas: rows.map((f) => formulaOut(f, false)) };
  }),
  tool("formulas", "get_formula", z.object({ formula_id: id }), async (a, { DB }) => {
    const f = await one<FormulaRow>(DB, `${FORMULA_SELECT} AND f.id = ?`, a.formula_id);
    if (!f) throw new ToolError(`No reviewed formula with id "${a.formula_id}".`);
    return formulaOut(f, true);
  }),
]);

const knowledgeMap = server("knowledge-map", "list_topics gives a chapter's reviewed topics; get_topic gives one topic with its subtopics and reviewed links (prerequisite, related, application, contrast), each with the reason for the link.", [
  tool("knowledge-map", "list_topics", z.object({ chapter_id: id }), async (a, { DB }) => {
    const c = await chapterOrFail(DB, a.chapter_id);
    const rows = await all<{ id: string; title: string; title_en: string | null; skill: string | null; printed_page: number | null }>(DB,
      `SELECT id, title, title_en, skill, printed_page FROM topics WHERE chapter_id = ? AND review_status IN ${REVIEWED} ORDER BY position, title`, c.id);
    return { chapter: { id: c.id, title: c.title, textbook: c.book_title }, topics: rows };
  }),
  tool("knowledge-map", "get_topic", z.object({ topic_id: id }), async (a, { DB }) => {
    const t = await one<{ id: string; title: string; title_en: string | null; skill: string | null; printed_page: number | null; chapter_id: string }>(DB,
      `SELECT tp.id, tp.title, tp.title_en, tp.skill, tp.printed_page, tp.chapter_id FROM topics tp JOIN chapters c ON c.id = tp.chapter_id JOIN textbooks t ON t.id = c.textbook_id
        WHERE tp.id = ? AND tp.review_status IN ${REVIEWED} AND ${LIVE_CHAPTER}`, a.topic_id);
    if (!t) throw new ToolError(`No reviewed topic with id "${a.topic_id}".`);
    const [subtopics, links] = await Promise.all([
      all<{ id: string; title: string; title_en: string | null }>(DB, `SELECT id, title, title_en FROM topics WHERE parent_id = ? AND review_status IN ${REVIEWED} ORDER BY position`, t.id).catch(() => []),
      all<{ kind: string; justification: string; other_id: string; other_title: string; direction: string }>(DB,
        `SELECT l.kind, l.justification, o.id AS other_id, o.title AS other_title, CASE WHEN l.from_topic = ? THEN 'to' ELSE 'from' END AS direction
           FROM concept_links l JOIN topics o ON o.id = CASE WHEN l.from_topic = ? THEN l.to_topic ELSE l.from_topic END
          WHERE (l.from_topic = ? OR l.to_topic = ?) AND l.review_status IN ${REVIEWED} AND o.review_status IN ${REVIEWED} ORDER BY l.kind, o.title`, t.id, t.id, t.id, t.id),
    ]);
    return { ...t, subtopics, links: links.map((l) => ({ kind: l.kind, direction: l.direction, topic: { id: l.other_id, title: l.other_title }, reason: l.justification })) };
  }),
]);

async function docsOpen(DB: D1Database) {
  const a = availability(await readConfig(DB), new Date());
  if (!a.open) throw new ToolError(`The IntelliHorizon docs are not available right now${a.opensAt ? `; they open on ${dhakaLabel(a.opensAt)} (Dhaka)` : ""}.`);
}

const docs = server("docs", "The published IntelliHorizon pitch and technical documentation. Start with get_docs_outline; it says whether /docs is open and lists the section ids for get_docs_section.", [
  tool("docs", "get_docs_outline", z.object({}), async (_a, { DB, origin }) => {
    const a = availability(await readConfig(DB), new Date());
    if (!a.open) return { open: false, opens_at: a.opensAt, closed_at: a.closedAt, url: `${origin}/docs` };
    const doc = await readPublished(DB);
    const list = doc.content.sections.filter((s) => !s.hidden);
    return {
      open: true, url: `${origin}/docs`, markdown_url: `${origin}/api/docs.md`, version: doc.version, published_at: doc.publishedAt,
      sections: list.map((s, i) => ({ id: s.id, number: i + 1, part: s.part === "pitch" ? "Pitch" : "Technical", title: s.title })),
    };
  }),
  tool("docs", "get_docs_section", z.object({ section_id: id.describe("Section id from get_docs_outline, e.g. architecture") }), async (a, { DB, origin }) => {
    await docsOpen(DB);
    const doc = await readPublished(DB);
    const s = doc.content.sections.find((x) => x.id === a.section_id && !x.hidden);
    if (!s) throw new ToolError(`No published section with id "${a.section_id}". Use get_docs_outline for the list.`);
    return sectionMarkdown(s, await liveData(), doc.content, origin);
  }),
  tool("docs", "get_live_stats", z.object({}), async (_a, { DB }) => {
    await docsOpen(DB);
    const live = await liveData();
    return { generated_at: live.generatedAt, cached_for_seconds: live.cachedForSeconds, counts: live.counts, features: live.features, deploy: live.deploy };
  }),
]);

export const SERVERS: McpServer<McpCtx>[] = [curriculum, practice, formulas, knowledgeMap, docs];
export const serverByName = (name: string) => SERVERS.find((s) => s.name === name) ?? null;
