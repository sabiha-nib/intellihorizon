import { describe, expect, test } from "bun:test";

import {
  aliasProblem,
  pacing,
  rankRows,
  weekPlan,
  weekStart,
  type PlanChapter,
} from "../src/lib/learning/study";

describe("weekly study plan", () => {
  const ch = (
    id: string,
    subject: string,
    position: number,
    o: Partial<PlanChapter> = {},
  ): PlanChapter => ({
    id,
    title: id,
    subject,
    bookOrder: subject === "mathematics" ? 0 : 1,
    position,
    available: 0,
    opened: false,
    answers: 0,
    right: 0,
    ...o,
  });
  const chapters = [
    ch("m1", "mathematics", 1, { opened: true, answers: 5, right: 1, available: 10 }),
    ch("m2", "mathematics", 2, { opened: true, answers: 1, right: 1, available: 4 }),
    ch("m3", "mathematics", 3),
    ch("s1", "science", 1),
    ch("s2", "science", 2),
  ];
  test("revision first, then the weak chapter, then untested, then new chapters alternating subjects; within the daily minutes", () => {
    const r = weekPlan({
      today: "2026-12-08",
      minutesPerDay: 60,
      examDate: null,
      subjects: [],
      chapters,
      dueByDay: { "2026-12-08": 3 },
    });
    expect(r.days).toHaveLength(7);
    expect(r.days[0].tasks.map((t) => t.kind)).toEqual([
      "revise",
      "fix_weak",
      "check_untested",
      "study_new",
    ]);
    expect(r.days[0].tasks.at(-1)?.chapterId).toBe("m3");
    expect(r.days[0].minutes).toBeLessThanOrEqual(60);
    expect(r.days[1].tasks.map((t) => t.chapterId)).toEqual(["s1", "s2"]);
    expect(r.days.every((d) => d.minutes <= 60)).toBe(true);
  });
  test("only chosen subjects are planned", () => {
    const r = weekPlan({
      today: "2026-12-08",
      minutesPerDay: 120,
      examDate: null,
      subjects: ["science"],
      chapters,
      dueByDay: {},
    });
    expect(r.days.flatMap((d) => d.tasks).every((t) => t.subject === "science")).toBe(true);
  });
  test("with an exam close, covering unopened chapters comes before checking tested ones, and nothing is planned after the exam", () => {
    const r = weekPlan({
      today: "2026-12-08",
      minutesPerDay: 60,
      examDate: "2026-12-10",
      subjects: [],
      chapters,
      dueByDay: {},
    });
    expect(r.days).toHaveLength(3);
    expect(r.days[0].tasks.map((t) => t.kind)).toEqual(["fix_weak", "study_new", "study_new"]);
    expect(r.exam).toEqual({ daysLeft: 2, chaptersUnopened: 3, perWeek: 11 });
  });
});

describe("weekly leaderboard", () => {
  test("the week starts on Saturday", () => {
    expect(weekStart("2026-12-08")).toBe("2026-12-05"); // Tuesday -> Saturday
    expect(weekStart("2026-12-05")).toBe("2026-12-05");
    expect(weekStart("2026-12-11")).toBe("2026-12-05"); // Friday
  });
  test("equal XP shares a rank", () => {
    expect(rankRows([{ xp: 10 }, { xp: 30 }, { xp: 10 }, { xp: 5 }]).map((r) => r.rank)).toEqual([
      1, 2, 2, 4,
    ]);
  });
  test("an alias can't be the username or part of the real name", () => {
    expect(aliasProblem("rafi_it", "rafi_it", "Rafi Test")).toBe("identifying");
    expect(aliasProblem("RafiStar", "rf7", "Rafi Hasan")).toBe("identifying");
    expect(aliasProblem("Comet_42", "rafi_it", "Rafi Test")).toBeNull();
    expect(aliasProblem("ab", "x", "y")).toBe("length");
    expect(aliasProblem("কমেট", "x", "y")).toBe("characters");
  });
});

describe("model test pacing", () => {
  test("approximate time per answer from save times, slow questions and time left; unanswered counted", () => {
    const p = pacing({
      startedAt: "2026-12-08T10:00:00Z",
      submittedAt: "2026-12-08T10:06:00Z",
      limitSeconds: 450,
      order: ["a", "b", "c", "d", "e"],
      saves: [
        { questionId: "a", savedAt: "2026-12-08T10:01:00Z", answered: true },
        { questionId: "b", savedAt: "2026-12-08T10:05:00Z", answered: true },
        { questionId: "c", savedAt: "2026-12-08T10:05:30Z", answered: true },
        { questionId: "d", savedAt: "2026-12-08T10:05:40Z", answered: false },
      ],
    });
    expect(p.allowedPerQuestion).toBe(90);
    expect(p.answered).toBe(3);
    expect(p.unanswered).toBe(2);
    expect(p.averageSeconds).toBe(110);
    expect(p.slow).toEqual([{ position: 2, seconds: 240 }]);
    expect(p.ranOut).toBe(false);
    expect(p.secondsSpare).toBe(90);
  });
  test("running out of time is reported", () => {
    expect(
      pacing({
        startedAt: "2026-12-08T10:00:00Z",
        submittedAt: "2026-12-08T10:08:00Z",
        limitSeconds: 450,
        order: ["a"],
        saves: [],
      }).ranOut,
    ).toBe(true);
  });
});
