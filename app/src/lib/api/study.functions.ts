// Server functions for study goals with the weekly plan, and the opt-in weekly leaderboard. Each reads only the
// signed-in student's own rows (the leaderboard reads opted-in aliases and weekly XP, nothing else). The rules live in
// src/lib/learning/study.ts.
import { realChapterSql } from "../curriculum/answer-key";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { SUBJECT_IDS } from "../curriculum/registry";
import { catalog, isoDate, studentContext } from "../curriculum/student.server";
import { localDay } from "../learning/engine.server";
import {
  aliasProblem,
  daysBetween,
  rankRows,
  weekPlan,
  weekStart,
  type PlanChapter,
} from "../learning/study";

type Fail = { ok: false; code: string };
const fail = (code: string): Fail => ({ ok: false, code });
const now = () => new Date().toISOString();
/** The UTC instant at which a Dhaka-time local day starts. */
const dayStartUtc = (day: string) =>
  new Date(Date.parse(day + "T00:00:00Z") - 6 * 3600 * 1000).toISOString();

async function guard(mutation: boolean) {
  const { DB } = bindings();
  if (!DB) return { error: fail("unavailable_now") } as const;
  if (mutation && !sameOrigin()) return { error: fail("bad_origin") } as const;
  const me = await currentUser();
  if (!me) return { error: fail("signed_out") } as const;
  return { DB, me, error: null } as const;
}

/* ─────────── Study goals and the weekly plan ─────────── */

const goalsInput = z.object({
  subjects: z.array(z.enum(SUBJECT_IDS)).max(SUBJECT_IDS.length),
  minutesPerDay: z.number().int().min(10).max(240),
  examDate: z.string().nullable(),
});

export const saveStudyGoals = createServerFn({ method: "POST" })
  .inputValidator(goalsInput)
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`goals:${g.me.id}`, 60, 3600))) return fail("rate_limited");
    const today = localDay();
    if (data.examDate !== null) {
      if (!isoDate(data.examDate)) return fail("bad_date");
      const d = daysBetween(today, data.examDate);
      if (d < 0) return fail("date_past");
      if (d > 400) return fail("date_far");
    }
    await g.DB.prepare(
      `INSERT INTO study_goals (user_id, subjects, minutes_per_day, exam_date, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET subjects = excluded.subjects, minutes_per_day = excluded.minutes_per_day, exam_date = excluded.exam_date, updated_at = excluded.updated_at`,
    )
      .bind(
        g.me.id,
        JSON.stringify([...new Set(data.subjects)]),
        data.minutesPerDay,
        data.examDate,
        now(),
      )
      .run();
    return { ok: true as const };
  });

export const getStudyPlan = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const ctx = await studentContext(g.DB, g.me.id);
  const goalRow = await g.DB.prepare(
    "SELECT subjects, minutes_per_day, exam_date, updated_at FROM study_goals WHERE user_id = ?",
  )
    .bind(g.me.id)
    .first<{
      subjects: string;
      minutes_per_day: number;
      exam_date: string | null;
      updated_at: string;
    }>();
  const goals = goalRow
    ? {
        subjects: JSON.parse(goalRow.subjects) as string[],
        minutesPerDay: Number(goalRow.minutes_per_day),
        examDate: goalRow.exam_date,
        updatedAt: goalRow.updated_at,
      }
    : null;
  // Only the student's own class and version: books registered for that offering, nothing else.
  const books = ctx.grade ? await catalog(g.DB, ctx.grade, ctx.medium ?? "bangla") : [];
  const subjects = [...new Set(books.map((b) => b.subject_key))];
  if (!goals) return { ok: true as const, grade: ctx.grade, goals: null, subjects, plan: null };
  const today = localDay();
  const bookIds = books.map((b) => b.id);
  const chapters = bookIds.length
    ? ((
        await g.DB.prepare(
          `SELECT c.id, c.title, c.position, c.textbook_id, (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = c.id AND q.status = 'published') AS available
       FROM chapters c WHERE c.textbook_id IN (${bookIds.map(() => "?").join(",")}) AND ${realChapterSql()}`,
        )
          .bind(...bookIds)
          .all<{
            id: string;
            title: string;
            position: number;
            textbook_id: string;
            available: number;
          }>()
      ).results ?? [])
    : [];
  const opened = new Set(
    (
      (
        await g.DB.prepare("SELECT chapter_id FROM chapter_activity WHERE user_id = ?")
          .bind(g.me.id)
          .all<{ chapter_id: string }>()
      ).results ?? []
    ).map((r) => r.chapter_id),
  );
  const perChapter = new Map(
    (
      (
        await g.DB.prepare(
          "SELECT chapter_id, COUNT(*) AS n, SUM(correct) AS ok FROM attempts WHERE user_id = ? GROUP BY chapter_id",
        )
          .bind(g.me.id)
          .all<{ chapter_id: string; n: number; ok: number }>()
      ).results ?? []
    ).map((r) => [r.chapter_id, { n: Number(r.n), ok: Number(r.ok) }]),
  );
  const order = new Map(books.map((b, i) => [b.id, { i, subject: b.subject_key }]));
  const planChapters: PlanChapter[] = chapters.map((c) => ({
    id: c.id,
    title: c.title,
    subject: order.get(c.textbook_id)!.subject,
    bookOrder: order.get(c.textbook_id)!.i,
    position: Number(c.position),
    available: Number(c.available),
    opened: opened.has(c.id),
    answers: perChapter.get(c.id)?.n ?? 0,
    right: perChapter.get(c.id)?.ok ?? 0,
  }));
  // Revision falling due on each of the next seven Dhaka days (anything overdue counts for today).
  const until = dayStartUtc(
    new Date(Date.parse(today + "T00:00:00Z") + 7 * 86400000).toISOString().slice(0, 10),
  );
  const due =
    (
      await g.DB.prepare(
        "SELECT rs.due_at FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at < ? AND q.status = 'published'",
      )
        .bind(g.me.id, until)
        .all<{ due_at: string }>()
    ).results ?? [];
  const dueByDay: Record<string, number> = {};
  for (const d of due) {
    const day = localDay(new Date(d.due_at));
    const k = day < today ? today : day;
    dueByDay[k] = (dueByDay[k] ?? 0) + 1;
  }
  const plan = weekPlan({
    today,
    minutesPerDay: goals.minutesPerDay,
    examDate: goals.examDate,
    subjects: goals.subjects.filter((s) => subjects.includes(s)),
    chapters: planChapters,
    dueByDay,
  });
  const inScope = planChapters.filter(
    (c) => !goals.subjects.length || goals.subjects.includes(c.subject),
  );
  return {
    ok: true as const,
    grade: ctx.grade,
    goals,
    subjects,
    plan: {
      ...plan,
      today,
      chapters: inScope.length,
      opened: inScope.filter((c) => c.opened).length,
    },
  };
});

