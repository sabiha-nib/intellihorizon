// IntelliQuiz: practice sets with modes, navigation, deferred or immediate feedback and post-practice analysis.
// Questions are chosen on the server from published questions only. Every graded answer goes through recordAttempt
// (the same path as Learning Sessions) with a per-set event id, so XP, revision scheduling and mistake records stay
// server-decided and can't be paid twice.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { afterAnswer } from "../workflows/hooks.server";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { DAY_SHIFT, localDay, recordAttempt, rebrand } from "../learning/engine.server";
import { QUESTION_TYPES, QUIZ_MODES, analyseQuiz, examSeconds, feedbackFor, filterPool, mistakeStatus, pickQuiz, questionOrigin, type History, type QuizMode } from "../learning/quiz";
import { bookGrade } from "../curriculum/registry";
import { displayAnswer } from "../learning/rules";
import { pacing } from "../learning/study";
import { BOSS_HEARTS, BOSS_MAX_HP, BOSS_MIN_HP, bossFor, bossHp, bossOutcome, bossRecords, bossSize, bossStars, type BossBattle } from "../learning/boss";
import { shiftDay, weekStart, weeklyQuests, type DayCounts } from "../learning/quests";
import { RUSH_COUNT, RUSH_SECONDS, rushScore, rushSummary, type RushAttempt, type RushPlay, DUEL_MIN_QUESTIONS, duelMark, duelOrigin, duelOutcome, duelRecord, type DuelOutcome } from "../learning/rush";

type Fail = { ok: false; code: string; available?: number };
const fail = (code: string, available?: number): Fail => (available === undefined ? { ok: false, code } : { ok: false, code, available });
const now = () => new Date().toISOString();
const GRACE_SEC = 30;

async function guard(mutation: boolean) {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (mutation && !sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, error: null } as const;
}

type QRow = { id: string; chapter_id: string; type: "mcq" | "numeric" | "short"; answer_kind: string | null; prompt: string; options: string | null; hint: string | null; unit: string | null; language: string; source: string; provenance: string | null; skill: string | null; difficulty: number | null; answer: string; explanation: string | null; source_page: number | null; misconceptions: string | null };

function prov(q: { provenance: string | null }): Record<string, unknown> {
  try { return q.provenance ? (JSON.parse(rebrand(q.provenance)) as Record<string, unknown>) : {}; } catch { return {}; }
}
/** What a question's origin is, said plainly. AI drafts keep their AI label after a reviewer publishes them. */
const origin = (q: { source: string; provenance: string | null }) => questionOrigin(q.source, prov(q));
/** Attribution an open dataset's licence requires: its name, licence and link (never the answer). */
const creditOf = (p: Record<string, unknown>) => (p.origin === "open-dataset" && typeof p.dataset === "string" ? { dataset: p.dataset, licence: typeof p.licence === "string" ? p.licence : "", url: typeof p.url === "string" ? p.url : null } : null);
function toClient(q: QRow) {
  const p = prov(q);
  return {
    id: q.id, type: q.type, answerKind: q.answer_kind, prompt: q.prompt, options: q.options ? (JSON.parse(q.options) as { id: string; text: string }[]) : null,
    hint: q.hint, unit: q.unit, language: q.language, skill: q.skill, difficulty: q.difficulty, origin: origin(q), chapterId: q.chapter_id,
    printedPage: typeof p.printedPage === "number" ? p.printedPage : null, exercise: typeof p.exercise === "string" ? p.exercise : null,
    credit: creditOf(p),
  };
}
export type QuizQuestion = ReturnType<typeof toClient>;
const feedbackOf = (q: QRow) => ({ correctAnswer: displayAnswer(q as never), explanation: q.explanation });

const SELECT_Q = "SELECT id, chapter_id, type, answer_kind, prompt, options, hint, unit, language, source, provenance, skill, difficulty, answer, explanation, source_page, misconceptions FROM questions WHERE status = 'published'";

async function history(DB: D1, userId: string): Promise<History> {
  const rows = (await DB.prepare("SELECT question_id, correct, created_at FROM attempts WHERE user_id = ? ORDER BY id").bind(userId).all<{ question_id: string; correct: number }>()).results ?? [];
  const due = new Set(((await DB.prepare("SELECT question_id FROM review_state WHERE user_id = ? AND due_at <= ?").bind(userId, now()).all<{ question_id: string }>()).results ?? []).map((r) => r.question_id));
  const h: History = new Map();
  for (const r of rows) {
    const x = h.get(r.question_id) ?? { wrong: 0, correct: 0, due: due.has(r.question_id), lastCorrect: false };
    if (r.correct) x.correct++; else x.wrong++;
    x.lastCorrect = !!r.correct;
    h.set(r.question_id, x);
  }
  return h;
}
type D1 = NonNullable<ReturnType<typeof bindings>["DB"]>;

/** The book grade a student practises in (Classes 9 and 10 share one book set), or null when the profile has none. */
async function studentGrade(DB: D1, userId: string): Promise<number | null> {
  const p = await DB.prepare("SELECT grade FROM profiles WHERE user_id = ?").bind(userId).first<{ grade: number | null }>();
  return p?.grade ? bookGrade(Number(p.grade)) : null;
}
/** Published questions in a book grade (all grades when null), with what the builder and the bank filter on. */
const POOL_SQL = (grade: number | null) => `SELECT q.id, q.difficulty, q.skill, q.chapter_id, q.type FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id
  WHERE q.status = 'published' ${grade !== null ? "AND t.grade = ?" : ""}`;
type PoolRow = { id: string; difficulty: number | null; skill: string | null; chapter_id: string; type: string };
async function poolFor(DB: D1, grade: number | null): Promise<PoolRow[]> {
  return (await DB.prepare(POOL_SQL(grade)).bind(...(grade !== null ? [grade] : [])).all<PoolRow>()).results ?? [];
}

/* ─────────── Home: what each mode can offer right now ─────────── */

