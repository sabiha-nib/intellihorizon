import { describe, expect, test } from "bun:test";

import { EARN_EVERY, MAX_FREEZES, freezesHeld, freezesToEarn, legacyRestDays, nextFreezeIn, planFreezes } from "../src/lib/learning/freeze";
import { streakInfo } from "../src/lib/learning/rules";

const run = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));

describe("streak freezes", () => {
  test("held is earned minus used, never above the cap or below zero", () => {
    expect(freezesHeld(1, 0)).toBe(1);
    expect(freezesHeld(5, 1)).toBe(MAX_FREEZES);
    expect(freezesHeld(1, 3)).toBe(0);
  });

  test("covers a missed yesterday, not today", () => {
    expect(planFreezes(["2026-12-18", "2026-12-19", "2026-12-20"], [], "2026-12-22", 1)).toEqual(["2026-12-21"]);
    // Learned yesterday: nothing to cover.
    expect(planFreezes(["2026-12-20", "2026-12-21"], [], "2026-12-22", 2)).toEqual([]);
  });

  test("covers two missed days only with two freezes, and keeps them when they can't save the streak", () => {
    const days = ["2026-12-18", "2026-12-19"];
    expect(planFreezes(days, [], "2026-12-22", 2)).toEqual(["2026-12-20", "2026-12-21"]);
    expect(planFreezes(days, [], "2026-12-22", 1)).toEqual([]);
    expect(planFreezes(run("2026-12-01", 5), [], "2026-12-22", 2)).toEqual([]);
  });

  test("continues from days already frozen, and needs a streak to save", () => {
    expect(planFreezes(["2026-12-19"], ["2026-12-20"], "2026-12-22", 1)).toEqual(["2026-12-21"]);
    expect(planFreezes([], [], "2026-12-22", 2)).toEqual([]);
    expect(planFreezes(["2026-12-19"], [], "2026-12-22", 0)).toEqual([]);
  });

  test("after freezes are used the streak is unbroken and the count unchanged", () => {
    const days = run("2026-12-15", 5); // 15..19
    const used = planFreezes(days, [], "2026-12-22", 2); // 20, 21
    expect(streakInfo(days, "2026-12-22", used)).toMatchObject({ current: 5, frozenUsed: 2, activeToday: false });
    expect(streakInfo([...days, "2026-12-22"], "2026-12-22", used).current).toBe(6);
  });

  test("earns one per 7 learning days of the current streak, only while there is room", () => {
    const days = run("2026-12-01", 14);
    expect(freezesToEarn(days, [], "2026-12-14", 0, new Set())).toEqual(["streak:2026-12-01:1", "streak:2026-12-01:2"]);
    expect(freezesToEarn(days, [], "2026-12-14", 1, new Set())).toEqual(["streak:2026-12-01:1"]);
    expect(freezesToEarn(days, [], "2026-12-14", 1, new Set(["streak:2026-12-01:1"]))).toEqual(["streak:2026-12-01:2"]);
    expect(freezesToEarn(days, [], "2026-12-14", MAX_FREEZES, new Set())).toEqual([]);
    expect(freezesToEarn(run("2026-12-01", EARN_EVERY - 1), [], "2026-12-06", 0, new Set())).toEqual([]);
  });

  test("frozen days don't count towards earning", () => {
    const days = [...run("2026-12-01", 3), ...run("2026-12-05", 3)]; // 6 learning days around a frozen 4th
    expect(freezesToEarn(days, ["2026-12-04"], "2026-12-07", 0, new Set())).toEqual([]);
  });

  test("days to the next freeze", () => {
    expect(nextFreezeIn(3, 0)).toBe(4);
    expect(nextFreezeIn(7, 1)).toBe(7);
    expect(nextFreezeIn(9, MAX_FREEZES)).toBe(0);
  });

  test("the old rest-day rule is kept as frozen days, so existing streaks hold", () => {
    const days = ["2026-10-22", "2026-10-23", "2026-10-25", "2026-10-26"];
    const legacy = legacyRestDays(days);
    expect(legacy).toEqual(["2026-10-24"]);
    expect(streakInfo(days, "2026-10-26", legacy).current).toBe(4);
    // One per seven learning days: a second gap soon after isn't bridged.
    expect(legacyRestDays(["2026-10-20", "2026-10-22", "2026-10-24"])).toEqual(["2026-10-21"]);
  });
});
