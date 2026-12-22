// Server functions for the student's learning universe: dashboard, Learning Sessions, explain-it-back, progress, mistakes,
// mastery, knowledge map and missions. Every function reads or writes only the signed-in student's own rows.
import { stickerBook, stickerFor } from "../learning/stickers";
import { weekSweets } from "../learning/week";
import { bestAccuracy } from "../learning/trophies";
import { EARN_EVERY } from "../learning/freeze";
import { completedChapterIds } from "../learning/completion.server";
import { realChapterSql } from "../curriculum/answer-key";
import { createServerFn } from "@tanstack/react-start";
import { BOX_DAYS } from "../curriculum/text";
import { evaluateExplanation } from "../ai/explain.server";
import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { ACTIVE_VERSION } from "../curriculum/config";
import { catalog, studentContext, type CatalogBook } from "../curriculum/student.server";
import { SUBJECTS, bookGrade, offeringFor, subjectsForGrade } from "../curriculum/registry";
import {
  DAY_SHIFT,
  awardXp,
  computeStats,
  grantAchievements,
  learningDays,
  streakState,
  localDay,
  recordAttempt,
  totalXp,
} from "../learning/engine.server";
import { LESSONS } from "../learning/lessons";
import { afterAnswer } from "../workflows/hooks.server";
import { buildPlan } from "../learning/plan.server";
import {
  PRACTICE_LEVEL,
  patternConfidence,
  practiceLevel,
  type PracticeLevel,
  ACHIEVEMENTS,
  explainCoverage,
  levelInfo,
  masteryStatus,
  missionsFor,
  pickSessionQuestions,
  radar,
  streakInfo,
  type MasteryStatus,
} from "../learning/rules";

type Fail = { ok: false; code: string };
const fail = (code: string): Fail => ({ ok: false, code });
const nowIso = () => new Date().toISOString();

async function guard(mutation: boolean) {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (mutation && !sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, error: null } as const;
}

/* ─────────── Shared reads ─────────── */

type ChapterInfo = {
  id: string;
  title: string;
  position: number;
  label: string | null;
  textbook_id: string;
  book_title: string;
  subject_key: string;
  language: string;
  start_page: number | null;
  end_page: number | null;
  page_offset: number | null;
  book_status: string;
};
async function chapterInfo(DB: D1Database, id: string): Promise<ChapterInfo | null> {
  return DB.prepare(
    `SELECT c.id, c.title, c.position, c.label, c.textbook_id, t.title AS book_title, t.subject_key, t.language, c.start_page, c.end_page, t.page_offset, t.status AS book_status
       FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE c.id = ? AND t.status != 'retired' AND t.subject_key IN (SELECT subject_id FROM subject_offerings)`,
  )
    .bind(id)
    .first<ChapterInfo>();
}

async function todaySummary(DB: D1Database, userId: string) {
  const day = localDay();
  const r = await DB.prepare(
    `SELECT (SELECT COUNT(*) FROM attempts WHERE user_id = ?1 AND date(created_at, '${DAY_SHIFT}') = ?2) AS answered,
            (SELECT COALESCE(SUM(correct), 0) FROM attempts WHERE user_id = ?1 AND date(created_at, '${DAY_SHIFT}') = ?2) AS correct,
            (SELECT COUNT(*) FROM xp_events WHERE user_id = ?1 AND kind = 'chapter_opened' AND date(created_at, '${DAY_SHIFT}') = ?2) AS newChapters,
            (SELECT COUNT(*) FROM attempts WHERE user_id = ?1 AND mode = 'review' AND date(created_at, '${DAY_SHIFT}') = ?2) AS reviewsDone,
            (SELECT COUNT(*) FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ?1 AND rs.due_at <= ?3 AND q.status = 'published') AS reviewsDue,
            (SELECT COUNT(*) FROM xp_events WHERE user_id = ?1 AND kind = 'explain' AND date(created_at, '${DAY_SHIFT}') = ?2) AS explained,
            (SELECT COUNT(*) FROM learning_sessions WHERE user_id = ?1 AND status = 'completed' AND date(completed_at, '${DAY_SHIFT}') = ?2) AS sessions,
            (SELECT COALESCE(SUM(xp), 0) FROM xp_events WHERE user_id = ?1 AND date(created_at, '${DAY_SHIFT}') = ?2) AS xpToday`,
  )
    .bind(userId, day, nowIso())
    .first<{
      answered: number;
      correct: number;
      newChapters: number;
      reviewsDone: number;
      reviewsDue: number;
      explained: number;
      sessions: number;
      xpToday: number;
    }>();
  return {
    day,
    answered: r?.answered ?? 0,
    correct: r?.correct ?? 0,
    newChapters: r?.newChapters ?? 0,
    reviewsDone: r?.reviewsDone ?? 0,
    reviewsDue: r?.reviewsDue ?? 0,
    explained: r?.explained ?? 0,
    sessions: r?.sessions ?? 0,
    xpToday: r?.xpToday ?? 0,
  };
}

async function dailyGoal(DB: D1Database, userId: string): Promise<number> {
  try {
    const r = await DB.prepare("SELECT daily_goal FROM profiles WHERE user_id = ?")
      .bind(userId)
      .first<{ daily_goal: number | null }>();
    return r?.daily_goal ?? 5;
  } catch {
    return 5;
  }
}

/** The chapter with the most checked questions in this student's books: an honest first step when there's no history. */
async function starterChapter(
  DB: D1Database,
  grade: number | null,
  medium: "bangla" | null,
) {
  if (grade === null || medium === null) return null;
  return DB.prepare(
    `SELECT c.id, c.title, t.subject_key, t.title AS book_title, COUNT(q.id) AS questions FROM chapters c JOIN textbooks t ON t.id = c.textbook_id JOIN questions q ON q.chapter_id = c.id AND q.status = 'published'
      WHERE t.version_id = ? AND t.grade = ? AND t.medium = ? AND t.status != 'retired' AND ${realChapterSql()} GROUP BY c.id, t.subject_key, t.title ORDER BY questions DESC, c.position LIMIT 1`,
  )
    .bind(ACTIVE_VERSION, bookGrade(grade), medium)
    .first<{
      id: string;
      title: string;
      subject_key: string;
      book_title: string;
      questions: number;
    }>();
}

/* ─────────── Dashboard ─────────── */