export const quizHome = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  // Practice stays inside the student's own class: no questions from another class's books.
  const grade = await studentGrade(g.DB, g.me.id);
  const gradeSql = grade !== null ? "AND t.grade = ?" : "";
  const gradeArg = grade !== null ? [grade] : [];
  const [chapters, topics, recent, pool] = await Promise.all([
    g.DB.prepare(`SELECT c.id, c.position, c.title, t.subject_key, t.title AS book, t.grade, COUNT(q.id) AS n FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.status = 'published' ${gradeSql} GROUP BY c.id, t.subject_key, t.title, t.grade ORDER BY t.subject_key, c.position`).bind(...gradeArg).all<{ id: string; position: number; title: string; subject_key: string; book: string; grade: number; n: number }>(),
    g.DB.prepare(`SELECT tp.id, tp.title, tp.title_en, tp.skill, tp.chapter_id, (SELECT COUNT(*) FROM questions q WHERE q.status = 'published' AND q.chapter_id = tp.chapter_id AND q.skill = tp.skill) AS n FROM topics tp JOIN chapters c ON c.id = tp.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE tp.review_status IN ('checked', 'teacher_reviewed') ${gradeSql} ORDER BY tp.chapter_id, tp.position`).bind(...gradeArg).all<{ id: string; title: string; title_en: string | null; skill: string | null; chapter_id: string; n: number }>(),
    g.DB.prepare("SELECT id, mode, status, started_at, submitted_at, result, time_limit_sec FROM quiz_sets WHERE user_id = ? ORDER BY started_at DESC LIMIT 10").bind(g.me.id).all<{ id: string; mode: string; status: string; started_at: string; submitted_at: string | null; result: string | null; time_limit_sec: number | null }>(),
    poolFor(g.DB, grade),
  ]);
  const h = await history(g.DB, g.me.id);
  const inScope = new Set(pool.map((q) => q.id));
  const mistakes = [...h].filter(([id, x]) => !x.lastCorrect && inScope.has(id)).length;
  const daily = await g.DB.prepare("SELECT id, status FROM quiz_sets WHERE user_id = ? AND mode = 'daily' AND day = ?").bind(g.me.id, localDay()).first<{ id: string; status: string }>();
  return {
    ok: true as const,
    grade,
    chapters: chapters.results ?? [],
    topics: (topics.results ?? []).filter((t) => t.n > 0),
    // Compact question metadata so the mock exam builder can say exactly how many questions fit a choice.
    pool: pool.map((q) => ({ c: q.chapter_id, t: q.type, d: q.difficulty })),
    mistakes,
    daily: daily ?? null,
    total: pool.length,
    recent: (recent.results ?? []).map((r) => {
      const res = r.result ? (JSON.parse(r.result) as { correct: number; total: number; attempted: number }) : null;
      return { id: r.id, mode: r.mode, status: r.status, startedAt: r.started_at, submittedAt: r.submitted_at, timed: !!r.time_limit_sec, correct: res?.correct ?? null, attempted: res?.attempted ?? null, total: res?.total ?? null };
    }),
  };
});

/* ─────────── Start ─────────── */

const StartInput = z.object({
  mode: z.enum(QUIZ_MODES),
  chapterId: z.string().uuid().nullable().default(null),
  topicId: z.string().uuid().nullable().default(null),
  count: z.number().int().min(1).max(50).default(5),
  // Mock exam builder: several chapters, question types, one difficulty, and the student's own time limit.
  chapterIds: z.array(z.string().uuid()).max(60).default([]),
  types: z.array(z.enum(QUESTION_TYPES)).max(3).default([]),
  difficulty: z.number().int().min(1).max(3).nullable().default(null),
  minutes: z.number().int().min(1).max(180).nullable().default(null),
  // Retry only the questions answered wrong in one of the student's own submitted sets.
  fromSetId: z.string().uuid().nullable().default(null),
  // Practise questions picked in the Question Bank or the Mistake Book.
  questionIds: z.array(z.string().min(1).max(80)).max(30).default([]),
  // Refuse instead of quietly giving fewer questions than asked (the builder then offers the number that fits).
  strict: z.boolean().default(false),
});

export const startQuiz = createServerFn({ method: "POST" })
  .inputValidator(StartInput)
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`quiz:${g.me.id}`, 60, 3600))) return fail("rate_limited");
    let mode = data.mode as QuizMode;
    const day = localDay();
    if (mode === "daily") {
      const existing = await g.DB.prepare("SELECT id FROM quiz_sets WHERE user_id = ? AND mode = 'daily' AND day = ?").bind(g.me.id, day).first<{ id: string }>();
      if (existing) return { ok: true as const, id: existing.id, resumed: true };
    }
    const grade = await studentGrade(g.DB, g.me.id);
    let ids: string[];
    let chapterId = data.chapterId;
    if (data.fromSetId) {
      const from = await loadSet(g.DB, g.me.id, data.fromSetId);
      if (!from) return fail("not_found");
      const wrong = ((await g.DB.prepare("SELECT question_id FROM attempts WHERE user_id = ? AND client_event_id LIKE ? AND correct = 0").bind(g.me.id, `quiz:${from.id}:%`).all<{ question_id: string }>()).results ?? []).map((r) => r.question_id);
      const published = new Set((await poolFor(g.DB, null)).map((q) => q.id));
      ids = (JSON.parse(from.question_ids) as string[]).filter((q) => wrong.includes(q) && published.has(q));
      if (!ids.length) return fail("no_mistakes");
      mode = "mistakes";
      chapterId = null;
    } else if (data.questionIds.length) {
      const inScope = new Set((await poolFor(g.DB, grade)).map((q) => q.id));
      ids = [...new Set(data.questionIds)].filter((q) => inScope.has(q));
      if (!ids.length) return fail("no_questions");
      if (mode === "daily" || mode === "topic" || mode === "weakness") mode = "quick";
    } else {
      let skill: string | null = null;
      if (mode === "topic") {
        if (!data.topicId) return fail("topic_required");
        const t = await g.DB.prepare("SELECT chapter_id, skill FROM topics WHERE id = ? AND review_status IN ('checked', 'teacher_reviewed')").bind(data.topicId).first<{ chapter_id: string; skill: string | null }>();
        if (!t || !t.skill) return fail("no_questions");
        skill = t.skill;
        chapterId = t.chapter_id;
      }
      if (mode === "chapter" && !chapterId && !data.chapterIds.length) return fail("chapter_required");
      const chapterIds = chapterId ? [chapterId] : data.chapterIds;
      const pool = filterPool(await poolFor(g.DB, grade), { chapterIds, types: data.types, difficulty: data.difficulty });
      const count = mode === "daily" ? 5 : Math.min(data.count, mode === "exam" ? 50 : 30);
      if (data.strict && pool.length < count) return fail("not_enough", pool.length);
      ids = pickQuiz(mode, pool, await history(g.DB, g.me.id), count, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, { skill });
      if (!ids.length) return fail(mode === "mistakes" ? "no_mistakes" : mode === "weakness" ? "no_weakness" : "no_questions");
      if (chapterIds.length !== 1) chapterId = null;
    }
    const id = crypto.randomUUID();
    const limit = mode === "exam" ? examSeconds(ids.length, data.minutes) : null;
    try {
      await g.DB.prepare("INSERT INTO quiz_sets (id, user_id, mode, chapter_id, topic_id, question_ids, feedback, time_limit_sec, status, day, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)")
        .bind(id, g.me.id, mode, chapterId, mode === "topic" ? data.topicId : null, JSON.stringify(ids), feedbackFor(mode), limit, mode === "daily" ? day : null, now()).run();
    } catch {
      // Two Daily Five requests at once: the unique index keeps one; return it.
      const existing = await g.DB.prepare("SELECT id FROM quiz_sets WHERE user_id = ? AND mode = 'daily' AND day = ?").bind(g.me.id, day).first<{ id: string }>();
      if (existing) return { ok: true as const, id: existing.id, resumed: true };
      return fail("unavailable_now");
    }
    return { ok: true as const, id, resumed: false };
  });