/* ─────────── Weekly leaderboard (opt-in, alias only) ─────────── */

export const getLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const me = await g.DB.prepare(
    "SELECT alias, grade, joined_at FROM leaderboard_members WHERE user_id = ?",
  )
    .bind(g.me.id)
    .first<{ alias: string; grade: number; joined_at: string }>();
  const ctx = await studentContext(g.DB, g.me.id);
  const today = localDay();
  const start = weekStart(today);
  if (!me)
    return {
      ok: true as const,
      member: null,
      grade: ctx.grade,
      week: { start, today },
      rows: [],
      you: null,
      members: 0,
    };
  const rows =
    (
      await g.DB.prepare(
        `SELECT m.user_id, m.alias, COALESCE((SELECT SUM(x.xp) FROM xp_events x WHERE x.user_id = m.user_id AND x.created_at >= ?), 0) AS xp
       FROM leaderboard_members m WHERE m.grade = ?`,
      )
        .bind(dayStartUtc(start), me.grade)
        .all<{ user_id: string; alias: string; xp: number }>()
    ).results ?? [];
  const ranked = rankRows(rows.map((r) => ({ id: r.user_id, alias: r.alias, xp: Number(r.xp) })));
  const mine = ranked.find((r) => r.id === g.me.id) ?? null;
  // Other students' ids never leave the server; only alias, XP and rank.
  const strip = (r: (typeof ranked)[number]) => ({
    alias: r.alias,
    xp: r.xp,
    rank: r.rank,
    you: r.id === g.me.id,
  });
  return {
    ok: true as const,
    member: { alias: me.alias, grade: Number(me.grade) },
    grade: Number(me.grade),
    week: { start, today },
    rows: ranked.slice(0, 20).map(strip),
    you: mine ? strip(mine) : null,
    members: ranked.length,
  };
});

export const joinLeaderboard = createServerFn({ method: "POST" })
  .inputValidator(z.object({ alias: z.string().max(40) }))
  .handler(async ({ data }) => {
    const g = await guard(true);
    if (g.error) return g.error;
    if (!(await rateLimit(`leaderboard:${g.me.id}`, 20, 3600))) return fail("rate_limited");
    const p = await g.DB.prepare(
      "SELECT username, full_name, grade FROM profiles WHERE user_id = ?",
    )
      .bind(g.me.id)
      .first<{ username: string; full_name: string; grade: number }>();
    if (!p) return fail("no_profile");
    const alias = data.alias.trim();
    const problem = aliasProblem(alias, p.username, p.full_name);
    if (problem) return fail(`alias_${problem}`);
    const taken = await g.DB.prepare("SELECT user_id FROM leaderboard_members WHERE alias_key = ?")
      .bind(alias.toLowerCase())
      .first<{ user_id: string }>();
    if (taken && taken.user_id !== g.me.id) return fail("alias_taken");
    await g.DB.prepare(
      `INSERT INTO leaderboard_members (user_id, alias, alias_key, grade, joined_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET alias = excluded.alias, alias_key = excluded.alias_key, grade = excluded.grade`,
    )
      .bind(g.me.id, alias, alias.toLowerCase(), p.grade, now())
      .run();
    return { ok: true as const };
  });

export const leaveLeaderboard = createServerFn({ method: "POST" }).handler(async () => {
  const g = await guard(true);
  if (g.error) return g.error;
  await g.DB.prepare("DELETE FROM leaderboard_members WHERE user_id = ?").bind(g.me.id).run();
  return { ok: true as const };
});