export const getDashboard = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  const ctx = await studentContext(DB, me.id);
  await buildPlan(DB, me.id, localDay());
  const [
    stats,
    st,
    today,
    goal,
    activeSession,
    lastChapter,
    books,
    perSubject,
    recentRaw,
    achieved,
    planRows,
  ] = await Promise.all([
    computeStats(DB, me.id),
    streakState(DB, me.id),
    todaySummary(DB, me.id),
    dailyGoal(DB, me.id),
    DB.prepare(
      `SELECT s.id, s.chapter_id, s.started_at, s.question_ids, c.title, t.subject_key, t.title AS book_title,
              (SELECT COUNT(DISTINCT a.question_id) FROM attempts a WHERE a.session_id = s.id) AS answered
         FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id JOIN textbooks t ON t.id = c.textbook_id
        WHERE s.user_id = ? AND s.status = 'active' ORDER BY s.started_at DESC LIMIT 1`,
    )
      .bind(me.id)
      .first<{
        id: string;
        chapter_id: string;
        started_at: string;
        question_ids: string;
        title: string;
        subject_key: string;
        book_title: string;
        answered: number;
      }>(),
    DB.prepare(
      `SELECT ca.chapter_id, ca.last_opened_at, c.title, c.position, t.title AS book_title, t.subject_key,
              (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.status = 'published') AS questions
         FROM chapter_activity ca JOIN chapters c ON c.id = ca.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE ca.user_id = ? AND ${realChapterSql()} ORDER BY ca.last_opened_at DESC LIMIT 1`,
    )
      .bind(me.id)
      .first<{
        chapter_id: string;
        last_opened_at: string;
        title: string;
        position: number;
        book_title: string;
        subject_key: string;
        questions: number;
      }>(),
    ctx.grade !== null && ctx.medium !== null
      ? catalog(DB, ctx.grade, ctx.medium)
      : Promise.resolve([] as CatalogBook[]),
    DB.prepare(
      `SELECT t.subject_key, COUNT(a.id) AS attempts, COALESCE(SUM(a.correct), 0) AS correct, MAX(a.created_at) AS last,
              (SELECT c2.title FROM chapter_activity ca JOIN chapters c2 ON c2.id = ca.chapter_id JOIN textbooks t2 ON t2.id = c2.textbook_id WHERE ca.user_id = ?1 AND t2.subject_key = t.subject_key ORDER BY ca.last_opened_at DESC LIMIT 1) AS last_chapter
         FROM attempts a JOIN chapters c ON c.id = a.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE a.user_id = ?1 GROUP BY t.subject_key`,
    )
      .bind(me.id)
      .all<{
        subject_key: string;
        attempts: number;
        correct: number;
        last: string;
        last_chapter: string | null;
      }>(),
    DB.prepare(
      `SELECT * FROM (
         SELECT 'chapter' AS kind, ca.chapter_id AS id, c.title AS title, t.subject_key AS subject, ca.last_opened_at AS at FROM chapter_activity ca JOIN chapters c ON c.id = ca.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE ca.user_id = ?1
         UNION ALL SELECT 'session', s.id, c.title, t.subject_key, COALESCE(s.completed_at, s.started_at) FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE s.user_id = ?1
         UNION ALL SELECT 'tutor', th.id, th.title, th.subject_key, th.updated_at FROM tutor_threads th WHERE th.user_id = ?1
         UNION ALL SELECT 'saved', si.id, COALESCE(si.note, substr(si.excerpt, 1, 80)), si.subject_key, si.created_at FROM saved_items si WHERE si.user_id = ?1
       ) ORDER BY at DESC LIMIT 6`,
    )
      .bind(me.id)
      .all<{
        kind: "chapter" | "session" | "tutor" | "saved";
        id: string;
        title: string | null;
        subject: string | null;
        at: string;
      }>(),
    DB.prepare(
      "SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ? AND achievement_id NOT LIKE 'freeze:%' ORDER BY earned_at DESC",
    )
      .bind(me.id)
      .all<{ achievement_id: string; earned_at: string }>(),
    planToday(DB, me.id, localDay()),
  ]);
  const xp = levelInfo(stats.xp);
  const streak = st.streak;
  const act = new Map((perSubject.results ?? []).map((r) => [r.subject_key, r]));
  const subjects = subjectsForGrade(ctx.grade).map((s) => {
    const bs = books.filter((b) => b.subject_key === s.id);
    const a = act.get(s.id);
    return {
      id: s.id,
      label: s.label,
      short: s.short,
      hue: s.hue,
      books: bs.length,
      ready: bs.filter((b) => b.status === "indexed").length,
      questions: bs.reduce((n, b) => n + b.questions, 0),
      attempts: a?.attempts ?? 0,
      correct: a?.correct ?? 0,
      last: a?.last ?? null,
      lastChapter: a?.last_chapter ?? null,
    };
  });

  // Continue Learning: an unfinished session, else the last chapter opened, else an honest first step.
  let resume: {
    kind: "session" | "chapter" | "start";
    id: string;
    title: string;
    subject: string;
    book: string;
    detail: { answered?: number; total?: number; questions?: number };
  } | null = null;
  if (activeSession)
    resume = {
      kind: "session",
      id: activeSession.id,
      title: activeSession.title,
      subject: activeSession.subject_key,
      book: activeSession.book_title,
      detail: {
        answered: activeSession.answered,
        total: (JSON.parse(activeSession.question_ids) as string[]).length,
      },
    };
  else if (lastChapter)
    resume = {
      kind: "chapter",
      id: lastChapter.chapter_id,
      title: lastChapter.title,
      subject: lastChapter.subject_key,
      book: lastChapter.book_title,
      detail: { questions: lastChapter.questions },
    };
  else {
    const s = await starterChapter(DB, ctx.grade, ctx.medium);
    if (s)
      resume = {
        kind: "start",
        id: s.id,
        title: s.title,
        subject: s.subject_key,
        book: s.book_title,
        detail: { questions: s.questions },
      };
  }

  // Insights: only statements the record supports, each with the reason it appears.
  const insights: {
    id: string;
    kind: "due" | "weak" | "pattern" | "improving" | "start";
    title: string | null;
    subject: string | null;
    chapterId: string | null;
    n: number;
    m: number;
    tag?: string;
  }[] = [];
  if (today.reviewsDue > 0)
    insights.push({
      id: "due",
      kind: "due",
      title: null,
      subject: null,
      chapterId: null,
      n: today.reviewsDue,
      m: 0,
    });
  const weak = await DB.prepare(
    `SELECT a.chapter_id, c.title, t.subject_key, COUNT(*) AS n, SUM(a.correct) AS ok FROM (SELECT * FROM attempts WHERE user_id = ? ORDER BY id DESC LIMIT 60) a
       JOIN chapters c ON c.id = a.chapter_id JOIN textbooks t ON t.id = c.textbook_id GROUP BY a.chapter_id, c.title, t.subject_key HAVING COUNT(*) >= 3 AND (1.0 * SUM(a.correct) / COUNT(*)) < 0.6 ORDER BY COUNT(*) DESC LIMIT 1`,
  )
    .bind(me.id)
    .first<{ chapter_id: string; title: string; subject_key: string; n: number; ok: number }>();
  if (weak)
    insights.push({
      id: "weak",
      kind: "weak",
      title: weak.title,
      subject: weak.subject_key,
      chapterId: weak.chapter_id,
      n: weak.ok,
      m: weak.n,
    });
  const tags = await DB.prepare(
    "SELECT misconception, COUNT(DISTINCT question_id) AS qs FROM attempts WHERE user_id = ? AND correct = 0 AND misconception IS NOT NULL GROUP BY misconception HAVING COUNT(DISTINCT question_id) >= 2 ORDER BY qs DESC LIMIT 1",
  )
    .bind(me.id)
    .first<{ misconception: string; qs: number }>();
  if (tags)
    insights.push({
      id: "pattern",
      kind: "pattern",
      title: null,
      subject: null,
      chapterId: null,
      n: tags.qs,
      m: 0,
      tag: tags.misconception,
    });
  if (stats.improved > 0)
    insights.push({
      id: "improving",
      kind: "improving",
      title: null,
      subject: null,
      chapterId: null,
      n: stats.improved,
      m: 0,
    });
  if (!stats.attempts && resume?.kind === "start")
    insights.push({
      id: "start",
      kind: "start",
      title: resume.title,
      subject: resume.subject,
      chapterId: resume.id,
      n: resume.detail.questions ?? 0,
      m: 0,
    });

  const chapterStatuses = await masteryByChapter(DB, me.id);
  const counts: Record<MasteryStatus, number> = {
    none: 0,
    practising: 0,
    developing: 0,
    demonstrated: 0,
  };
  for (const c of chapterStatuses) counts[c.status]++;

  const syllabus = await syllabusProgress(DB, me.id, books);
  const assessments = await recentAssessments(DB, me.id);
  const resumeChapter = resume?.kind === "session" ? (activeSession?.chapter_id ?? null) : resume?.kind === "chapter" ? resume.id : null;

  // "Get set up" checklist: each step is read from the student's own record, never assumed.
  const setupRow = await DB.prepare(
    `SELECT (SELECT CASE WHEN avatar_key IS NOT NULL OR avatar_preset IS NOT NULL THEN 1 ELSE 0 END FROM profiles WHERE user_id = ?1) AS avatar,
            (SELECT COUNT(*) FROM quiz_sets WHERE user_id = ?1 AND status = 'submitted') AS quizzes,
            (SELECT COUNT(*) FROM quiz_sets WHERE user_id = ?1 AND status = 'submitted' AND mode = 'exam') AS exams,
            (SELECT COUNT(*) FROM tutor_threads WHERE user_id = ?1) AS threads,
            (SELECT CASE WHEN COALESCE(TRIM(school), '') <> '' THEN 1 ELSE 0 END FROM profiles WHERE user_id = ?1) AS school`,
  )
    .bind(me.id)
    .first<{ avatar: number | null; quizzes: number; exams: number; threads: number; school: number | null }>();
  const setup = {
    avatar: !!setupRow?.avatar,
    practice: Number(setupRow?.quizzes ?? 0) > 0 || stats.attempts > 0,
    exam: Number(setupRow?.exams ?? 0) > 0,
    tutor: Number(setupRow?.threads ?? 0) > 0,
    school: !!setupRow?.school,
    xp100: xp.xp >= 100,
    streak3: streak.best >= 3,
  };
  return {
    ok: true as const,
    name: ctx.fullName.split(/\s+/)[0] || "",
    fullName: ctx.fullName.trim(),
    syllabus: { status: syllabus.status, done: syllabus.done, total: syllabus.total, bySubject: syllabus.bySubject },
    week: lastDays(st.days, today.day, 7, st.frozen),
    assessments,
    resumeMeta: resume
      ? {
          at: resume.kind === "session" ? (activeSession?.started_at ?? null) : resume.kind === "chapter" ? (lastChapter?.last_opened_at ?? null) : null,
          completed: resumeChapter ? syllabus.doneIds.has(resumeChapter) : false,
        }
      : null,
    ctx,
    offering: offeringFor(ctx.grade, ctx.medium),
    level: xp,
    streak,
    today,
    goal,
    missions: missionsFor(today, goal),
    resume,
    plan: planRows,
    subjects,
    insights: insights.slice(0, 3),
    setup,
    progress: {
      learningDays: stats.learningDays,
      attempts: stats.attempts,
      correctQuestions: stats.correctQuestions,
      sessions: stats.sessionsCompleted,
      chaptersOpened: stats.chaptersOpened,
      mastery: counts,
      due: today.reviewsDue,
    },
    recent: recentRaw.results ?? [],
    achievements: {
      earned: (achieved.results ?? []).length,
      total: ACHIEVEMENTS.length,
      latest: (achieved.results ?? [])[0] ?? null,
    },
  };
});

/* ─────────── Dashboard: syllabus completion, assessments, recent days ─────────── */

/**
 * Syllabus completion for the student's own class: chapters whose completion the Chapter-completion workflow verified
 * (opened, at least 5 graded answers, estimate at least 0.6) over every real chapter in the class's books. Answer-key
 * sections are not chapters and are never counted. Each chapter counts once however many times it was completed.
 * If the workflow tables don't exist yet (production before the AI-ecosystem migration) the status is "unavailable"
 * and no percentage is shown.
 */