/* ─────────── Read a set ─────────── */

async function loadSet(DB: D1, userId: string, id: string) {
  return DB.prepare("SELECT * FROM quiz_sets WHERE id = ? AND user_id = ?").bind(id, userId).first<{ id: string; mode: QuizMode; chapter_id: string | null; topic_id: string | null; question_ids: string; feedback: "immediate" | "deferred"; time_limit_sec: number | null; status: "active" | "submitted"; day: string | null; started_at: string; submitted_at: string | null; result: string | null }>();
}
async function loadQuestions(DB: D1, ids: string[]) {
  if (!ids.length) return new Map<string, QRow>();
  const rows = (await DB.prepare(`${SELECT_Q.replace("WHERE status = 'published'", "WHERE 1 = 1")} AND id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<QRow>()).results ?? [];
  return new Map(rows.map((r) => [r.id, r]));
}
const secondsLeft = (s: { time_limit_sec: number | null; started_at: string }) => (s.time_limit_sec ? Math.max(0, Math.round(s.time_limit_sec - (Date.now() - Date.parse(s.started_at)) / 1000)) : null);

export const getQuiz = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(false);
    if (g.error) return g.error;
    const s = await loadSet(g.DB, g.me.id, data.id);
    if (!s) return fail("not_found");
    const ids = JSON.parse(s.question_ids) as string[];
    const qs = await loadQuestions(g.DB, ids);
    const resp = new Map(((await g.DB.prepare("SELECT question_id, response, flagged, graded FROM quiz_responses WHERE set_id = ?").bind(s.id).all<{ question_id: string; response: string | null; flagged: number; graded: number }>()).results ?? []).map((r) => [r.question_id, r]));
    const att = new Map(((await g.DB.prepare("SELECT question_id, correct, misconception FROM attempts WHERE user_id = ? AND client_event_id LIKE ?").bind(g.me.id, `quiz:${s.id}:%`).all<{ question_id: string; correct: number; misconception: string | null }>()).results ?? []).map((r) => [r.question_id, r]));
    const showFeedback = (qid: string) => s.status === "submitted" || (s.feedback === "immediate" && !!resp.get(qid)?.graded);
    const marks = ids.map(() => "?").join(",");
    const [bm, chs] = ids.length ? await Promise.all([
      g.DB.prepare(`SELECT question_id FROM saved_items WHERE user_id = ? AND kind = 'question' AND question_id IN (${marks})`).bind(g.me.id, ...ids).all<{ question_id: string }>(),
      g.DB.prepare(`SELECT DISTINCT c.id, c.title, c.position, t.title AS book, t.subject_key FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.id IN (${marks})`).bind(...ids).all<{ id: string; title: string; position: number; book: string; subject_key: string }>(),
    ]) : [{ results: [] }, { results: [] }];
    const bookmarked = new Set((bm.results ?? []).map((r) => r.question_id));
    return {
      ok: true as const,
      set: { id: s.id, mode: s.mode, feedback: s.feedback, status: s.status, startedAt: s.started_at, submittedAt: s.submitted_at, secondsLeft: s.status === "active" ? secondsLeft(s) : null, timeLimit: s.time_limit_sec },
      questions: ids.filter((id) => qs.has(id)).map((id) => {
        const q = qs.get(id)!;
        const r = resp.get(id);
        const a = att.get(id);
        return { ...toClient(q), bookmarked: bookmarked.has(id), response: r?.response ?? null, flagged: !!r?.flagged, result: showFeedback(id) && a ? { correct: !!a.correct, misconception: a.misconception, ...feedbackOf(q) } : null };
      }),
      chapters: Object.fromEntries((chs.results ?? []).map((c) => [c.id, { title: c.title, position: c.position, book: c.book, subject: c.subject_key }])),
      result: s.result ? JSON.parse(s.result) : null,
    };
  });

/* ─────────── Answer, flag ─────────── */

export const answerQuiz = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), questionId: z.string().min(1).max(80), response: z.string().max(200).nullable(), flagged: z.boolean().default(false), check: z.boolean().default(false) }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`quiz-answer:${g.me.id}`, 600, 3600))) return fail("rate_limited");
    const s = await loadSet(g.DB, g.me.id, data.id);
    if (!s) return fail("not_found");
    if (s.status !== "active") return fail("already_submitted");
    if (!(JSON.parse(s.question_ids) as string[]).includes(data.questionId)) return fail("not_in_set");
    const left = secondsLeft(s);
    if (left !== null && left <= 0 && (Date.now() - Date.parse(s.started_at)) / 1000 > (s.time_limit_sec ?? 0) + GRACE_SEC) return fail("time_up");
    const prior = await g.DB.prepare("SELECT graded FROM quiz_responses WHERE set_id = ? AND question_id = ?").bind(s.id, data.questionId).first<{ graded: number }>();
    // In immediate mode a checked answer is final; flags can still change.
    const locked = !!prior?.graded;
    const response = data.response?.normalize("NFC").trim() || null;
    await g.DB.prepare(`INSERT INTO quiz_responses (set_id, question_id, response, flagged, graded, updated_at) VALUES (?, ?, ?, ?, 0, ?)
      ON CONFLICT (set_id, question_id) DO UPDATE SET response = CASE WHEN quiz_responses.graded = 1 THEN quiz_responses.response ELSE excluded.response END, flagged = excluded.flagged, updated_at = excluded.updated_at`)
      .bind(s.id, data.questionId, response, data.flagged ? 1 : 0, now()).run();
    if (s.feedback === "immediate" && data.check && response && !locked) {
      const r = await recordAttempt(g.DB, g.me.id, { questionId: data.questionId, response, confidence: null, mode: "practice", clientEventId: `quiz:${s.id}:${data.questionId}`, sessionId: null });
      if (!r.ok) return r;
      await afterAnswer(g.DB, g.me.id, data.questionId, `quiz:${s.id}:${data.questionId}`, r);
      await g.DB.prepare("UPDATE quiz_responses SET graded = 1 WHERE set_id = ? AND question_id = ?").bind(s.id, data.questionId).run();
      return { ok: true as const, saved: true, result: { correct: r.correct, misconception: r.misconception, correctAnswer: r.correctAnswer, explanation: r.explanation ?? null }, xp: r.xp.gained };
    }
    return { ok: true as const, saved: true, result: null, xp: 0 };
  });

/* ─────────── Submit ─────────── */

export const submitQuiz = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    const s = await loadSet(g.DB, g.me.id, data.id);
    if (!s) return fail("not_found");
    if (s.status === "submitted" && s.result) return { ok: true as const, result: JSON.parse(s.result), already: true };
    const ids = JSON.parse(s.question_ids) as string[];
    const qs = await loadQuestions(g.DB, ids);
    const resp = new Map(((await g.DB.prepare("SELECT question_id, response, flagged, graded FROM quiz_responses WHERE set_id = ?").bind(s.id).all<{ question_id: string; response: string | null; flagged: number; graded: number }>()).results ?? []).map((r) => [r.question_id, r]));
    let xp = 0;
    // Grade every saved, not-yet-graded answer. The per-set event id makes this safe to repeat.
    for (const qid of ids) {
      const r = resp.get(qid);
      if (!r?.response || r.graded) continue;
      const a = await recordAttempt(g.DB, g.me.id, { questionId: qid, response: r.response, confidence: null, mode: "practice", clientEventId: `quiz:${s.id}:${qid}`, sessionId: null });
      if (a.ok) xp += a.xp.gained;
      await afterAnswer(g.DB, g.me.id, qid, `quiz:${s.id}:${qid}`, a);
    }
    await g.DB.prepare("UPDATE quiz_responses SET graded = 1 WHERE set_id = ? AND response IS NOT NULL").bind(s.id).run();
    const att = new Map(((await g.DB.prepare("SELECT question_id, correct, misconception FROM attempts WHERE user_id = ? AND client_event_id LIKE ?").bind(g.me.id, `quiz:${s.id}:%`).all<{ question_id: string; correct: number; misconception: string | null }>()).results ?? []).map((r) => [r.question_id, r]));
    const analysis = analyseQuiz(ids.filter((id) => qs.has(id)).map((id) => {
      const q = qs.get(id)!;
      const a = att.get(id);
      return { questionId: id, skill: q.skill, difficulty: q.difficulty, correct: a ? !!a.correct : null, misconception: a?.misconception ?? null, flagged: !!resp.get(id)?.flagged };
    }));
    const ts = now();
    // Time is measured by the server from start to submission, so it is reported; per-question time is not measured.
    // Timed exams also get a pacing analysis, approximated from when each answer was saved.
    const saves = ((await g.DB.prepare("SELECT question_id, response, updated_at FROM quiz_responses WHERE set_id = ?").bind(s.id).all<{ question_id: string; response: string | null; updated_at: string }>()).results ?? [])
      .map((r) => ({ questionId: r.question_id, savedAt: r.updated_at, answered: !!r.response }));
    const pace = s.time_limit_sec ? pacing({ startedAt: s.started_at, submittedAt: ts, limitSeconds: Number(s.time_limit_sec), order: ids, saves }) : null;
    // XP for this set: everything these questions earned since the set started, whether checked one by one
    // (instant feedback) or at submission. XP for a question is only ever earned once, so nothing is double-counted.
    const marks = ids.map(() => "?").join(",");
    const earned = ids.length
      ? await g.DB.prepare(`SELECT COALESCE(SUM(xp), 0) AS xp FROM xp_events WHERE user_id = ? AND created_at >= ? AND substr(ref, 1, 36) IN (${marks})`).bind(g.me.id, s.started_at, ...ids).first<{ xp: number }>()
      : null;
    const setXp = Math.max(xp, Number(earned?.xp ?? 0));
    const result = { ...analysis, seconds: Math.round((Date.parse(ts) - Date.parse(s.started_at)) / 1000), xp: setXp, mode: s.mode, pacing: pace };
    await g.DB.prepare("UPDATE quiz_sets SET status = 'submitted', submitted_at = ?, result = ? WHERE id = ? AND user_id = ? AND status = 'active'").bind(ts, JSON.stringify(result), s.id, g.me.id).run();
    const stored = await loadSet(g.DB, g.me.id, s.id);
    return { ok: true as const, result: stored?.result ? JSON.parse(stored.result) : result, already: false };
  });

/* ─────────── Bookmarks (saved questions) ─────────── */

/** Saves or unsaves a question for the student's Mistake Book. Saved questions reuse saved_items (kind 'question'). */
export const toggleBookmark = createServerFn({ method: "POST" })
  .inputValidator(z.object({ questionId: z.string().min(1).max(80), on: z.boolean() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`bookmark:${g.me.id}`, 300, 3600))) return fail("rate_limited");
    if (!data.on) {
      await g.DB.prepare("DELETE FROM saved_items WHERE user_id = ? AND kind = 'question' AND question_id = ?").bind(g.me.id, data.questionId).run();
      return { ok: true as const, bookmarked: false };
    }
    const q = await g.DB.prepare("SELECT q.id, q.prompt, t.subject_key, t.id AS textbook_id FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.id = ? AND q.status = 'published'").bind(data.questionId).first<{ id: string; prompt: string; subject_key: string; textbook_id: string }>();
    if (!q) return fail("not_found");
    const dup = await g.DB.prepare("SELECT id FROM saved_items WHERE user_id = ? AND kind = 'question' AND question_id = ?").bind(g.me.id, q.id).first<{ id: string }>();
    if (!dup) {
      const n = await g.DB.prepare("SELECT COUNT(*) AS n FROM saved_items WHERE user_id = ?").bind(g.me.id).first<{ n: number }>();
      if ((n?.n ?? 0) >= 2000) return fail("too_many");
      await g.DB.prepare("INSERT INTO saved_items (id, user_id, kind, question_id, excerpt, source, subject_key, textbook_id, created_at) VALUES (?, ?, 'question', ?, ?, 'IntelliQuiz', ?, ?, ?)")
        .bind(crypto.randomUUID(), g.me.id, q.id, q.prompt.slice(0, 400), q.subject_key, q.textbook_id, now()).run();
    }
    return { ok: true as const, bookmarked: true };
  });

/* ─────────── Question Bank ─────────── */

const BankInput = z.object({
  chapterIds: z.array(z.string().uuid()).max(60).default([]),
  subject: z.string().max(40).nullable().default(null),
  types: z.array(z.enum(QUESTION_TYPES)).max(3).default([]),
  difficulty: z.number().int().min(1).max(3).nullable().default(null),
  origin: z.enum(["textbook_exercise", "intellihorizon_reviewed", "ai_generated", "open_dataset"]).nullable().default(null),
  status: z.enum(["any", "new", "wrong", "right", "saved"]).default("any"),
  text: z.string().max(80).default(""),
  offset: z.number().int().min(0).max(100000).default(0),
});

/** Published questions in the student's class, filterable, without answers. Each carries its origin and the student's own record. */
export const questionBank = createServerFn({ method: "POST" })
  .inputValidator(BankInput)
  .handler(async ({ data }) => {
    const g = await guard(false);
    if (g.error) return g.error;
    const grade = await studentGrade(g.DB, g.me.id);
    const rows = (await g.DB.prepare(`SELECT q.id, q.chapter_id, q.type, q.answer_kind, q.prompt, q.options, q.hint, q.unit, q.language, q.source, q.provenance, q.skill, q.difficulty, q.answer, q.explanation, q.source_page, q.misconceptions
        FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.status = 'published'
        ${grade !== null ? "AND t.grade = ?" : ""} ${data.subject ? "AND t.subject_key = ?" : ""} ORDER BY t.subject_key, c.position, q.id`)
      .bind(...(grade !== null ? [grade] : []), ...(data.subject ? [data.subject] : [])).all<QRow>()).results ?? [];
    const h = await history(g.DB, g.me.id);
    const saved = new Set(((await g.DB.prepare("SELECT question_id FROM saved_items WHERE user_id = ? AND kind = 'question'").bind(g.me.id).all<{ question_id: string }>()).results ?? []).map((r) => r.question_id));
    const needle = data.text.normalize("NFC").trim().toLowerCase();
    const matched = filterPool(rows, { chapterIds: data.chapterIds, types: data.types, difficulty: data.difficulty }).filter((q) => {
      if (data.origin && origin(q) !== data.origin) return false;
      if (needle && !q.prompt.toLowerCase().includes(needle)) return false;
      const x = h.get(q.id);
      if (data.status === "new") return !x;
      if (data.status === "wrong") return !!x && !x.lastCorrect;
      if (data.status === "right") return !!x && x.lastCorrect;
      if (data.status === "saved") return saved.has(q.id);
      return true;
    });
    const page = matched.slice(data.offset, data.offset + 30);
    const chapters = (await g.DB.prepare(`SELECT c.id, c.title, c.position, t.title AS book, t.subject_key, COUNT(q.id) AS n FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.status = 'published' ${grade !== null ? "AND t.grade = ?" : ""} GROUP BY c.id, c.title, c.position, t.title, t.subject_key ORDER BY t.subject_key, c.position`).bind(...(grade !== null ? [grade] : [])).all<{ id: string; title: string; position: number; book: string; subject_key: string; n: number }>()).results ?? [];
    return {
      ok: true as const,
      grade,
      total: rows.length,
      matched: matched.length,
      offset: data.offset,
      chapters,
      counts: { textbook_exercise: rows.filter((q) => origin(q) === "textbook_exercise").length, intellihorizon_reviewed: rows.filter((q) => origin(q) === "intellihorizon_reviewed").length, ai_generated: rows.filter((q) => origin(q) === "ai_generated").length, open_dataset: rows.filter((q) => origin(q) === "open_dataset").length },
      items: page.map((q) => {
        const x = h.get(q.id);
        return { ...toClient(q), bookmarked: saved.has(q.id), mine: x ? { right: x.correct, wrong: x.wrong, lastCorrect: x.lastCorrect } : null };
      }),
    };
  });

/** The answer and explanation of one published question, for studying from the bank. Nothing is recorded as an attempt. */
export const revealAnswer = createServerFn({ method: "POST" })
  .inputValidator(z.object({ questionId: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const g = await guard(false);
    if (g.error) return g.error;
    if (!(await rateLimit(`reveal:${g.me.id}`, 300, 3600))) return fail("rate_limited");
    const q = await g.DB.prepare(`${SELECT_Q} AND id = ?`).bind(data.questionId).first<QRow>();
    if (!q) return fail("not_found");
    // Not while the same question sits in one of the student's own unfinished, unexpired mock exams.
    const exams = (await g.DB.prepare("SELECT question_ids, started_at, time_limit_sec FROM quiz_sets WHERE user_id = ? AND status = 'active' AND feedback = 'deferred'").bind(g.me.id).all<{ question_ids: string; started_at: string; time_limit_sec: number | null }>()).results ?? [];
    const live = exams.some((x) => (JSON.parse(x.question_ids) as string[]).includes(q.id) && (!x.time_limit_sec || Date.parse(x.started_at) + (x.time_limit_sec + 30) * 1000 > Date.now()));
    if (live) return fail("in_exam");
    return { ok: true as const, ...feedbackOf(q) };
  });

/* ─────────── Mistake Book ─────────── */

/**
 * Every question the student has answered wrong at least once, plus the questions they saved, with the full answer
 * history (oldest first, never overwritten by a retry) and a status that needs two right answers in a row to be "steady".
 */
export const mistakeBook = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const att = (await g.DB.prepare("SELECT question_id, correct, created_at, response FROM attempts WHERE user_id = ? ORDER BY id").bind(g.me.id).all<{ question_id: string; correct: number; created_at: string; response: string | null }>()).results ?? [];
  const saved = new Map(((await g.DB.prepare("SELECT question_id, created_at FROM saved_items WHERE user_id = ? AND kind = 'question'").bind(g.me.id).all<{ question_id: string; created_at: string }>()).results ?? []).map((r) => [r.question_id, r.created_at]));
  const byQ = new Map<string, { correct: boolean; at: string }[]>();
  for (const a of att) byQ.set(a.question_id, [...(byQ.get(a.question_id) ?? []), { correct: !!a.correct, at: a.created_at }]);
  const ids = [...new Set([...[...byQ].filter(([, r]) => r.some((x) => !x.correct)).map(([id]) => id), ...saved.keys()])];
  if (!ids.length) return { ok: true as const, items: [], attempts: att.length };
  const qs = await loadQuestions(g.DB, ids);
  const chs = new Map(((await g.DB.prepare(`SELECT DISTINCT c.id, c.title, c.position, t.title AS book, t.subject_key FROM questions q JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE q.id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: string; title: string; position: number; book: string; subject_key: string }>()).results ?? []).map((c) => [c.id, c]));
  const items = ids.filter((id) => qs.has(id)).map((id) => {
    const q = qs.get(id)!;
    const hist = byQ.get(id) ?? [];
    const ch = chs.get(q.chapter_id);
    return {
      ...toClient(q),
      chapter: ch ? { title: ch.title, position: ch.position, book: ch.book, subject: ch.subject_key } : null,
      bookmarked: saved.has(id), savedAt: saved.get(id) ?? null,
      history: hist,
      status: mistakeStatus(hist.map((x) => x.correct)),
      lastAt: hist.at(-1)?.at ?? saved.get(id) ?? null,
    };
  }).sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  return { ok: true as const, items, attempts: att.length };
});

