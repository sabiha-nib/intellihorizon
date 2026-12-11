// Study planning, the weekly leaderboard and model-test pacing: pure functions over a student's own stored records,
// so every result can be traced to the answers behind it and unit-tested. Nothing here invents a score.

/* ─────────── Weekly study plan ─────────── */

export type PlanChapter = {
  id: string;
  title: string;
  subject: string;
  bookOrder: number;
  position: number;
  available: number;
  opened: boolean;
  answers: number;
  right: number;
};
export type PlanTask = {
  kind: "revise" | "fix_weak" | "check_untested" | "study_new";
  chapterId: string | null;
  title: string;
  subject: string | null;
  minutes: number;
  reason: string;
};
export type PlanDay = { date: string; minutes: number; tasks: PlanTask[] };

const MIN_TASK = 10;
export const TASK_MINUTES = {
  revise_per_item: 2,
  revise_max: 20,
  fix_weak: 15,
  check_untested: 15,
  study_new: 20,
} as const;

const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);

/**
 * Seven days of tasks within the student's daily minutes, only from chapters of their own class and version, ordered by
 * evidence: revision that is due, then chapters answered mostly wrong, then opened chapters hardly tested, then the next
 * unopened chapter of each chosen subject in book order. With an exam date close, covering unopened chapters comes
 * before checking tested ones. Rebuilt from the record every time, so it adapts as answers come in.
 */
export function weekPlan(input: {
  today: string;
  minutesPerDay: number;
  examDate: string | null;
  subjects: string[];
  chapters: PlanChapter[];
  dueByDay: Record<string, number>;
}): {
  days: PlanDay[];
  exam: { daysLeft: number; chaptersUnopened: number; perWeek: number } | null;
} {
  const chosen = input.subjects.length ? new Set(input.subjects) : null;
  const inScope = input.chapters.filter((c) => !chosen || chosen.has(c.subject));
  const weak = inScope
    .filter((c) => c.answers >= 3 && c.right / c.answers < 0.6)
    .sort((a, b) => a.right / a.answers - b.right / b.answers);
  const untested = inScope.filter((c) => c.opened && c.available > 0 && c.answers < 3);
  // Next unopened chapters, alternating subjects so one subject doesn't take the whole week.
  const bySubject = new Map<string, PlanChapter[]>();
  for (const c of [...inScope]
    .filter((c) => !c.opened)
    .sort((a, b) => a.bookOrder - b.bookOrder || a.position - b.position))
    bySubject.set(c.subject, [...(bySubject.get(c.subject) ?? []), c]);
  const fresh: PlanChapter[] = [];
  for (let i = 0; [...bySubject.values()].some((l) => l.length > i); i++)
    for (const l of bySubject.values()) if (l[i]) fresh.push(l[i]);
  const daysLeft = input.examDate ? daysBetween(input.today, input.examDate) : null;
  const examSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;
  const queue: PlanTask[] = [
    ...weak.map((c) => ({
      kind: "fix_weak" as const,
      chapterId: c.id,
      title: c.title,
      subject: c.subject,
      minutes: TASK_MINUTES.fix_weak,
      reason: `weak:${c.right}:${c.answers}`,
    })),
    ...(examSoon
      ? []
      : untested.map((c) => ({
          kind: "check_untested" as const,
          chapterId: c.id,
          title: c.title,
          subject: c.subject,
          minutes: TASK_MINUTES.check_untested,
          reason: `untested:${c.answers}`,
        }))),
    ...fresh.map((c) => ({
      kind: "study_new" as const,
      chapterId: c.id,
      title: c.title,
      subject: c.subject,
      minutes: TASK_MINUTES.study_new,
      reason: "next_in_book",
    })),
    ...(examSoon
      ? untested.map((c) => ({
          kind: "check_untested" as const,
          chapterId: c.id,
          title: c.title,
          subject: c.subject,
          minutes: TASK_MINUTES.check_untested,
          reason: `untested:${c.answers}`,
        }))
      : []),
  ];
  const days: PlanDay[] = [];
  for (let d = 0; d < 7; d++) {
    const date = addDays(input.today, d);
    if (daysLeft !== null && d > daysLeft) break; // nothing planned after the exam
    let left = input.minutesPerDay;
    const tasks: PlanTask[] = [];
    const due = input.dueByDay[date] ?? 0;
    if (due > 0) {
      const m = Math.min(TASK_MINUTES.revise_max, Math.max(5, due * TASK_MINUTES.revise_per_item));
      tasks.push({
        kind: "revise",
        chapterId: null,
        title: "",
        subject: null,
        minutes: Math.min(m, left),
        reason: `due:${due}`,
      });
      left -= Math.min(m, left);
    }
    while (queue.length && left >= MIN_TASK && left >= queue[0].minutes - 5) {
      const t = queue.shift()!;
      const m = Math.min(t.minutes, left);
      tasks.push({ ...t, minutes: m });
      left -= m;
    }
    days.push({ date, minutes: input.minutesPerDay - left, tasks });
  }
  const unopened = inScope.filter((c) => !c.opened).length;
  return {
    days,
    exam:
      daysLeft !== null && daysLeft >= 0
        ? {
            daysLeft,
            chaptersUnopened: unopened,
            perWeek: daysLeft === 0 ? unopened : Math.ceil((unopened * 7) / Math.max(1, daysLeft)),
          }
        : null,
  };
}