export async function syllabusProgress(DB: D1Database, userId: string, books: CatalogBook[]) {
  const total = books.reduce((n, b) => n + Number(b.chapters ?? 0), 0);
  const bySubjectTotal = new Map<string, number>();
  for (const b of books) bySubjectTotal.set(b.subject_key, (bySubjectTotal.get(b.subject_key) ?? 0) + Number(b.chapters ?? 0));
  const doneIds = new Set<string>();
  if (!books.length || total === 0) return { status: "no_books" as const, done: 0, total, doneIds, bySubject: [] as { subject: string; done: number; total: number }[] };
  const ids = books.map((b) => b.id);
  let rows: { chapter_id: string; subject_key: string }[];
  try {
    rows =
      (
        await DB.prepare(
          `SELECT DISTINCT c.id AS chapter_id, t.subject_key FROM wf_outputs o JOIN chapters c ON c.id = o.ref JOIN textbooks t ON t.id = c.textbook_id
            WHERE o.user_id = ? AND o.kind = 'chapter_completion' AND c.textbook_id IN (${ids.map(() => "?").join(",")}) AND ${realChapterSql()}`,
        )
          .bind(userId, ...ids)
          .all<{ chapter_id: string; subject_key: string }>()
      ).results ?? [];
  } catch {
    return { status: "unavailable" as const, done: 0, total, doneIds, bySubject: [] as { subject: string; done: number; total: number }[] };
  }
  for (const r of rows) doneIds.add(r.chapter_id);
  const bySubjectDone = new Map<string, number>();
  for (const r of rows) bySubjectDone.set(r.subject_key, (bySubjectDone.get(r.subject_key) ?? 0) + 1);
  return {
    status: "ok" as const,
    done: doneIds.size,
    total,
    doneIds,
    bySubject: [...bySubjectTotal.entries()].map(([subject, t]) => ({ subject, done: bySubjectDone.get(subject) ?? 0, total: t })),
  };
}

/** The student's latest graded assessments (submitted quizzes and completed Learning Sessions), newest first. */
export async function recentAssessments(DB: D1Database, userId: string) {
  const rows =
    (
      await DB.prepare(
        `SELECT * FROM (
           SELECT 'quiz' AS kind, qs.id, qs.mode, qs.submitted_at AS at, c.title AS chapter,
                  (SELECT COUNT(*) FROM attempts a WHERE a.user_id = qs.user_id AND a.client_event_id LIKE 'quiz:' || qs.id || ':%') AS answered,
                  (SELECT COALESCE(SUM(a.correct), 0) FROM attempts a WHERE a.user_id = qs.user_id AND a.client_event_id LIKE 'quiz:' || qs.id || ':%') AS correct
             FROM quiz_sets qs LEFT JOIN chapters c ON c.id = qs.chapter_id WHERE qs.user_id = ?1 AND qs.status = 'submitted'
           UNION ALL
           SELECT 'session', s.id, 'session', s.completed_at, c.title,
                  (SELECT COUNT(*) FROM attempts a WHERE a.user_id = s.user_id AND a.session_id = s.id),
                  (SELECT COALESCE(SUM(a.correct), 0) FROM attempts a WHERE a.user_id = s.user_id AND a.session_id = s.id)
             FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id WHERE s.user_id = ?1 AND s.status = 'completed'
         ) x WHERE answered > 0 ORDER BY at DESC LIMIT 6`,
      )
        .bind(userId)
        .all<{ kind: "quiz" | "session"; id: string; mode: string; at: string; chapter: string | null; answered: number; correct: number }>()
    ).results ?? [];
  return rows.map((r) => ({ ...r, answered: Number(r.answered), correct: Number(r.correct) }));
}

/** The last n local days ending today, each marked active if the student studied that day (see learningDays). */
export function lastDays(days: string[], today: string, n: number, frozen: string[] = []) {
  const set = new Set(days);
  const ice = new Set(frozen);
  const t = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(t - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: d, active: set.has(d), frozen: !set.has(d) && ice.has(d) };
  });
}

/* ─────────── Today's plan: tasks complete themselves from recorded events ─────────── */

type PlanTask = {
  id: string;
  kind: string;
  chapter_id: string | null;
  title: string;
  reason: string | null;
  status: string;
  done_by: string | null;
};
async function planToday(DB: D1Database, userId: string, day: string): Promise<PlanTask[]> {
  const rows =
    (
      await DB.prepare(
        "SELECT id, kind, chapter_id, title, reason, status FROM plan_tasks WHERE user_id = ? AND due_date = ? ORDER BY created_at",
      )
        .bind(userId, day)
        .all<Omit<PlanTask, "done_by">>()
    ).results ?? [];
  const out: PlanTask[] = [];
  for (const t of rows) {
    let doneBy: string | null = null;
    if (t.status !== "done") {
      if (t.kind === "review_due") {
        const r = await DB.prepare(
          `SELECT (SELECT COUNT(*) FROM attempts WHERE user_id = ?1 AND mode = 'review' AND date(created_at, '${DAY_SHIFT}') = ?2) AS done, (SELECT COUNT(*) FROM review_state WHERE user_id = ?1 AND due_at <= ?3) AS left`,
        )
          .bind(userId, day, nowIso())
          .first<{ done: number; left: number }>();
        if (r && r.done > 0 && r.left === 0) doneBy = "reviews_cleared";
      } else if (t.kind === "practice_chapter" && t.chapter_id) {
        const r = await DB.prepare(
          `SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND chapter_id = ? AND date(created_at, '${DAY_SHIFT}') = ?`,
        )
          .bind(userId, t.chapter_id, day)
          .first<{ n: number }>();
        if ((r?.n ?? 0) >= 3) doneBy = "answered_3";
      } else if (t.kind === "study_chapter" && t.chapter_id) {
        const r = await DB.prepare(
          `SELECT (SELECT COUNT(*) FROM learning_sessions WHERE user_id = ?1 AND chapter_id = ?2 AND status = 'completed' AND date(completed_at, '${DAY_SHIFT}') = ?3) + (SELECT COUNT(*) FROM explanations WHERE user_id = ?1 AND chapter_id = ?2 AND date(created_at, '${DAY_SHIFT}') = ?3) AS n`,
        )
          .bind(userId, t.chapter_id, day)
          .first<{ n: number }>();
        if ((r?.n ?? 0) > 0) doneBy = "session_or_explain";
      } else if (t.kind === "ask_tutor") {
        const r = await DB.prepare(
          `SELECT COUNT(*) AS n FROM tutor_messages m JOIN tutor_threads th ON th.id = m.thread_id WHERE th.user_id = ? AND m.role = 'student' AND date(m.created_at, '${DAY_SHIFT}') = ?`,
        )
          .bind(userId, day)
          .first<{ n: number }>();
        if ((r?.n ?? 0) > 0) doneBy = "asked";
      }
      if (doneBy)
        await DB.prepare(
          "UPDATE plan_tasks SET status = 'done', completed_at = ? WHERE id = ? AND user_id = ?",
        )
          .bind(nowIso(), t.id, userId)
          .run();
    }
    out.push({ ...t, status: doneBy ? "done" : t.status, done_by: doneBy });
  }
  return out;
}

/* ─────────── Mastery by chapter ─────────── */

async function masteryByChapter(DB: D1Database, userId: string) {
  const r = await DB.prepare(
    `SELECT a.question_id, a.chapter_id, a.correct, a.created_at, a.mode, c.title, c.position, t.subject_key, t.title AS book_title,
            (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = a.chapter_id AND q.status = 'published') AS published
       FROM attempts a JOIN chapters c ON c.id = a.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE a.user_id = ? ORDER BY a.id`,
  )
    .bind(userId)
    .all<{
      question_id: string;
      chapter_id: string;
      correct: number;
      created_at: string;
      mode: string;
      title: string;
      position: number;
      subject_key: string;
      book_title: string;
      published: number;
    }>();
  const by = new Map<string, (typeof r.results)[number][]>();
  for (const a of r.results ?? []) by.set(a.chapter_id, [...(by.get(a.chapter_id) ?? []), a]);
  return [...by.entries()].map(([chapterId, list]) => {
    const m = masteryStatus(list);
    return {
      chapterId,
      title: list[0].title,
      position: list[0].position,
      subject: list[0].subject_key,
      book: list[0].book_title,
      published: list[0].published,
      attempts: list.length,
      last: list[list.length - 1].created_at,
      ...m,
    };
  });
}

export const getMastery = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  return { ok: true as const, chapters: await masteryByChapter(g.DB, g.me.id) };
});

/* ─────────── Mistake radar ─────────── */

