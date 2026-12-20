// Server functions for study goals with the weekly plan, and the opt-in weekly leaderboard. Each reads only the
// signed-in student's own rows (the leaderboard lists every student in the class with name, username, picture,
// school and weekly XP). The rules live in
// src/lib/learning/study.ts.
import { realChapterSql } from "../curriculum/answer-key";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { currentUser, rateLimit, sameOrigin } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { SUBJECT_IDS } from "../curriculum/registry";
import { catalog, isoDate, studentContext } from "../curriculum/student.server";
import { localDay } from "../learning/engine.server";
import { daysBetween, rankRows, weekPlan, weekStart, type PlanChapter } from "../learning/study";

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

/* ─────────── Weekly leaderboard (every student in the class) ─────────── */

// Every active student with a profile is on their class's board, shown with name, username, picture and school,
// like a class feed. Only signed-in students can read it. Internal ids never leave the server.
export const getLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  const g = await guard(false);
  if (g.error) return g.error;
  const meP = await g.DB.prepare("SELECT grade FROM profiles WHERE user_id = ?")
    .bind(g.me.id)
    .first<{ grade: number }>();
  const today = localDay();
  const start = weekStart(today);
  if (!meP)
    return {
      ok: true as const,
      grade: null,
      week: { start, today },
      rows: [],
      you: null,
      members: 0,
    };
  const rows =
    (
      await g.DB.prepare(
        `SELECT p.user_id, p.full_name, p.username, p.school, p.avatar_key, p.avatar_preset,
                COALESCE((SELECT SUM(x.xp) FROM xp_events x WHERE x.user_id = p.user_id AND x.created_at >= ?), 0) AS xp
           FROM profiles p JOIN users u ON u.id = p.user_id
          WHERE p.grade = ? AND u.status = 'active'`,
      )
        .bind(dayStartUtc(start), meP.grade)
        .all<{
          user_id: string;
          full_name: string;
          username: string;
          school: string | null;
          avatar_key: string | null;
          avatar_preset: string | null;
          xp: number;
        }>()
    ).results ?? [];
  const byId = new Map(rows.map((r) => [r.user_id, r]));
  const ranked = rankRows(rows.map((r) => ({ id: r.user_id, xp: Number(r.xp) })));
  const strip = (r: (typeof ranked)[number]) => {
    const p = byId.get(r.id)!;
    return {
      name: p.full_name,
      username: p.username,
      school: p.school ?? "",
      avatar: p.avatar_key
        ? { type: "upload" as const, v: p.avatar_key.slice(-12), u: p.username }
        : p.avatar_preset
          ? { type: "preset" as const, id: p.avatar_preset }
          : null,
      xp: r.xp,
      rank: r.rank,
      you: r.id === g.me.id,
    };
  };
  const mine = ranked.find((r) => r.id === g.me.id) ?? null;
  return {
    ok: true as const,
    grade: Number(meP.grade),
    week: { start, today },
    rows: ranked.slice(0, 50).map(strip),
    you: mine ? strip(mine) : null,
    members: ranked.length,
  };
});