/* ─────────── Candy Rush: a 60-second speed round (see lib/learning/rush.ts) ─────────── */

/** Every Candy Rush round of the student (quick sets with the rush time limit), each scored from its attempts. */
async function rushPlays(DB: D1, userId: string): Promise<RushPlay[]> {
  const sets = (await DB.prepare("SELECT id, started_at FROM quiz_sets WHERE user_id = ? AND mode = 'quick' AND time_limit_sec = ? ORDER BY started_at DESC LIMIT 200")
    .bind(userId, RUSH_SECONDS)
    .all<{ id: string; started_at: string }>()).results ?? [];
  if (!sets.length) return [];
  const oldest = sets[sets.length - 1].started_at;
  const att = (await DB.prepare("SELECT client_event_id, correct, created_at FROM attempts WHERE user_id = ? AND client_event_id LIKE 'quiz:%' AND created_at >= ?")
    .bind(userId, oldest)
    .all<{ client_event_id: string; correct: number; created_at: string }>()).results ?? [];
  const bySet = new Map<string, RushAttempt[]>();
  for (const a of att) {
    const sid = a.client_event_id.split(":")[1];
    bySet.set(sid, [...(bySet.get(sid) ?? []), a]);
  }
  return sets.map((s) => ({ id: s.id, startedAt: s.started_at, ...rushScore(s.started_at, bySet.get(s.id) ?? []) }));
}