export const getMistakes = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const r = await g.DB.prepare(
    `SELECT a.question_id, a.correct, a.created_at, a.mode, a.misconception, q.skill, q.prompt, q.language, q.chapter_id, c.title AS chapter_title, t.subject_key
       FROM attempts a JOIN questions q ON q.id = a.question_id JOIN chapters c ON c.id = q.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE a.user_id = ? ORDER BY a.id`,
  )
    .bind(g.me.id)
    .all<{
      question_id: string;
      correct: number;
      created_at: string;
      mode: string;
      misconception: string | null;
      skill: string | null;
      prompt: string;
      language: string;
      chapter_id: string;
      chapter_title: string;
      subject_key: string;
    }>();
  const rows = r.results ?? [];
  const rad = radar(rows);
  const info = new Map(
    rows.map((x) => [
      x.question_id,
      {
        prompt: x.prompt,
        language: x.language,
        chapterId: x.chapter_id,
        chapter: x.chapter_title,
        subject: x.subject_key,
        skill: x.skill,
      },
    ]),
  );
  const wrongCount = (qid: string) =>
    rows.filter((x) => x.question_id === qid && !x.correct).length;
  return {
    ok: true as const,
    attempts: rows.length,
    confirmed: rad.confirmed.map((id) => ({ id, wrong: wrongCount(id), ...info.get(id)! })),
    // A pattern is a possibility, never a verdict: it carries its evidence, a cautious confidence, and whether it is improving.
    patterns: rad.patterns.map((p) => {
      const lastRight = (qid: string) => !!rows.filter((x) => x.question_id === qid).at(-1)?.correct;
      const fixedNow = p.questions.filter(lastRight).length;
      return {
        tag: p.tag,
        confidence: patternConfidence(p.questions.length),
        lastSeen: rows.filter((x) => !x.correct && x.misconception === p.tag).at(-1)?.created_at ?? null,
        followUpOpen: new Set(rows.filter((x) => p.questions.includes(x.question_id)).map((x) => x.chapter_id)).size,
        wrongAnswers: rows.filter((x) => !x.correct && x.misconception === p.tag).length,
        improved: fixedNow,
        status: fixedNow === p.questions.length ? ("resolved" as const) : fixedNow > 0 ? ("improving" as const) : ("open" as const),
        questions: p.questions.map((id) => ({ id, fixed: lastRight(id), ...info.get(id)! })),
      };
    }),
    weakSkills: rad.weakSkills,
    fixed: rad.fixed.map((id) => ({ id, ...info.get(id)! })),
  };
});

/* ─────────── Learning Sessions ─────────── */

export const startLearningSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ chapterId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`session:${g.me.id}`, 30, 3600))) return fail("rate_limited");
    const ch = await chapterInfo(g.DB, data.chapterId);
    if (!ch) return fail("not_found");
    // Reuse an unfinished session in the same chapter instead of starting a second one.
    const open = await g.DB.prepare(
      "SELECT id FROM learning_sessions WHERE user_id = ? AND chapter_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1",
    )
      .bind(g.me.id, ch.id)
      .first<{ id: string }>();
    if (open) return { ok: true as const, id: open.id, resumed: true };
    const [pool, hist] = await Promise.all([
      g.DB.prepare(
        "SELECT id, difficulty FROM questions WHERE chapter_id = ? AND status = 'published'",
      )
        .bind(ch.id)
        .all<{ id: string; difficulty: number | null }>(),
      g.DB.prepare(
        `SELECT q.id, COALESCE(SUM(a.correct), 0) AS ok, COUNT(a.id) - COALESCE(SUM(a.correct), 0) AS wrong, MAX(CASE WHEN rs.due_at <= ?3 THEN 1 ELSE 0 END) AS due
           FROM questions q JOIN attempts a ON a.question_id = q.id AND a.user_id = ?1 LEFT JOIN review_state rs ON rs.question_id = q.id AND rs.user_id = ?1
          WHERE q.chapter_id = ?2 GROUP BY q.id`,
      )
        .bind(g.me.id, ch.id, nowIso())
        .all<{ id: string; ok: number; wrong: number; due: number }>(),
    ]);
    const h = new Map(
      (hist.results ?? []).map((x) => [x.id, { correct: x.ok, wrong: x.wrong, due: !!x.due }]),
    );
    // Adaptive practice: the level comes from this student's last answers in this chapter, by a published rule.
    const recent =
      (
        await g.DB.prepare(
          "SELECT correct FROM (SELECT id, correct FROM attempts WHERE user_id = ? AND chapter_id = ? ORDER BY id DESC LIMIT 8) ORDER BY id",
        )
          .bind(g.me.id, ch.id)
          .all<{ correct: number }>()
      ).results ?? [];
    const lv = practiceLevel(recent);
    const ids = pickSessionQuestions(pool.results ?? [], h, 5, PRACTICE_LEVEL[lv.level].difficulty);
    const id = crypto.randomUUID();
    await g.DB.prepare(
      "INSERT INTO learning_sessions (id, user_id, chapter_id, question_ids, status, started_at, level, level_basis) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)",
    )
      .bind(id, g.me.id, ch.id, JSON.stringify(ids), nowIso(), lv.level, JSON.stringify({ right: lv.right, of: lv.of }))
      .run();
    await g.DB.prepare(
      "INSERT INTO chapter_activity (user_id, chapter_id, last_opened_at) VALUES (?, ?, ?) ON CONFLICT (user_id, chapter_id) DO UPDATE SET last_opened_at = excluded.last_opened_at",
    )
      .bind(g.me.id, ch.id, nowIso())
      .run();
    await awardXp(g.DB, g.me.id, "chapter_opened", ch.id, id);
    return { ok: true as const, id, resumed: false };
  });

export type SessionQuestion = {
  id: string;
  type: "mcq" | "numeric" | "short";
  answerKind: string | null;
  prompt: string;
  options: { id: string; text: string }[] | null;
  hint: string | null;
  unit: string | null;
  language: string;
  source: string;
  printedPage: number | null;
  exercise: string | null;
  why: "due" | "missed" | "new" | "again";
};

export const getLearningSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(false);
    if (g.error) return g.error;
    // Ownership is part of the lookup: another student's session id simply isn't found.
    const s = await g.DB.prepare(
      "SELECT id, chapter_id, question_ids, status, started_at, completed_at, level, level_basis FROM learning_sessions WHERE id = ? AND user_id = ?",
    )
      .bind(data.id, g.me.id)
      .first<{
        id: string;
        chapter_id: string;
        question_ids: string;
        status: "active" | "completed";
        started_at: string;
        level: string | null;
        level_basis: string | null;
        completed_at: string | null;
      }>();
    if (!s) return fail("not_found");
    const ch = await chapterInfo(g.DB, s.chapter_id);
    if (!ch) return fail("not_found");
    const ids = JSON.parse(s.question_ids) as string[];
    const [qs, objectives, answered, history] = await Promise.all([
      ids.length
        ? g.DB.prepare(
            `SELECT id, type, answer_kind, prompt, options, hint, unit, language, source, provenance FROM questions WHERE status = 'published' AND id IN (${ids.map(() => "?").join(",")})`,
          )
            .bind(...ids)
            .all<{
              id: string;
              type: "mcq" | "numeric" | "short";
              answer_kind: string | null;
              prompt: string;
              options: string | null;
              hint: string | null;
              unit: string | null;
              language: string;
              source: string;
              provenance: string | null;
            }>()
        : Promise.resolve({ results: [] }),
      g.DB.prepare(
        "SELECT id, position, text, source_page FROM objectives WHERE chapter_id = ? ORDER BY position",
      )
        .bind(ch.id)
        .all<{ id: string; position: number; text: string; source_page: number | null }>(),
      g.DB.prepare(
        "SELECT question_id, correct, misconception FROM attempts WHERE session_id = ? AND user_id = ? ORDER BY id",
      )
        .bind(s.id, g.me.id)
        .all<{ question_id: string; correct: number; misconception: string | null }>(),
      ids.length
        ? g.DB.prepare(
            `SELECT a.question_id, SUM(a.correct) AS ok, COUNT(*) AS n, MAX(CASE WHEN rs.due_at <= ? THEN 1 ELSE 0 END) AS due FROM attempts a LEFT JOIN review_state rs ON rs.user_id = a.user_id AND rs.question_id = a.question_id WHERE a.user_id = ? AND (a.session_id IS NULL OR a.session_id != ?) AND a.question_id IN (${ids.map(() => "?").join(",")}) GROUP BY a.question_id`,
          )
            .bind(nowIso(), g.me.id, s.id, ...ids)
            .all<{ question_id: string; ok: number; n: number; due: number }>()
        : Promise.resolve({ results: [] }),
    ]);
    const hist = new Map((history.results ?? []).map((x) => [x.question_id, x]));
    const byId = new Map((qs.results ?? []).map((q) => [q.id, q]));
    const questions: SessionQuestion[] = ids
      .filter((id) => byId.has(id))
      .map((id) => {
        const q = byId.get(id)!;
        let prov: Record<string, unknown> = {};
        try {
          prov = q.provenance ? JSON.parse(q.provenance) : {};
        } catch {
          prov = {};
        }
        const h = hist.get(id);
        return {
          id,
          type: q.type,
          answerKind: q.answer_kind,
          prompt: q.prompt,
          options: q.options ? JSON.parse(q.options) : null,
          hint: q.hint,
          unit: q.unit,
          language: q.language,
          source: q.source,
          printedPage: typeof prov.printedPage === "number" ? prov.printedPage : null,
          exercise: typeof prov.exercise === "string" ? prov.exercise : null,
          why: !h ? "new" : h.due ? "due" : !h.ok ? "missed" : "again",
        };
      });
    const lesson = LESSONS[ch.id] ?? null;
    const xp = await g.DB.prepare(
      "SELECT COALESCE(SUM(xp), 0) AS xp FROM xp_events WHERE user_id = ? AND session_id = ?",
    )
      .bind(g.me.id, s.id)
      .first<{ xp: number }>();
    return {
      ok: true as const,
      session: {
        id: s.id,
        status: s.status,
        startedAt: s.started_at,
        completedAt: s.completed_at,
        xp: xp?.xp ?? 0,
        level: (s.level as PracticeLevel | null) ?? null,
        levelBasis: (() => {
          try {
            return s.level_basis ? (JSON.parse(s.level_basis) as { right: number; of: number }) : null;
          } catch {
            return null;
          }
        })(),
      },
      chapter: {
        id: ch.id,
        title: ch.title,
        position: ch.position,
        label: ch.label,
        bookTitle: ch.book_title,
        textbookId: ch.textbook_id,
        subject: ch.subject_key,
        language: ch.language,
        bookReady: ch.book_status === "indexed",
        printedPages:
          ch.start_page && ch.end_page && ch.page_offset !== null
            ? [ch.start_page - ch.page_offset, ch.end_page - ch.page_offset]
            : null,
      },
      objectives: (objectives.results ?? []).map((o) => ({
        ...o,
        printedPage:
          o.source_page !== null && ch.page_offset !== null ? o.source_page - ch.page_offset : null,
      })),
      lesson: lesson
        ? {
            pages: lesson.pages,
            steps: lesson.steps,
            keyIdeas: lesson.keyIdeas.map((k) => ({ id: k.id, label: k.label })),
            interactive: lesson.interactive ?? null,
            recap: lesson.recap,
          }
        : null,
      questions,
      answered: answered.results ?? [],
    };
  });

