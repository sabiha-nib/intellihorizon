import { describe, expect, test } from "bun:test";
import { beatenRecords, bestAccuracy, nextTier, trophyTier } from "../src/lib/learning/trophies";
import { focusDone } from "../src/lib/learning/focus";

describe("trophy shelf", () => {
  test("tiers from completed chapters", () => {
    expect(trophyTier(0, 10)).toBe("none");
    expect(trophyTier(1, 10)).toBe("bronze");
    expect(trophyTier(5, 10)).toBe("silver");
    expect(trophyTier(10, 10)).toBe("gold");
    expect(trophyTier(3, 0)).toBe("none");
  });
  test("what the next tier needs", () => {
    expect(nextTier(0, 11)).toEqual({ tier: "bronze", chapters: 1 });
    expect(nextTier(2, 11)).toEqual({ tier: "silver", chapters: 4 });
    expect(nextTier(6, 11)).toEqual({ tier: "gold", chapters: 5 });
    expect(nextTier(11, 11)).toBeNull();
  });
});

describe("hall of records", () => {
  test("accuracy counts only days with at least 5 answers", () => {
    expect(bestAccuracy([{ answered: 2, correct: 2 }, { answered: 10, correct: 8 }, { answered: 5, correct: 3 }])).toBe(80);
    expect(bestAccuracy([{ answered: 3, correct: 3 }])).toBe(0);
  });
  test("a record is beaten only when it existed before and went up", () => {
    const prev = { bestXpDay: 40, mostAnswersDay: 10, bestStreak: 0, bestAccuracy: 70 };
    expect(beatenRecords(null, prev)).toEqual([]);
    expect(beatenRecords(prev, { bestXpDay: 55, mostAnswersDay: 10, bestStreak: 2, bestAccuracy: 70 })).toEqual(["bestXpDay"]);
  });
});

describe("focus timer", () => {
  test("a session counts once the full time has passed", () => {
    expect(focusDone(1000, 25, 1000 + 25 * 60_000)).toBe(true);
    expect(focusDone(1000, 25, 1000 + 24 * 60_000)).toBe(false);
  });
});
