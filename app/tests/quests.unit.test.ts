import { describe, expect, test } from "bun:test";

import { questsFor, shiftDay, weekStart, weekTotals, weeklyQuests } from "../src/lib/learning/quests";

const ALL = { rush: true, boss: true };

describe("weekly quests", () => {
  test("weeks start on Saturday (Bangladesh week)", () => {
    expect(weekStart("2026-12-24")).toBe("2026-12-19"); // Thu -> Sat
    expect(weekStart("2026-12-19")).toBe("2026-12-19"); // Sat
    expect(weekStart("2026-12-25")).toBe("2026-12-19"); // Fri
    expect(weekStart("2026-12-26")).toBe("2026-12-26"); // next Sat
  });
  test("four quests: two fixed, two rotating, the same for a whole week, changing between weeks", () => {
    const a = questsFor("2026-12-19", ALL).map((q) => q.id);
    expect(a.length).toBe(4);
    expect(a.slice(0, 2)).toEqual(["days", "answers"]);
    expect(new Set(a).size).toBe(4);
    const weeks = Array.from({ length: 6 }, (_, i) => questsFor(shiftDay("2026-12-19", 7 * i), ALL).slice(2).map((q) => q.id).join());
    expect(new Set(weeks).size).toBeGreaterThan(2);
  });
  test("quests for features a student can't use are left out", () => {
    for (let i = 0; i < 12; i++) {
      const ids = questsFor(shiftDay("2026-12-19", 7 * i), { rush: false, boss: false }).map((q) => q.id);
      expect(ids.some((x) => x === "rush" || x === "rush10" || x === "boss")).toBe(false);
      expect(new Set(ids).size).toBe(4);
    }
  });
  test("totals only count the week's seven days", () => {
    const t = weekTotals([
      { day: "2026-12-18", answers: 50 }, // Friday before
      { day: "2026-12-19", answers: 10, correct: 7, xp: 40 },
      { day: "2026-12-21", sessions: 1, rush: 2, rushBest: 11 },
      { day: "2026-12-25", answers: 5, boss: 1 },
      { day: "2026-12-26", answers: 99 }, // next week
    ], "2026-12-19");
    expect(t).toEqual({ days: 3, answers: 15, correct: 7, xp: 40, sessions: 1, rush: 2, rush10: 1, boss: 1 });
  });
  test("crowns for complete weeks, days left including today", () => {
    const full = (week: string) => Array.from({ length: 4 }, (_, i) => ({ day: shiftDay(week, i), answers: 10, correct: 10, xp: 60, sessions: 1, rush: 1, rushBest: 12, boss: 1 }));
    const rows = [...full("2026-12-05"), ...full("2026-12-19")];
    const w = weeklyQuests(rows, "2026-12-24", ALL);
    expect(w.complete).toBe(true);
    expect(w.daysLeft).toBe(2);
    expect(w.past.at(-1)).toMatchObject({ week: "2026-12-12", complete: false });
    expect(w.past.at(-2)).toMatchObject({ week: "2026-12-05", complete: true });
    expect(w.crowns).toBe(2);
    expect(weeklyQuests([], "2026-12-19", ALL)).toMatchObject({ done: 0, complete: false, daysLeft: 7, crowns: 0 });
  });
});