export const answerQuestion = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      questionId: z.string().uuid(),
      response: z.string().max(500),
      confidence: z.number().int().min(1).max(3).nullable(),
      mode: z.enum(["practice", "review"]),
      clientEventId: z
        .string()
        .regex(/^[A-Za-z0-9-]{8,64}$/)
        .nullable(),
      sessionId: z.string().uuid().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`answer:${g.me.id}`, 240, 3600))) return fail("rate_limited");
    const r = await recordAttempt(g.DB, g.me.id, data);
    await afterAnswer(g.DB, g.me.id, data.questionId, data.clientEventId ?? null, r);
    return r;
  });

export const completeLearningSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    const s = await g.DB.prepare(
      "SELECT id, chapter_id, question_ids, status FROM learning_sessions WHERE id = ? AND user_id = ?",
    )
      .bind(data.id, g.me.id)
      .first<{ id: string; chapter_id: string; question_ids: string; status: string }>();
    if (!s) return fail("not_found");
    const xpBefore = await totalXp(g.DB, g.me.id);
    const att =
      (
        await g.DB.prepare(
          "SELECT question_id, correct, misconception FROM attempts WHERE session_id = ? AND user_id = ? ORDER BY id",
        )
          .bind(s.id, g.me.id)
          .all<{ question_id: string; correct: number; misconception: string | null }>()
      ).results ?? [];
    const distinct = new Set(att.map((a) => a.question_id));
    if (s.status === "active") {
      await g.DB.prepare(
        "UPDATE learning_sessions SET status = 'completed', completed_at = ? WHERE id = ? AND user_id = ? AND status = 'active'",
      )
        .bind(nowIso(), s.id, g.me.id)
        .run();
      // The session reward needs at least three answered questions, or an explanation counted for this chapter in this session.
      const explained = await g.DB.prepare(
        "SELECT COUNT(*) AS n FROM explanations WHERE session_id = ? AND user_id = ?",
      )
        .bind(s.id, g.me.id)
        .first<{ n: number }>();
      if (
        distinct.size >= 3 ||
        ((JSON.parse(s.question_ids) as string[]).length === 0 && (explained?.n ?? 0) > 0)
      )
        await awardXp(g.DB, g.me.id, "session_complete", s.id, s.id);
    }
    const newAchievements = await grantAchievements(g.DB, g.me.id);
    const xpAfter = await totalXp(g.DB, g.me.id);
    const sessionXp = await g.DB.prepare(
      "SELECT kind, SUM(xp) AS xp FROM xp_events WHERE user_id = ? AND session_id = ? GROUP BY kind",
    )
      .bind(g.me.id, s.id)
      .all<{ kind: string; xp: number }>();
    // Still needs work: questions whose last answer in this session was wrong.
    const last = new Map<string, number>();
    for (const a of att) last.set(a.question_id, a.correct);
    const needsWork = [...last].filter(([, c]) => !c).map(([q]) => q);
    const prompts = needsWork.length
      ? ((
          await g.DB.prepare(
            `SELECT id, prompt, language FROM questions WHERE id IN (${needsWork.map(() => "?").join(",")})`,
          )
            .bind(...needsWork)
            .all<{ id: string; prompt: string; language: string }>()
        ).results ?? [])
      : [];
    const next = await nextStep(g.DB, g.me.id, s.chapter_id, needsWork.length);
    // Time is reported only when it is believable: one sitting of under 90 minutes. Otherwise it is left out, not guessed.
    const timing = await g.DB.prepare("SELECT started_at, completed_at, summary FROM learning_sessions WHERE id = ? AND user_id = ?")
      .bind(s.id, g.me.id)
      .first<{ started_at: string; completed_at: string | null; summary: string | null }>();
    const secs = timing?.completed_at ? Math.round((Date.parse(timing.completed_at) - Date.parse(timing.started_at)) / 1000) : null;
    const minutes = secs !== null && secs > 0 && secs < 90 * 60 ? Math.max(1, Math.round(secs / 60)) : null;
    const misconceptions = [...new Set(att.filter((a) => !a.correct && a.misconception).map((a) => a.misconception as string))];
    if (timing && !timing.summary) {
      // Written once, when the session is first completed: the durable record of what this session showed.
      await g.DB.prepare("UPDATE learning_sessions SET summary = ? WHERE id = ? AND user_id = ? AND summary IS NULL")
        .bind(
          JSON.stringify({
            attempted: distinct.size,
            correctFirstTry: [...distinct].filter((q) => att.find((a) => a.question_id === q)?.correct).length,
            correctAtEnd: [...last.values()].filter(Boolean).length,
            incorrectAtEnd: needsWork.length,
            misconceptions,
            xp: (sessionXp.results ?? []).reduce((n, r) => n + r.xp, 0),
            minutes,
            next: { kind: next.kind, chapterId: next.chapterId },
          }),
          s.id,
          g.me.id,
        )
        .run();
    }
    return {
      ok: true as const,
      minutes,
      misconceptions,
      answered: distinct.size,
      correctFirstTry: [...distinct].filter((q) => att.find((a) => a.question_id === q)?.correct)
        .length,
      correctNow: [...last.values()].filter(Boolean).length,
      needsWork: prompts,
      xp: {
        session: (sessionXp.results ?? []).reduce((n, r) => n + r.xp, 0),
        byKind: sessionXp.results ?? [],
        total: xpAfter,
        levelBefore: levelInfo(xpBefore).level,
        levelAfter: levelInfo(xpAfter).level,
      },
      level: levelInfo(xpAfter),
      newAchievements,
      next,
    };
  });

async function nextStep(DB: D1Database, userId: string, chapterId: string, missed: number) {
  const due = await DB.prepare(
    "SELECT COUNT(*) AS n FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at <= ? AND q.status = 'published'",
  )
    .bind(userId, nowIso())
    .first<{ n: number }>();
  if ((due?.n ?? 0) > 0)
    return { kind: "revise" as const, n: due!.n, chapterId: null, title: null };
  if (missed > 0) return { kind: "retry" as const, n: missed, chapterId, title: null };
  const fresh = await DB.prepare(
    "SELECT COUNT(*) AS n FROM questions q WHERE q.chapter_id = ? AND q.status = 'published' AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = ? AND a.question_id = q.id)",
  )
    .bind(chapterId, userId)
    .first<{ n: number }>();
  if ((fresh?.n ?? 0) > 0)
    return { kind: "continue" as const, n: fresh!.n, chapterId, title: null };
  const other = await DB.prepare(
    `SELECT c.id, c.title FROM chapters c JOIN questions q ON q.chapter_id = c.id AND q.status = 'published' WHERE c.id != ? AND ${realChapterSql()} AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = ? AND a.chapter_id = c.id) GROUP BY c.id LIMIT 1`,
  )
    .bind(chapterId, userId)
    .first<{ id: string; title: string }>();
  if (other) return { kind: "other" as const, n: 0, chapterId: other.id, title: other.title };
  return { kind: "explore" as const, n: 0, chapterId: null, title: null };
}

/* ─────────── Explain It Back ─────────── */

