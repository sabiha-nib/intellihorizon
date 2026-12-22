import { describe, expect, test } from "bun:test";
import { jarFill, newRewards } from "../src/lib/learning/rewards";

describe("reward moments", () => {
  test("first visit shows nothing", () => {
    expect(newRewards(null, { level: 3, badges: ["a", "b"] })).toEqual([]);
  });
  test("a level up and a new badge, level first", () => {
    expect(newRewards({ level: 1, badges: ["a"] }, { level: 2, badges: ["a", "b"] })).toEqual([
      { kind: "level", level: 2 },
      { kind: "badge", id: "b" },
    ]);
  });
  test("no change, no reward; never a reward for going down", () => {
    expect(newRewards({ level: 2, badges: ["a"] }, { level: 2, badges: ["a"] })).toEqual([]);
    expect(newRewards({ level: 3, badges: ["a", "b"] }, { level: 2, badges: ["a"] })).toEqual([]);
  });
  test("candy jar fills to the daily target and stops there", () => {
    expect(jarFill(0)).toMatchObject({ fill: 0, full: false, left: 50 });
    expect(jarFill(25)).toMatchObject({ fill: 0.5, left: 25 });
    expect(jarFill(80)).toMatchObject({ fill: 1, full: true, left: 0, xp: 80 });
  });
});