export const rushStats = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const plays = await rushPlays(g.DB, g.me.id);
  const grade = await studentGrade(g.DB, g.me.id);
  const available = filterPool(await poolFor(g.DB, grade), { types: ["mcq"] }).length;
  const duels = await duelsOf(g.DB, g.me.id, plays);
  return { ok: true as const, ...rushSummary(plays), available, seconds: RUSH_SECONDS, duels, duelRecord: duelRecord(duels) };
});

/** Start a round: up to RUSH_COUNT multiple-choice questions from the student's class, picked like a quick quiz. */
export const startRush = createServerFn({ method: "POST" }).handler(async () => {
  const g = await guard(true);
  if (g.error) return g.error;
  if (!(await rateLimit(`quiz:${g.me.id}`, 60, 3600))) return fail("rate_limited");
  const grade = await studentGrade(g.DB, g.me.id);
  const pool = filterPool(await poolFor(g.DB, grade), { types: ["mcq"] });
  const ids = pickQuiz("quick", pool, await history(g.DB, g.me.id), RUSH_COUNT, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
  if (!ids.length) return fail("no_questions");
  const id = crypto.randomUUID();
  await g.DB.prepare("INSERT INTO quiz_sets (id, user_id, mode, chapter_id, topic_id, question_ids, feedback, time_limit_sec, status, day, started_at) VALUES (?, ?, 'quick', NULL, NULL, ?, 'immediate', ?, 'active', NULL, ?)")
    .bind(id, g.me.id, JSON.stringify(ids), RUSH_SECONDS, now()).run();
  return { ok: true as const, id };
});

/** End a round: close the set and return the score the server counted, the XP it earned and the best before it. */
export const finishRush = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    const s = await loadSet(g.DB, g.me.id, data.id);
    if (!s || s.mode !== "quick" || Number(s.time_limit_sec) !== RUSH_SECONDS) return fail("not_found");
    const plays = await rushPlays(g.DB, g.me.id);
    const mine = plays.find((p) => p.id === s.id) ?? { id: s.id, startedAt: s.started_at, score: 0, answered: 0 };
    const before = rushSummary(plays, s.id).best;
    const ids = JSON.parse(s.question_ids) as string[];
    const earned = await g.DB.prepare(`SELECT COALESCE(SUM(xp), 0) AS xp FROM xp_events WHERE user_id = ? AND created_at >= ? AND substr(ref, 1, 36) IN (${ids.map(() => "?").join(",")})`)
      .bind(g.me.id, s.started_at, ...ids).first<{ xp: number }>();
    const att = (await g.DB.prepare("SELECT question_id, correct, misconception FROM attempts WHERE user_id = ? AND client_event_id LIKE ?").bind(g.me.id, `quiz:${s.id}:%`).all<{ question_id: string; correct: number; misconception: string | null }>()).results ?? [];
    const qs = await loadQuestions(g.DB, att.map((a) => a.question_id));
    // Stored like any quiz result (history and the results page read it), over the questions actually answered.
    const analysis = analyseQuiz(att.filter((a) => qs.has(a.question_id)).map((a) => {
      const q = qs.get(a.question_id)!;
      return { questionId: a.question_id, skill: q.skill, difficulty: q.difficulty, correct: !!a.correct, misconception: a.misconception, flagged: false };
    }));
    const result = { ...analysis, seconds: RUSH_SECONDS, xp: Number(earned?.xp ?? 0), mode: "quick", pacing: null, rush: true, score: mine.score, answered: mine.answered };
    await g.DB.prepare("UPDATE quiz_sets SET status = 'submitted', submitted_at = ?, result = ? WHERE id = ? AND user_id = ? AND status = 'active'")
      .bind(now(), JSON.stringify(result), s.id, g.me.id).run();
    // What was missed, with the right answers, for the review list.
    const wrongIds = att.filter((a) => !a.correct).map((a) => a.question_id);
    const missed = wrongIds.filter((q) => qs.has(q)).map((q) => ({ id: q, prompt: qs.get(q)!.prompt, ...feedbackOf(qs.get(q)!) }));
    const origin = duelOrigin(s.day);
    const round = origin ? await duelRound(g.DB, origin) : null;
    const duel = round ? { owner: round.owner, theirs: round.score, outcome: duelOutcome(mine.score, round.score) } : null;
    return { ok: true as const, id: s.id, score: mine.score, answered: mine.answered, xp: result.xp, best: Math.max(before, mine.score), previousBest: before, newBest: mine.score > before && mine.score > 0, plays: plays.length, missed, duel };
  });

