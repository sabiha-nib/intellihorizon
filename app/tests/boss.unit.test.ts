import { describe, expect, test } from "bun:test";

import { BOSS_MAX_HP, bossFor, bossHp, bossOutcome, bossRecords, bossSize, bossStars } from "../src/lib/learning/boss";

describe("boss battles", () => {
  test("size: hp + 2 questions, capped, none for small chapters", () => {
    expect(bossSize(22)).toBe(BOSS_MAX_HP + 2);
    expect(bossSize(6)).toBe(6);
    expect(bossHp(6)).toBe(4);
    expect(bossSize(5)).toBe(5);
    expect(bossSize(4)).toBe(0);
  });
  test("replay: a win, a loss on the third mistake, and answers after the end don't count", () => {
    expect(bossOutcome([1, 1, 0, 1], 3)).toMatchObject({ hits: 3, hearts: 2, won: true, over: true, counted: 4 });
    expect(bossOutcome([0, 1, 0, 0, 1, 1], 3)).toMatchObject({ hits: 1, hearts: 0, won: false, over: true, counted: 4 });
    expect(bossOutcome([1, 1, 1, 1, 0], 3)).toMatchObject({ hits: 3, counted: 3 });
    expect(bossOutcome([1], 3)).toMatchObject({ won: false, over: false });
  });
  test("stars by hearts left", () => {
    expect(bossStars({ won: true, hearts: 3 })).toBe(3);
    expect(bossStars({ won: true, hearts: 1 })).toBe(1);
    expect(bossStars({ won: false, hearts: 2 })).toBe(0);
  });
  test("each chapter always gets the same boss", () => {
    expect(bossFor("abc").en).toBe(bossFor("abc").en);
    expect(new Set(["a1", "b2", "c3", "d4", "e5", "f6", "g7", "h8"].map((c) => bossFor(c).en)).size).toBeGreaterThan(2);
  });
  test("records: wins, best stars, first win", () => {
    const r = bossRecords([
      { chapterId: "c", won: false, stars: 0, at: "2026-12-01" },
      { chapterId: "c", won: true, stars: 1, at: "2026-12-02" },
      { chapterId: "c", won: true, stars: 3, at: "2026-12-03" },
    ]).get("c")!;
    expect(r).toEqual({ wins: 2, tries: 3, stars: 3, firstWin: "2026-12-02" });
  });
});
