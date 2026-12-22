import { describe, expect, test } from "bun:test";
import { isHat, isOutfit, newlyUnlocked, unlockedAt } from "../src/lib/learning/outfits";
import { weekSweets } from "../src/lib/learning/week";

describe("Mishti's wardrobe", () => {
  test("level 1 has the starter outfits; higher levels add more", () => {
    expect(unlockedAt(1)).toEqual(["none", "bow"]);
    expect(unlockedAt(4)).toContain("cap");
    expect(unlockedAt(4)).not.toContain("crown");
    expect(unlockedAt(6).length).toBe(8);
  });
  test("a level-up lists what it unlocked", () => {
    expect(newlyUnlocked(1, 2).map((o) => o.id)).toEqual(["flower", "glasses"]);
    expect(newlyUnlocked(3, 3)).toEqual([]);
  });
  test("only known outfits are accepted; hats move the antenna", () => {
    expect(isOutfit("crown")).toBe(true);
    expect(isOutfit("rocket")).toBe(false);
    expect(isHat("crown")).toBe(true);
    expect(isHat("glasses")).toBe(false);
  });
});

describe("week in sweets", () => {
  test("seven days ending today, missing days are zero, with totals and the best day", () => {
    const w = weekSweets([{ day: "2026-12-20", xp: 30 }, { day: "2026-12-22", xp: 12 }, { day: "2026-12-12", xp: 40 }], "2026-12-22");
    expect(w.days.map((d) => d.day)).toEqual(["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(w.days.map((d) => d.xp)).toEqual([0, 0, 0, 0, 30, 0, 12]);
    expect(w.total).toBe(42);
    expect(w.lastWeek).toBe(40);
    expect(w.best?.day).toBe("2026-12-20");
    expect(w.activeDays).toBe(2);
  });
  test("an empty week has no best day", () => {
    expect(weekSweets([], "2026-12-22").best).toBeNull();
  });
});