export const submitExplanation = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      chapterId: z.string().uuid(),
      sessionId: z.string().uuid().nullable(),
      text: z.string().max(1500),
    }),
  )
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`explain:${g.me.id}`, 40, 3600))) return fail("rate_limited");
    const lesson = LESSONS[data.chapterId];
    if (!lesson) return fail("no_key_ideas");
    const text = data.text.trim();
    if (text.length < 10) return fail("too_short");
    if (data.sessionId) {
      const s = await g.DB.prepare(
        "SELECT id FROM learning_sessions WHERE id = ? AND user_id = ? AND chapter_id = ?",
      )
        .bind(data.sessionId, g.me.id, data.chapterId)
        .first();
      if (!s) return fail("not_found");
    }
    const keyword = explainCoverage(text, lesson.keyIdeas);
    // Second opinion from the AI, when configured: ideas explained in the student's own words also count.
    const lang: "en" | "bn" = /[\u0980-\u09FF]/.test(text) ? "bn" : "en";
    const chRow = await g.DB.prepare("SELECT title FROM chapters WHERE id = ?").bind(data.chapterId).first<{ title: string }>();
    const ai = await evaluateExplanation(g.DB, bindings() as unknown as Record<string, string | undefined>, { userId: g.me.id, chapter: chRow?.title ?? "", lang, ideas: lesson.keyIdeas.map((k) => ({ id: k.id, label: `${k.label.en} / ${k.label.bn}` })), text });
    const coveredIds = [...new Set([...keyword.covered, ...ai.recognised])];
    const cov = { ...keyword, covered: lesson.keyIdeas.map((k) => k.id).filter((x) => coveredIds.includes(x)), missing: lesson.keyIdeas.map((k) => k.id).filter((x) => !coveredIds.includes(x)), counts: coveredIds.length >= Math.min(2, lesson.keyIdeas.length) && keyword.words >= 12 };
    const id = crypto.randomUUID();
    await g.DB.prepare(
      "INSERT INTO explanations (id, user_id, chapter_id, session_id, text, covered, created_at, ai_feedback) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        id,
        g.me.id,
        data.chapterId,
        data.sessionId,
        text,
        JSON.stringify(cov.covered),
        nowIso(),
        ai.status === "ok" ? JSON.stringify(ai) : null,
      )
      .run();
    const gained = cov.counts
      ? await awardXp(g.DB, g.me.id, "explain", `${data.chapterId}:${localDay()}`, data.sessionId)
      : 0;
    const newAchievements = await grantAchievements(g.DB, g.me.id);
    return {
      ok: true as const,
      covered: cov.covered,
      missing: cov.missing,
      words: cov.words,
      counts: cov.counts,
      xpGained: gained,
      newAchievements,
      ideas: lesson.keyIdeas.map((k) => ({ id: k.id, label: k.label })),
      byKeyword: keyword.covered,
      ai,
    };
  });

/* ─────────── Progress, achievements, missions, history ─────────── */

export const getProgression = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  const [stats, st, today, goal, earned, ledger, weekly, firstVsRecent] = await Promise.all([
    computeStats(DB, me.id),
    streakState(DB, me.id),
    todaySummary(DB, me.id),
    dailyGoal(DB, me.id),
    DB.prepare("SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ? AND achievement_id NOT LIKE 'freeze:%'")
      .bind(me.id)
      .all<{ achievement_id: string; earned_at: string }>(),
    DB.prepare(
      `SELECT x.kind, x.ref, x.xp, x.created_at, c.title AS chapter_title FROM xp_events x LEFT JOIN questions q ON q.id = substr(x.ref, 1, 36) LEFT JOIN chapters c ON c.id = COALESCE(q.chapter_id, substr(x.ref, 1, 36)) WHERE x.user_id = ? ORDER BY x.id DESC LIMIT 20`,
    )
      .bind(me.id)
      .all<{
        kind: string;
        ref: string;
        xp: number;
        created_at: string;
        chapter_title: string | null;
      }>(),
    DB.prepare(
      `SELECT strftime('%Y-%W', created_at, '${DAY_SHIFT}') AS week, COUNT(*) AS attempts, SUM(correct) AS correct FROM attempts WHERE user_id = ? AND created_at >= ? GROUP BY week ORDER BY week`,
    )
      .bind(me.id, new Date(Date.now() - 56 * 86400000).toISOString())
      .all<{ week: string; attempts: number; correct: number }>(),
    // Personal best: first-ever answers to each question compared with the latest answer to the same questions.
    DB.prepare(
      `SELECT COUNT(*) AS n, SUM(f.correct) AS first_ok, SUM(l.correct) AS last_ok FROM
         (SELECT question_id, MIN(id) AS fid, MAX(id) AS lid FROM attempts WHERE user_id = ? GROUP BY question_id HAVING COUNT(*) >= 2) x
         JOIN attempts f ON f.id = x.fid JOIN attempts l ON l.id = x.lid`,
    )
      .bind(me.id)
      .first<{ n: number; first_ok: number | null; last_ok: number | null }>(),
  ]);
  const got = new Map((earned.results ?? []).map((r) => [r.achievement_id, r.earned_at]));
  return {
    ok: true as const,
    level: levelInfo(stats.xp),
    streak: st.streak,
    stats,
    today,
    goal,
    missions: missionsFor(today, goal),
    achievements: ACHIEVEMENTS.map((a) => ({
      id: a.id,
      category: a.category,
      title: a.title,
      how: a.how,
      target: a.target,
      value: Math.min(a.value(stats), a.target),
      earnedAt: got.get(a.id) ?? null,
    })),
    ledger: ledger.results ?? [],
    weekly: weekly.results ?? [],
    retake:
      firstVsRecent && firstVsRecent.n > 0
        ? {
            questions: firstVsRecent.n,
            firstRight: firstVsRecent.first_ok ?? 0,
            nowRight: firstVsRecent.last_ok ?? 0,
          }
        : null,
    days: st.days.slice(-42),
    frozen: st.frozen.slice(-42),
  };
});

export const saveDailyGoal = createServerFn({ method: "POST" })
  .inputValidator(z.object({ goal: z.number().int().min(3).max(20) }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    await g.DB.prepare("UPDATE profiles SET daily_goal = ?, updated_at = ? WHERE user_id = ?")
      .bind(data.goal, nowIso(), g.me.id)
      .run();
    return { ok: true as const };
  });

export const getHistory = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const r = await g.DB.prepare(
    `SELECT * FROM (
       SELECT 'session' AS kind, s.id AS id, c.title AS title, t.subject_key AS subject, COALESCE(s.completed_at, s.started_at) AS at, s.status AS detail FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE s.user_id = ?1
       UNION ALL SELECT 'chapter', ca.chapter_id, c.title, t.subject_key, ca.last_opened_at, NULL FROM chapter_activity ca JOIN chapters c ON c.id = ca.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE ca.user_id = ?1
       UNION ALL SELECT 'tutor', th.id, th.title, th.subject_key, th.updated_at, NULL FROM tutor_threads th WHERE th.user_id = ?1
       UNION ALL SELECT 'explain', e.chapter_id, c.title, t.subject_key, e.created_at, e.covered FROM explanations e JOIN chapters c ON c.id = e.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE e.user_id = ?1
       UNION ALL SELECT 'saved', si.id, COALESCE(si.note, substr(si.excerpt, 1, 80)), si.subject_key, si.created_at, NULL FROM saved_items si WHERE si.user_id = ?1
     ) ORDER BY at DESC LIMIT 60`,
  )
    .bind(g.me.id)
    .all<{
      kind: string;
      id: string;
      title: string | null;
      subject: string | null;
      at: string;
      detail: string | null;
    }>();
  return { ok: true as const, items: r.results ?? [] };
});

/* ─────────── Knowledge map: the student's books, chapters and evidence (no invented prerequisites) ─────────── */

export const getKnowledgeMap = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const ctx = await studentContext(g.DB, g.me.id);
  const books =
    ctx.grade !== null && ctx.medium !== null ? await catalog(g.DB, ctx.grade, ctx.medium) : [];
  const ids = books.map((b) => b.id);
  const chapters = ids.length
    ? ((
        await g.DB.prepare(
          `SELECT c.id, c.textbook_id, c.position, c.title, (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.status = 'published') AS questions, (SELECT COUNT(*) FROM objectives o WHERE o.chapter_id = c.id) AS objectives FROM chapters c WHERE c.textbook_id IN (${ids.map(() => "?").join(",")}) AND ${realChapterSql()} ORDER BY c.position`,
        )
          .bind(...ids)
          .all<{
            id: string;
            textbook_id: string;
            position: number;
            title: string;
            questions: number;
            objectives: number;
          }>()
      ).results ?? [])
    : [];
  const evidence = new Map((await masteryByChapter(g.DB, g.me.id)).map((m) => [m.chapterId, m]));
  const dueBy = new Map(
    (
      (
        await g.DB.prepare(
          "SELECT q.chapter_id, COUNT(*) AS n FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at <= ? AND q.status = 'published' GROUP BY q.chapter_id",
        )
          .bind(g.me.id, nowIso())
          .all<{ chapter_id: string; n: number }>()
      ).results ?? []
    ).map((r) => [r.chapter_id, r.n]),
  );
  const opened = new Set(
    (
      (
        await g.DB.prepare("SELECT chapter_id FROM chapter_activity WHERE user_id = ?")
          .bind(g.me.id)
          .all<{ chapter_id: string }>()
      ).results ?? []
    ).map((r) => r.chapter_id),
  );
  const completedSet = await completedChapterIds(g.DB, g.me.id, chapters.map((c) => c.id));
  return {
    ok: true as const,
    completionTracked: completedSet !== null,
    subjects: subjectsForGrade(ctx.grade).map((s) => ({
      id: s.id,
      label: s.label,
      short: s.short,
      hue: s.hue,
      books: books
        .filter((b) => b.subject_key === s.id)
        .map((b) => ({
          id: b.id,
          title: b.title,
          language: b.language,
          chapters: chapters
            .filter((c) => c.textbook_id === b.id)
            .map((c) => ({
              id: c.id,
              position: c.position,
              title: c.title,
              questions: c.questions,
              objectives: c.objectives,
              opened: opened.has(c.id),
              // Six node states, each decided by stored evidence. Opening a chapter is "introduced", never more.
              status: ((): "none" | "introduced" | "practising" | "developing" | "demonstrated" | "needs_revision" => {
                const m = evidence.get(c.id)?.status ?? "none";
                if (m === "none") return opened.has(c.id) ? "introduced" : "none";
                return dueBy.has(c.id) ? "needs_revision" : m;
              })(),
              mastery: evidence.get(c.id)?.status ?? "none",
              due: dueBy.get(c.id) ?? 0,
              evidence: evidence.has(c.id)
                ? {
                    distinct: evidence.get(c.id)!.distinct,
                    distinctCorrect: evidence.get(c.id)!.distinctCorrect,
                    recentRate: evidence.get(c.id)!.recentRate,
                    reviewCorrect: evidence.get(c.id)!.reviewCorrect,
                  }
                : null,
              hasLesson: !!LESSONS[c.id],
              completed: completedSet?.has(c.id) ?? false,
            })),
        })),
    })),
  };
});

