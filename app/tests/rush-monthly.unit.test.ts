import { describe, expect, test } from "bun:test";

import { MONTH_GOAL, monthChallenge, monthlyChallenges } from "../src/lib/learning/monthly";
import { RUSH_LATENCY_SEC, RUSH_SECONDS, rushCombo, rushScore, rushSummary, rushTitle } from "../src/lib/learning/rush";

const at = (start: string, s: number) => new Date(Date.parse(start) + s * 1000).toISOString();
const days = (month: string, n: number, from = 1) => Array.from({ length: n }, (_, i) => `${month}-${String(from + i).padStart(2, "0")}`);

describe("candy rush", () => {
  const start = "2026-12-22T10:00:00.000Z";
  test("counts right answers recorded inside the round only", () => {
    const a = [
      { correct: 1, created_at: at(start, 5) },
      { correct: 0, created_at: at(start, 10) },
      { correct: 1, created_at: at(start, RUSH_SECONDS + RUSH_LATENCY_SEC - 1) },
      { correct: 1, created_at: at(start, RUSH_SECONDS + RUSH_LATENCY_SEC + 5) }, // too late
    ];
    expect(rushScore(start, a)).toEqual({ score: 2, answered: 3 });
    expect(rushScore(start, [])).toEqual({ score: 0, answered: 0 });
  });
  test("best leaves out the round just played, so a new best can be told", () => {
    const plays = [
      { id: "a", startedAt: "2026-12-20T10:00:00Z", score: 7, answered: 9 },
      { id: "b", startedAt: "2026-12-21T10:00:00Z", score: 11, answered: 14 },
      { id: "c", startedAt: "2026-12-22T10:00:00Z", score: 12, answered: 13 },
    ];
    expect(rushSummary(plays).best).toBe(12);
    expect(rushSummary(plays, "c").best).toBe(11);
    expect(rushSummary(plays).recent[0].id).toBe("c");
    expect(rushSummary([]).best).toBe(0);
  });
  test("titles and combos", () => {
    expect(rushTitle(0).en).toBe("Sugar cube");
    expect(rushTitle(10).en).toBe("Gumdrop gale");
    expect(rushTitle(31).en).toBe("Sugar storm");
    expect(rushCombo([true, false, true, true, true])).toBe(3);
    expect(rushCombo([true, false])).toBe(0);
  });
});

describe("monthly challenges", () => {
  test("a month is won on its 15th learning day", () => {
    const c = monthChallenge(days("2026-11", 16), "2026-11");
    expect(c).toMatchObject({ done: 16, earned: true, earnedOn: `2026-11-${MONTH_GOAL}` });
    expect(monthChallenge(days("2026-11", 14), "2026-11").earned).toBe(false);
  });
  test("this month: days left (today included) and whether it can still be won", () => {
    const m = monthlyChallenges(days("2026-12", 5), "2026-12-22");
    expect(m.current).toMatchObject({ month: "2026-12", done: 5, daysLeft: 10, reachable: true });
    expect(monthlyChallenges(days("2026-12", 2), "2026-12-22").current.reachable).toBe(false);
    // Learned today already: today can't count twice.
    expect(monthlyChallenges([...days("2026-12", 5), "2026-12-22"], "2026-12-22").current).toMatchObject({ done: 6, reachable: true });
  });
  test("the collection runs from the first learning month to now, newest first", () => {
    const m = monthlyChallenges([...days("2026-10", 15), ...days("2026-11", 3)], "2026-12-05");
    expect(m.collection.map((c) => [c.month, c.earned])).toEqual([["2026-12", false], ["2026-11", false], ["2026-10", true]]);
    expect(m.earnedCount).toBe(1);
    expect(monthlyChallenges([], "2026-12-05").collection.map((c) => c.month)).toEqual(["2026-12"]);
    // Across a year boundary.
    expect(monthlyChallenges(days("2026-12", 1), "2027-01-02").collection.map((c) => c.month)).toEqual(["2027-01", "2026-12"]);
  });
});