/* ─────────── Candy Duels: a friend plays the same questions as your round (see lib/learning/rush.ts) ─────────── */

type Player = { name: string; username: string | null };
const player = (r: { full_name: string | null; username: string | null }): Player => ({ name: r.full_name?.trim() || r.username || "Student", username: r.username });

/** The score the server counted for one round of any student. */
async function roundScore(DB: D1, s: { id: string; user_id: string; started_at: string }) {
  const att = (await DB.prepare("SELECT correct, created_at FROM attempts WHERE user_id = ? AND client_event_id LIKE ?").bind(s.user_id, `quiz:${s.id}:%`).all<{ correct: number; created_at: string }>()).results ?? [];
  return rushScore(s.started_at, att).score;
}

/** A finished Candy Rush round that can be duelled: who played it, their class, its questions and its score. */
async function duelRound(DB: D1, id: string) {
  const r = await DB.prepare(
    `SELECT q.id, q.user_id, q.started_at, q.question_ids, p.full_name, p.username, p.grade FROM quiz_sets q LEFT JOIN profiles p ON p.user_id = q.user_id
     WHERE q.id = ? AND q.mode = 'quick' AND q.time_limit_sec = ? AND q.status = 'submitted'`,
  ).bind(id, RUSH_SECONDS).first<{ id: string; user_id: string; started_at: string; question_ids: string; full_name: string | null; username: string | null; grade: number | null }>();
  if (!r) return null;
  return { id: r.id, userId: r.user_id, owner: player(r), grade: r.grade ? bookGrade(Number(r.grade)) : null, questionIds: JSON.parse(r.question_ids) as string[], score: await roundScore(DB, r) };
}