/* ─────────── Revision queue: due questions, in the order they fell due ─────────── */

export const getRevisionQueue = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const r = await g.DB.prepare(
    `SELECT q.id, q.type, q.answer_kind, q.prompt, q.options, q.hint, q.unit, q.language, q.source, q.provenance, rs.box, rs.last_correct, rs.due_at, rs.last_at, rs.lapses, c.title AS chapter_title
       FROM review_state rs JOIN questions q ON q.id = rs.question_id JOIN chapters c ON c.id = q.chapter_id WHERE rs.user_id = ? AND rs.due_at <= ? AND q.status = 'published' ORDER BY rs.due_at LIMIT 15`,
  )
    .bind(g.me.id, nowIso())
    .all<{
      id: string;
      type: "mcq" | "numeric" | "short";
      answer_kind: string | null;
      prompt: string;
      options: string | null;
      hint: string | null;
      unit: string | null;
      language: string;
      source: string;
      provenance: string | null;
      box: number;
      last_correct: number;
      due_at: string;
      last_at: string;
      lapses: number;
      chapter_title: string;
    }>();
  const upcoming = await g.DB.prepare(
    "SELECT MIN(due_at) AS next, COUNT(*) AS n FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at > ? AND q.status = 'published'",
  )
    .bind(g.me.id, nowIso())
    .first<{ next: string | null; n: number }>();
  const questions: (SessionQuestion & { chapterTitle: string; reason: { lastAt: string; lastCorrect: boolean; lapses: number; gapDays: number } })[] = (r.results ?? []).map((q) => {
    let prov: Record<string, unknown> = {};
    try {
      prov = q.provenance ? JSON.parse(q.provenance) : {};
    } catch {
      prov = {};
    }
    return {
      id: q.id,
      type: q.type,
      answerKind: q.answer_kind,
      prompt: q.prompt,
      options: q.options ? JSON.parse(q.options) : null,
      hint: q.hint,
      unit: q.unit,
      language: q.language,
      source: q.source,
      printedPage: typeof prov.printedPage === "number" ? prov.printedPage : null,
      exercise: typeof prov.exercise === "string" ? prov.exercise : null,
      why: q.last_correct ? "due" : "missed",
      chapterTitle: q.chapter_title,
      // Why it is due, from this student's own record: when it was last answered, whether right, how often missed, and the gap used.
      reason: { lastAt: q.last_at, lastCorrect: !!q.last_correct, lapses: q.lapses, gapDays: BOX_DAYS[Math.max(0, q.box - 1)] ?? 1 },
    };
  });
  return {
    ok: true as const,
    questions,
    nextDue: upcoming?.next ?? null,
    scheduled: upcoming?.n ?? 0,
  };
});

/* ─────────── Horizon Path: one student's journey, in order, built only from their own records ─────────── */

export const getHorizonPath = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  const ctx = await studentContext(DB, me.id);
  const [stats, sessions, active, lastChapter, due, upcoming, earned, mastery] = await Promise.all([
    computeStats(DB, me.id),
    DB.prepare(
      `SELECT s.id, s.completed_at, s.level, s.summary, c.title, t.subject_key FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id JOIN textbooks t ON t.id = c.textbook_id
        WHERE s.user_id = ? AND s.status = 'completed' ORDER BY s.completed_at DESC LIMIT 6`,
    ).bind(me.id).all<{ id: string; completed_at: string; level: string | null; summary: string | null; title: string; subject_key: string }>(),
    DB.prepare(
      `SELECT s.id, s.chapter_id, s.question_ids, c.title, t.subject_key, (SELECT COUNT(DISTINCT a.question_id) FROM attempts a WHERE a.session_id = s.id) AS answered
         FROM learning_sessions s JOIN chapters c ON c.id = s.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE s.user_id = ? AND s.status = 'active' ORDER BY s.started_at DESC LIMIT 1`,
    ).bind(me.id).first<{ id: string; chapter_id: string; question_ids: string; title: string; subject_key: string; answered: number }>(),
    DB.prepare(
      `SELECT ca.chapter_id, c.title, c.position, c.textbook_id, t.subject_key FROM chapter_activity ca JOIN chapters c ON c.id = ca.chapter_id JOIN textbooks t ON t.id = c.textbook_id WHERE ca.user_id = ? AND ${realChapterSql()} ORDER BY ca.last_opened_at DESC LIMIT 1`,
    ).bind(me.id).first<{ chapter_id: string; title: string; position: number; textbook_id: string; subject_key: string }>(),
    DB.prepare("SELECT COUNT(*) AS n FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at <= ? AND q.status = 'published'").bind(me.id, nowIso()).first<{ n: number }>(),
    DB.prepare(`SELECT date(rs.due_at, '${DAY_SHIFT}') AS day, COUNT(*) AS n FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at > ? AND q.status = 'published' GROUP BY day ORDER BY day LIMIT 4`).bind(me.id, nowIso()).all<{ day: string; n: number }>(),
    DB.prepare("SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ? AND achievement_id NOT LIKE 'freeze:%' ORDER BY earned_at DESC").bind(me.id).all<{ achievement_id: string; earned_at: string }>(),
    masteryByChapter(DB, me.id),
  ]);

  // Recommended next: every item carries the record it is based on.
  const ahead: { kind: "resume" | "revise" | "strengthen" | "practise_new" | "next_chapter" | "start"; chapterId: string | null; sessionId: string | null; title: string | null; subject: string | null; n: number; m: number }[] = [];
  if (active) ahead.push({ kind: "resume", chapterId: active.chapter_id, sessionId: active.id, title: active.title, subject: active.subject_key, n: active.answered, m: (JSON.parse(active.question_ids) as string[]).length });
  if ((due?.n ?? 0) > 0) ahead.push({ kind: "revise", chapterId: null, sessionId: null, title: null, subject: null, n: due!.n, m: 0 });
  const weak = mastery.filter((c) => c.attempts >= 3 && c.recentRate < 0.6).sort((a, b) => a.recentRate - b.recentRate)[0];
  if (weak) ahead.push({ kind: "strengthen", chapterId: weak.chapterId, sessionId: null, title: weak.title, subject: weak.subject, n: Math.round(weak.recentRate * 100), m: weak.attempts });
  const unfinished = mastery.filter((c) => c.status !== "demonstrated" && c.distinct < c.published && c.chapterId !== weak?.chapterId && c.chapterId !== active?.chapter_id)[0];
  if (unfinished) ahead.push({ kind: "practise_new", chapterId: unfinished.chapterId, sessionId: null, title: unfinished.title, subject: unfinished.subject, n: unfinished.published - unfinished.distinct, m: 0 });
  if (lastChapter) {
    const nx = await DB.prepare(`SELECT c.id, c.title FROM chapters c WHERE c.textbook_id = ? AND c.position > ? AND ${realChapterSql()} ORDER BY c.position LIMIT 1`).bind(lastChapter.textbook_id, lastChapter.position).first<{ id: string; title: string }>();
    if (nx) ahead.push({ kind: "next_chapter", chapterId: nx.id, sessionId: null, title: nx.title, subject: lastChapter.subject_key, n: 0, m: 0 });
  }
  if (!ahead.length) {
    const s = await starterChapter(DB, ctx.grade, ctx.medium);
    if (s) ahead.push({ kind: "start", chapterId: s.id, sessionId: null, title: s.title, subject: s.subject_key, n: s.questions, m: 0 });
  }

  const got = new Set((earned.results ?? []).map((r) => r.achievement_id));
  const nextAchievements = ACHIEVEMENTS.filter((a) => !got.has(a.id))
    .map((a) => ({ id: a.id, title: a.title, how: a.how, target: a.target, value: Math.min(a.value(stats), a.target) }))
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, 2);
  return {
    ok: true as const,
    level: levelInfo(stats.xp),
    behind: (sessions.results ?? []).map((x) => {
      let sum: { attempted?: number; correctAtEnd?: number; xp?: number; minutes?: number | null } = {};
      try { sum = x.summary ? JSON.parse(x.summary) : {}; } catch { sum = {}; }
      return { id: x.id, title: x.title, subject: x.subject_key, at: x.completed_at, level: x.level, attempted: sum.attempted ?? null, correct: sum.correctAtEnd ?? null, xp: sum.xp ?? null, minutes: sum.minutes ?? null };
    }),
    earned: (earned.results ?? []).slice(0, 3).map((r) => ({ id: r.achievement_id, at: r.earned_at, title: ACHIEVEMENTS.find((a) => a.id === r.achievement_id)?.title ?? null })),
    // Finished IntelliQuiz sets, from their stored results.
    practice: ((await DB.prepare("SELECT id, mode, submitted_at, result FROM quiz_sets WHERE user_id = ? AND status = 'submitted' ORDER BY submitted_at DESC LIMIT 4").bind(me.id).all<{ id: string; mode: string; submitted_at: string; result: string | null }>()).results ?? []).map((q) => {
      let r: { correct?: number; attempted?: number; total?: number } = {};
      try { r = q.result ? JSON.parse(q.result) : {}; } catch { r = {}; }
      return { id: q.id, mode: q.mode, at: q.submitted_at, correct: r.correct ?? 0, attempted: r.attempted ?? 0, total: r.total ?? 0 };
    }),
    ahead: ahead.slice(0, 4),
    checkpoints: upcoming.results ?? [],
    nextAchievements,
    totals: { sessions: stats.sessionsCompleted, demonstrated: stats.demonstratedChapters },
  };
});