/* ─────────── Weekly leaderboard ─────────── */

/** The Dhaka-time week (Saturday to Friday, as the Bangladeshi school week starts) containing a local day. */
export function weekStart(day: string): string {
  const dow = new Date(day + "T00:00:00Z").getUTCDay(); // 0 Sun … 6 Sat
  return addDays(day, -((dow + 1) % 7));
}

/** Rank by XP, ties share a rank (1, 2, 2, 4). Earlier joiners don't get an edge. */
export function rankRows<T extends { xp: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.xp - a.xp);
  let rank = 0,
    prev = Number.NaN;
  return sorted.map((r, i) => {
    if (r.xp !== prev) {
      rank = i + 1;
      prev = r.xp;
    }
    return { ...r, rank };
  });
}

/** A public alias: 3–16 letters, digits or underscores, and never the student's username or any part of their name. */
export function aliasProblem(
  alias: string,
  username: string,
  fullName: string,
): "length" | "characters" | "identifying" | null {
  const a = alias.trim();
  if (a.length < 3 || a.length > 16) return "length";
  if (!/^[A-Za-z0-9_]+$/.test(a)) return "characters";
  const low = a.toLowerCase();
  const parts = [username, ...fullName.split(/\s+/)]
    .map((x) => x.toLowerCase())
    .filter((x) => x.length >= 3);
  if (parts.some((p) => low.includes(p) || p.includes(low))) return "identifying";
  return null;
}

/* ─────────── Model test: how the time was used ─────────── */

export type Pacing = {
  allowedPerQuestion: number;
  usedSeconds: number;
  limitSeconds: number;
  answered: number;
  unanswered: number;
  /** Approximate seconds per answered question: the gap between consecutive saved answers. */
  averageSeconds: number | null;
  slow: { position: number; seconds: number }[];
  ranOut: boolean;
  secondsSpare: number;
};

/**
 * How time was spent in a timed exam, from when each answer was last saved (exact per-question time isn't measured, so
 * every figure is an approximation and is labelled as one). A question counts as slow above twice the allowance.
 */
export function pacing(input: {
  startedAt: string;
  submittedAt: string;
  limitSeconds: number;
  order: string[];
  saves: { questionId: string; savedAt: string; answered: boolean }[];
}): Pacing {
  const allowed = input.order.length ? input.limitSeconds / input.order.length : 0;
  const answered = input.saves
    .filter((s) => s.answered)
    .sort((a, b) => Date.parse(a.savedAt) - Date.parse(b.savedAt));
  let prev = Date.parse(input.startedAt);
  const gaps: { questionId: string; seconds: number }[] = [];
  for (const s of answered) {
    const t = Date.parse(s.savedAt);
    gaps.push({ questionId: s.questionId, seconds: Math.max(0, Math.round((t - prev) / 1000)) });
    prev = t;
  }
  const used = Math.max(
    0,
    Math.round((Date.parse(input.submittedAt) - Date.parse(input.startedAt)) / 1000),
  );
  return {
    allowedPerQuestion: Math.round(allowed),
    usedSeconds: used,
    limitSeconds: input.limitSeconds,
    answered: answered.length,
    unanswered: input.order.length - answered.length,
    averageSeconds: gaps.length
      ? Math.round(gaps.reduce((s, g) => s + g.seconds, 0) / gaps.length)
      : null,
    slow: gaps
      .filter((g) => g.seconds > 2 * allowed)
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 3)
      .map((g) => ({ position: input.order.indexOf(g.questionId) + 1, seconds: g.seconds })),
    ranOut: used >= input.limitSeconds,
    secondsSpare: Math.max(0, input.limitSeconds - used),
  };
}