/** The student's recent duels both ways: rounds they played against someone, and friends who took on their rounds. */
async function duelsOf(DB: D1, userId: string, plays: RushPlay[]) {
  const score = new Map(plays.map((p) => [p.id, p.score]));
  const played = (await DB.prepare("SELECT id, day, started_at FROM quiz_sets WHERE user_id = ? AND mode = 'quick' AND time_limit_sec = ? AND status = 'submitted' AND day LIKE 'duel:%' ORDER BY started_at DESC LIMIT 10")
    .bind(userId, RUSH_SECONDS).all<{ id: string; day: string; started_at: string }>()).results ?? [];
  const mineIds = plays.slice(0, 60).map((p) => duelMark(p.id));
  const received = mineIds.length
    ? (await DB.prepare(`SELECT q.id, q.user_id, q.day, q.started_at, p.full_name, p.username FROM quiz_sets q LEFT JOIN profiles p ON p.user_id = q.user_id WHERE q.status = 'submitted' AND q.mode = 'quick' AND q.day IN (${mineIds.map(() => "?").join(",")}) ORDER BY q.started_at DESC LIMIT 10`)
      .bind(...mineIds).all<{ id: string; user_id: string; day: string; started_at: string; full_name: string | null; username: string | null }>()).results ?? []
    : [];
  const out: { id: string; kind: "played" | "received"; other: Player; mine: number; theirs: number; outcome: DuelOutcome; at: string }[] = [];
  for (const d of played) {
    const round = await duelRound(DB, duelOrigin(d.day)!);
    if (!round) continue;
    const mine = score.get(d.id) ?? 0;
    out.push({ id: d.id, kind: "played", other: round.owner, mine, theirs: round.score, outcome: duelOutcome(mine, round.score), at: d.started_at });
  }
  for (const d of received) {
    const theirs = await roundScore(DB, d);
    const mine = score.get(duelOrigin(d.day)!) ?? 0;
    out.push({ id: d.id, kind: "received", other: player(d), mine, theirs, outcome: duelOutcome(mine, theirs), at: d.started_at });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
}

/** What a duel link shows: whose round, their score, and whether this student can (or already did) take it on. */
export const rushDuel = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(false);
    if (g.error) return g.error;
    const round = await duelRound(g.DB, data.id);
    if (!round) return fail("not_found");
    const own = round.userId === g.me.id;
    const grade = await studentGrade(g.DB, g.me.id);
    const mineRow = own ? null : await g.DB.prepare("SELECT id, user_id, started_at, status FROM quiz_sets WHERE user_id = ? AND day = ? ORDER BY started_at DESC LIMIT 1")
      .bind(g.me.id, duelMark(round.id)).first<{ id: string; user_id: string; started_at: string; status: string }>();
    const mine = mineRow ? await roundScore(g.DB, mineRow) : null;
    return {
      ok: true as const,
      id: round.id,
      owner: round.owner,
      score: round.score,
      own,
      sameClass: round.grade == null || round.grade === grade,
      played: mine == null ? null : { score: mine, outcome: duelOutcome(mine, round.score) },
    };
  });

/** Take on a friend's round: the same questions (those still in the bank), once, under the usual 60 seconds. */
export const startDuel = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`quiz:${g.me.id}`, 60, 3600))) return fail("rate_limited");
    const round = await duelRound(g.DB, data.id);
    if (!round) return fail("not_found");
    if (round.userId === g.me.id) return fail("own_round");
    const grade = await studentGrade(g.DB, g.me.id);
    if (round.grade != null && round.grade !== grade) return fail("other_class");
    const taken = await g.DB.prepare("SELECT id FROM quiz_sets WHERE user_id = ? AND day = ? LIMIT 1").bind(g.me.id, duelMark(round.id)).first<{ id: string }>();
    if (taken) return fail("already_played");
    const bank = new Set(filterPool(await poolFor(g.DB, grade), { types: ["mcq"] }).map((q) => q.id));
    const ids = round.questionIds.filter((q) => bank.has(q));
    if (ids.length < Math.min(DUEL_MIN_QUESTIONS, round.questionIds.length)) return fail("no_questions");
    const id = crypto.randomUUID();
    await g.DB.prepare("INSERT INTO quiz_sets (id, user_id, mode, chapter_id, topic_id, question_ids, feedback, time_limit_sec, status, day, started_at) VALUES (?, ?, 'quick', NULL, NULL, ?, 'immediate', ?, 'active', ?, ?)")
      .bind(id, g.me.id, JSON.stringify(ids), RUSH_SECONDS, duelMark(round.id), now()).run();
    return { ok: true as const, id };
  });

/* ─────────── Boss Battles: a chapter's candy monster (see lib/learning/boss.ts) ─────────── */

const BOSS_MARK = "boss";

/** The student's finished battles: submitted chapter sets whose stored result is a boss result. */
async function bossBattles(DB: D1, userId: string): Promise<BossBattle[]> {
  const rows = (await DB.prepare("SELECT chapter_id, result, submitted_at FROM quiz_sets WHERE user_id = ? AND mode = 'chapter' AND day = ? AND status = 'submitted' AND result LIKE '%\"boss\":true%' ORDER BY submitted_at DESC LIMIT 500")
    .bind(userId, BOSS_MARK)
    .all<{ chapter_id: string | null; result: string; submitted_at: string }>()).results ?? [];
  return rows.flatMap((r) => {
    try {
      const x = JSON.parse(r.result) as { won?: boolean; stars?: number };
      return r.chapter_id ? [{ chapterId: r.chapter_id, won: !!x.won, stars: Number(x.stars ?? 0), at: r.submitted_at }] : [];
    } catch {
      return [];
    }
  });
}

/** Every chapter of the student's class with enough questions for a boss, its boss, and the student's record. */
export const bossHome = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const grade = await studentGrade(g.DB, g.me.id);
  const count = new Map<string, number>();
  for (const q of await poolFor(g.DB, grade)) count.set(q.chapter_id, (count.get(q.chapter_id) ?? 0) + 1);
  const ids = [...count.keys()].filter((c) => bossSize(count.get(c)!) > 0);
  const chs = ids.length
    ? (await g.DB.prepare(`SELECT c.id, c.title, c.position, t.title AS book, t.subject_key FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE c.id IN (${ids.map(() => "?").join(",")}) ORDER BY t.subject_key, c.position`)
      .bind(...ids).all<{ id: string; title: string; position: number; book: string; subject_key: string }>()).results ?? []
    : [];
  const rec = bossRecords(await bossBattles(g.DB, g.me.id));
  const bosses = chs.map((c) => {
    const r = rec.get(c.id);
    return { chapterId: c.id, chapter: c.title, position: c.position, book: c.book, subject: c.subject_key, hp: bossHp(bossSize(count.get(c.id)!)), boss: bossFor(c.id), wins: r?.wins ?? 0, tries: r?.tries ?? 0, stars: r?.stars ?? 0, firstWin: r?.firstWin ?? null };
  });
  return { ok: true as const, bosses, defeated: bosses.filter((b) => b.wins > 0).length, hearts: BOSS_HEARTS };
});

/** Start a battle: hp + 2 questions from the chapter, picked like a chapter quiz, with feedback after each answer. */
export const startBoss = createServerFn({ method: "POST" })
  .inputValidator(z.object({ chapterId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`quiz:${g.me.id}`, 60, 3600))) return fail("rate_limited");
    const grade = await studentGrade(g.DB, g.me.id);
    const pool = filterPool(await poolFor(g.DB, grade), { chapterIds: [data.chapterId] });
    const size = bossSize(pool.length);
    if (!size) return fail("not_enough", pool.length);
    const ids = pickQuiz("chapter", pool, await history(g.DB, g.me.id), size, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
    if (ids.length < size) return fail("not_enough", ids.length);
    const id = crypto.randomUUID();
    await g.DB.prepare("INSERT INTO quiz_sets (id, user_id, mode, chapter_id, topic_id, question_ids, feedback, time_limit_sec, status, day, started_at) VALUES (?, ?, 'chapter', ?, NULL, ?, 'immediate', NULL, 'active', ?, ?)")
      .bind(id, g.me.id, data.chapterId, JSON.stringify(ids), BOSS_MARK, now()).run();
    return { ok: true as const, id, hp: bossHp(ids.length), boss: bossFor(data.chapterId) };
  });