/** Profile: the student's own numbers for the profile page. Nothing here is visible to anyone else. */
export const getProfile = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  const ctx = await studentContext(DB, me.id);
  const today = localDay();
  const since = new Date(Date.now() - 14 * 86400000).toISOString();
  const [stats, st, daily, bySubject, counts] = await Promise.all([
    computeStats(DB, me.id),
    streakState(DB, me.id),
    DB.prepare(
      `SELECT date(created_at, '${DAY_SHIFT}') AS d, COUNT(*) AS n, SUM(correct) AS ok FROM attempts WHERE user_id = ? AND created_at >= ? GROUP BY d ORDER BY d`,
    )
      .bind(me.id, since)
      .all<{ d: string; n: number; ok: number | null }>(),
    DB.prepare(
      `SELECT t.subject_key AS subject, COUNT(*) AS n, SUM(a.correct) AS ok, COUNT(DISTINCT a.question_id) AS qs
         FROM attempts a JOIN chapters c ON c.id = a.chapter_id JOIN textbooks t ON t.id = c.textbook_id
        WHERE a.user_id = ? GROUP BY t.subject_key ORDER BY n DESC`,
    )
      .bind(me.id)
      .all<{ subject: string; n: number; ok: number | null; qs: number }>(),
    DB.prepare(
      `SELECT (SELECT COUNT(*) FROM quiz_sets WHERE user_id = ?1 AND status = 'submitted') AS sets,
              (SELECT COUNT(*) FROM quiz_sets WHERE user_id = ?1 AND status = 'submitted' AND mode = 'exam') AS exams,
              (SELECT created_at FROM users WHERE id = ?1) AS joined`,
    )
      .bind(me.id)
      .first<{ sets: number; exams: number; joined: string | null }>(),
  ]);
  const by = new Map((daily.results ?? []).map((r) => [r.d, r]));
  const last7: { day: string; answered: number; correct: number }[] = [];
  for (let k = 6; k >= 0; k--) {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - k * 86400000).toISOString().slice(0, 10);
    const r = by.get(day);
    last7.push({ day, answered: Number(r?.n ?? 0), correct: Number(r?.ok ?? 0) });
  }
  return {
    ok: true as const,
    fullName: ctx.fullName.trim(),
    grade: ctx.grade,
    joined: counts?.joined ?? null,
    today,
    level: levelInfo(stats.xp),
    streak: st.streak,
    studyDays: st.days.filter((d) => d >= new Date(Date.parse(`${today}T00:00:00Z`) - 120 * 86400000).toISOString().slice(0, 10)),
    last7,
    subjects: (bySubject.results ?? []).map((r) => ({ subject: r.subject, attempts: Number(r.n), correct: Number(r.ok ?? 0), questions: Number(r.qs) })),
    totals: { sets: Number(counts?.sets ?? 0), exams: Number(counts?.exams ?? 0), attempts: stats.attempts, correctQuestions: stats.correctQuestions },
  };
});

/* ─────────── Top bar counters: streak, XP, league ─────────── */

// Small and cheap: two reads, used by the game counters in the top bar on every page.
/** Hall of Records: the student's best day for XP, answers and accuracy (5+ answers), and the longest streak. */
export const getRecords = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  const [xpDays, answerDays, st] = await Promise.all([
    DB.prepare(`SELECT date(created_at, '${DAY_SHIFT}') AS day, SUM(xp) AS xp FROM xp_events WHERE user_id = ? GROUP BY day ORDER BY xp DESC LIMIT 1`)
      .bind(me.id)
      .first<{ day: string; xp: number }>(),
    DB.prepare(`SELECT date(created_at, '${DAY_SHIFT}') AS day, COUNT(*) AS answered, SUM(correct) AS correct FROM attempts WHERE user_id = ? GROUP BY day`)
      .bind(me.id)
      .all<{ day: string; answered: number; correct: number }>(),
    streakState(DB, me.id),
  ]);
  const ad = (answerDays.results ?? []).map((r) => ({ day: r.day, answered: Number(r.answered), correct: Number(r.correct ?? 0) }));
  const most = ad.reduce<{ day: string; answered: number } | null>((b, d) => (!b || d.answered > b.answered ? d : b), null);
  return {
    ok: true as const,
    records: {
      bestXpDay: Number(xpDays?.xp ?? 0),
      mostAnswersDay: most?.answered ?? 0,
      bestStreak: st.streak.best,
      bestAccuracy: bestAccuracy(ad),
    },
    when: { bestXpDay: xpDays?.day ?? null, mostAnswersDay: most?.day ?? null },
  };
});

/** "My week in sweets": XP per learning day (Dhaka) for the last 14 days, folded into this week and last week. */
export const getWeekSweets = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const today = localDay();
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - 13 * 86400000 - 6 * 3600 * 1000).toISOString();
  const r = await g.DB.prepare(
    `SELECT date(created_at, '${DAY_SHIFT}') AS day, SUM(xp) AS xp FROM xp_events WHERE user_id = ? AND created_at >= ? GROUP BY day`,
  )
    .bind(g.me.id, since)
    .all<{ day: string; xp: number }>();
  return { ok: true as const, today, ...weekSweets(r.results ?? [], today) };
});

/** The Sticker Book: a sticker for each learning day and golden stickers for streak milestones (see stickers.ts). */
export const getStickerBook = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const st = await streakState(g.DB, g.me.id);
  const days = st.days;
  const today = localDay();
  const book = stickerBook(days);
  return { ok: true as const, today, learnedToday: days.includes(today), todaySticker: stickerFor(today), current: st.streak.current, frozen: st.frozen, freezes: st.held, ...book };
});

export const getTopStats = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const { DB, me } = g;
  // The learning day starts at midnight in Dhaka (UTC+6): XP earned since then fills today's candy jar.
  const dayStart = new Date(Date.parse(`${localDay()}T00:00:00Z`) - 6 * 3600 * 1000).toISOString();
  const [xpRow, st, badges] = await Promise.all([
    DB.prepare("SELECT COALESCE(SUM(xp), 0) AS xp, COALESCE(SUM(CASE WHEN created_at >= ? THEN xp ELSE 0 END), 0) AS today FROM xp_events WHERE user_id = ?")
      .bind(dayStart, me.id)
      .first<{ xp: number; today: number }>(),
    streakState(DB, me.id),
    DB.prepare("SELECT achievement_id FROM user_achievements WHERE user_id = ? AND achievement_id NOT LIKE 'freeze:%' ORDER BY earned_at").bind(me.id).all<{ achievement_id: string }>(),
  ]);
  const streak = st.streak;
  const today = localDay();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  const xp = Number(xpRow?.xp ?? 0);
  return {
    ok: true as const,
    xp,
    xpToday: Number(xpRow?.today ?? 0),
    level: levelInfo(xp).level,
    badges: (badges.results ?? []).map((b) => b.achievement_id),
    streak: streak.current,
    activeToday: streak.activeToday,
    // Freezes: how many are held, whether one is keeping the streak alive right now (yesterday was frozen and
    // nothing learned yet today), and recent freeze events for the "used" / "earned" pop-ups.
    freezes: st.held,
    frozenNow: !streak.activeToday && streak.current > 0 && st.frozen.includes(yesterday),
    freezeEvents: st.events.filter((e) => Date.parse(e.at) > Date.now() - 14 * 86400000),
  };
});


/** The streak page: the streak, the freezes held and earned, and every learning and frozen day for the calendar. */
export const getStreak = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const today = localDay();
  const st = await streakState(g.DB, g.me.id, today);
  return {
    ok: true as const,
    today,
    days: st.days,
    frozen: st.frozen,
    streak: st.streak,
    held: st.held,
    max: st.max,
    nextIn: st.nextIn,
    every: EARN_EVERY,
    used: st.events.filter((e) => e.kind === "used").map((e) => e.ref).sort().reverse(),
  };
});