/** End a battle: replay it from the recorded attempts, close the set with a boss result, report the outcome. */
export const finishBoss = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    const s = await loadSet(g.DB, g.me.id, data.id);
    // Only sets made by startBoss (marked in the day column, which only Daily Five otherwise uses) are battles.
    if (!s || s.mode !== "chapter" || !s.chapter_id || s.day !== BOSS_MARK) return fail("not_found");
    const ids = JSON.parse(s.question_ids) as string[];
    const hp = bossHp(ids.length);
    if (hp < BOSS_MIN_HP || hp > BOSS_MAX_HP) return fail("not_found");
    if (s.status === "submitted" && s.result) {
      const r = JSON.parse(s.result) as { boss?: boolean };
      if (!r.boss) return fail("not_found");
    }
    const att = (await g.DB.prepare("SELECT question_id, correct, misconception FROM attempts WHERE user_id = ? AND client_event_id LIKE ? ORDER BY id").bind(g.me.id, `quiz:${s.id}:%`).all<{ question_id: string; correct: number; misconception: string | null }>()).results ?? [];
    const o = bossOutcome(att.map((a) => !!a.correct), hp);
    const stars = bossStars(o);
    const before = bossRecords(await bossBattles(g.DB, g.me.id)).get(s.chapter_id);
    const qs = await loadQuestions(g.DB, att.map((a) => a.question_id));
    const analysis = analyseQuiz(att.filter((a) => qs.has(a.question_id)).map((a) => {
      const q = qs.get(a.question_id)!;
      return { questionId: a.question_id, skill: q.skill, difficulty: q.difficulty, correct: !!a.correct, misconception: a.misconception, flagged: false };
    }));
    const earned = await g.DB.prepare(`SELECT COALESCE(SUM(xp), 0) AS xp FROM xp_events WHERE user_id = ? AND created_at >= ? AND substr(ref, 1, 36) IN (${ids.map(() => "?").join(",")})`)
      .bind(g.me.id, s.started_at, ...ids).first<{ xp: number }>();
    const ts = now();
    const result = { ...analysis, seconds: Math.round((Date.parse(ts) - Date.parse(s.started_at)) / 1000), xp: Number(earned?.xp ?? 0), mode: "chapter", pacing: null, boss: true, won: o.won, stars, hits: o.hits, hp, hearts: o.hearts };
    await g.DB.prepare("UPDATE quiz_sets SET status = 'submitted', submitted_at = ?, result = ? WHERE id = ? AND user_id = ? AND status = 'active'").bind(ts, JSON.stringify(result), s.id, g.me.id).run();
    const stored = JSON.parse((await loadSet(g.DB, g.me.id, s.id))?.result ?? JSON.stringify(result)) as typeof result;
    const missed = att.filter((a) => !a.correct && qs.has(a.question_id)).map((a) => ({ id: a.question_id, prompt: qs.get(a.question_id)!.prompt, ...feedbackOf(qs.get(a.question_id)!) }));
    return { ok: true as const, won: stored.won, stars: stored.stars, hits: stored.hits, hp, hearts: stored.hearts, xp: stored.xp, firstWin: stored.won && !before?.wins, bestStars: Math.max(before?.stars ?? 0, stored.stars), boss: bossFor(s.chapter_id), missed };
  });

/* ─────────── Weekly Quests (see lib/learning/quests.ts) ─────────── */

const dhakaDay = (iso: string) => new Date(Date.parse(iso) + 6 * 3600_000).toISOString().slice(0, 10);

/** This week's four quests with progress from real activity, the chest state and the last eight weeks' crowns. */
export const getQuests = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const today = localDay();
  const from = shiftDay(weekStart(today), -7 * 8);
  const since = `${shiftDay(from, -1)}T00:00:00.000Z`;
  const [att, xp, ses, plays, battles, grade] = await Promise.all([
    g.DB.prepare(`SELECT date(created_at, '${DAY_SHIFT}') AS day, COUNT(*) AS n, COALESCE(SUM(correct), 0) AS ok FROM attempts WHERE user_id = ? AND created_at >= ? GROUP BY date(created_at, '${DAY_SHIFT}')`).bind(g.me.id, since).all<{ day: string; n: number; ok: number }>(),
    g.DB.prepare(`SELECT date(created_at, '${DAY_SHIFT}') AS day, COALESCE(SUM(xp), 0) AS xp FROM xp_events WHERE user_id = ? AND created_at >= ? GROUP BY date(created_at, '${DAY_SHIFT}')`).bind(g.me.id, since).all<{ day: string; xp: number }>(),
    g.DB.prepare(`SELECT date(completed_at, '${DAY_SHIFT}') AS day, COUNT(*) AS n FROM learning_sessions WHERE user_id = ? AND status = 'completed' AND completed_at >= ? GROUP BY date(completed_at, '${DAY_SHIFT}')`).bind(g.me.id, since).all<{ day: string; n: number }>(),
    rushPlays(g.DB, g.me.id),
    bossBattles(g.DB, g.me.id),
    studentGrade(g.DB, g.me.id),
  ]);
  const by = new Map<string, DayCounts>();
  const row = (day: string) => by.get(day) ?? (by.set(day, { day }), by.get(day)!);
  for (const r of att.results ?? []) Object.assign(row(r.day), { answers: Number(r.n), correct: Number(r.ok) });
  for (const r of xp.results ?? []) row(r.day).xp = Number(r.xp);
  for (const r of ses.results ?? []) row(r.day).sessions = Number(r.n);
  for (const p of plays) {
    const d = row(dhakaDay(p.startedAt));
    d.rush = (d.rush ?? 0) + 1;
    d.rushBest = Math.max(d.rushBest ?? 0, p.score);
  }
  for (const b of battles) if (b.won) { const d = row(dhakaDay(b.at)); d.boss = (d.boss ?? 0) + 1; }
  // Which quests the student can do at all: Candy Rush needs multiple-choice questions, a boss needs a big enough chapter.
  const pool = await poolFor(g.DB, grade);
  const perChapter = new Map<string, number>();
  for (const q of pool) perChapter.set(q.chapter_id, (perChapter.get(q.chapter_id) ?? 0) + 1);
  const avail = { rush: pool.some((q) => q.type === "mcq"), boss: [...perChapter.values()].some((n) => bossSize(n) > 0) };
  return { ok: true as const, today, ...weeklyQuests([...by.values()], today, avail) };
});
