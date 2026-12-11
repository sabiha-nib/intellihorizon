// Learner profile, adaptive difficulty, Bloom's Taxonomy and score measurement (all deterministic).
import { describe, expect, test } from "bun:test";

import { checkLinearWorking } from "../src/lib/tutor/algebra";
import { currentLevel, bloomActivity, bloomOf, compareScores, learnerProfile, nextBloom, nextDifficulty, topicProfile, wilson, type Evidence } from "../src/lib/learning/adaptive";

const at = (m: number) => new Date(Date.UTC(2026, 11, 1, 10, m)).toISOString();
const ev = (topic: string, results: (boolean | [boolean, Partial<Evidence>])[], start = 0): Evidence[] =>
  results.map((r, k) => { const [correct, extra] = Array.isArray(r) ? r : [r, {}]; return { topic, correct, difficulty: 2, at: at(start + k), ...extra }; });

describe("learner profile", () => {
  test("two answers are not enough to judge, whatever they were", () => {
    const p = topicProfile("t", ev("t", [false, false]));
    expect(p.confidence).toBe("insufficient"); expect(p.status).toBe("emerging");
    expect(learnerProfile(ev("t", [false, false])).weak).toEqual([]);
  });
  test("a secure status needs the lower confidence bound, not only the average", () => {
    expect(topicProfile("t", ev("t", [true, true, true])).status).not.toBe("secure"); // 3/3 has a wide interval
    expect(topicProfile("t", ev("t", Array(12).fill(true))).status).toBe("secure");
  });
  test("a correct answer after a hint counts half", () => {
    const withHints = topicProfile("t", ev("t", Array(6).fill([true, { hintUsed: true }])));
    const without = topicProfile("t", ev("t", Array(6).fill(true)));
    expect(withHints.estimate).toBeLessThan(without.estimate);
    expect(withHints.hintShare).toBe(1);
  });
  test("recurring misconceptions need at least two occurrences; trend compares the halves of the window", () => {
    const p = topicProfile("t", ev("t", [[false, { misconception: "sign_error" }], [false, { misconception: "sign_error" }], [false, { misconception: "unit" }], true, true, true, true, true]));
    expect(p.recurringMisconceptions).toEqual([{ code: "sign_error", times: 2 }]);
    expect(p.trend).toBe("improving");
  });
  test("only the last 20 answers count, so old struggles stop defining the student", () => {
    const old = ev("t", Array(30).fill(false), 0), recent = ev("t", Array(20).fill(true), 100);
    expect(topicProfile("t", [...old, ...recent]).accuracy).toBe(1);
  });
  test("wilson interval is inside 0..1 and narrows with evidence", () => {
    const a = wilson(3, 3), b = wilson(30, 30);
    expect(a.low).toBeGreaterThan(0.3); expect(a.high).toBe(1); expect(b.low).toBeGreaterThan(a.low);
  });
});

describe("adaptive difficulty", () => {
  test("moves one step up after sustained success without hints, and never above 3", () => {
    expect(nextDifficulty(2, ev("t", [true, true, true, true, true]))).toEqual({ difficulty: 3, reason: "sustained_success" });
    expect(nextDifficulty(3, ev("t", [true, true, true, true, true].map((c) => [c, { difficulty: 3 }] as [boolean, Partial<Evidence>]))).difficulty).toBe(3);
  });
  test("moves one step down on struggle or a repeated mistake, never below 1", () => {
    expect(nextDifficulty(2, ev("t", [false, false, true, false])).difficulty).toBe(1);
    expect(nextDifficulty(2, ev("t", [true, [false, { misconception: "m" }], true, [false, { misconception: "m" }]])).reason).toBe("repeated_mistake");
    expect(nextDifficulty(1, ev("t", [false, false, false], 0).map((e) => ({ ...e, difficulty: 1 }))).difficulty).toBe(1);
  });
  test("too little evidence: stay", () => { expect(nextDifficulty(2, ev("t", [true, true])).reason).toBe("not_enough_evidence"); });
  test("response time only holds back a step up; it never lowers difficulty; interruptions are ignored", () => {
    const fastAll = ev("t", [true, true, true, true, [false, { latencyMs: 20_000 }]].map((r) => (Array.isArray(r) ? r : [r, { latencyMs: 20_000 }])) as [boolean, Partial<Evidence>][]);
    expect(nextDifficulty(2, fastAll).difficulty).toBe(3);
    const slowWrong = ev("t", [[true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [false, { latencyMs: 90_000 }]]);
    expect(nextDifficulty(2, slowWrong)).toEqual({ difficulty: 2, reason: "hold_slow_and_wrong" });
    const interrupted = ev("t", [[true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [true, { latencyMs: 20_000 }], [false, { latencyMs: 3_600_000 }]]);
    expect(nextDifficulty(2, interrupted).difficulty).toBe(3);
    const slowButRight = ev("t", [[false, { latencyMs: 5_000 }], [false, { latencyMs: 5_000 }], [true, { latencyMs: 400_000 }]]);
    expect(nextDifficulty(2, slowButRight).reason).toBe("struggling"); // lowered for accuracy, not for time
  });
});

describe("Bloom's Taxonomy", () => {
  test("level of an item from creative-question levels and item types", () => {
    expect(bloomOf({ cqLevel: "application" })).toBe("apply");
    expect(bloomOf({ type: "numeric" })).toBe("apply");
    expect(bloomOf({ type: "mcq" })).toBe("remember");
  });
  test("each level has a concrete activity on an existing feature, in both languages", () => {
    for (const l of ["remember", "understand", "apply", "analyze", "evaluate", "create"] as const) {
      const a = bloomActivity(l, { title: "গতি" });
      expect(a.prompt.en).toContain("গতি"); expect(a.prompt.bn).toContain("গতি"); expect(a.feature.length).toBeGreaterThan(3);
    }
  });
  test("next level rises only after the current level is secure", () => {
    expect(nextBloom({ bloomReached: null, confidence: "low" })).toBe("remember");
    expect(nextBloom({ bloomReached: "understand", confidence: "moderate" })).toBe("apply");
    const p = topicProfile("t", ev("t", [[true, { bloom: "remember" }], [true, { bloom: "remember" }], [false, { bloom: "understand" }], [true, { bloom: "understand" }]]));
    expect(p.bloomReached).toBe("remember");
  });
});

describe("score measurement", () => {
  test("reports the observed change with an interval and never a causal claim", () => {
    const base = ev("t", [false, false, true, false, true, false], 0);
    const follow = ev("t", [true, true, true, false, true, true], 3 * 24 * 60);
    const c = compareScores("t", base, follow);
    expect(c.observedChange).toBeCloseTo(5 / 6 - 2 / 6, 5);
    expect(c.interval.low).toBeLessThan(c.observedChange); expect(c.interval.high).toBeGreaterThan(c.observedChange);
    expect(c.comparable).toBe(true); expect(c.claim).toBe("observed_change_only"); expect(c.disclaimer).toContain("does not show");
  });
  test("flags sets that can't be compared: too few items, different difficulty, too close in time", () => {
    const c = compareScores("t", ev("t", [true, false]), ev("t", [true, true].map((x) => [x, { difficulty: 3 }] as [boolean, Partial<Evidence>]), 5));
    expect(c.comparable).toBe(false);
    expect(c.reasons).toEqual(expect.arrayContaining(["fewer_than_5_items", "difficulty_differs", "less_than_a_day_apart"]));
  });
});

describe("current level and exact algebra checking", () => {
  test("the current level is the difficulty the student has been answering at", () => {
    expect(currentLevel([])).toBe(2);
    expect(currentLevel(ev("t", [true, false, true]).map((e) => ({ ...e, difficulty: 1 })))).toBe(1);
  });
  test("linear steps are checked by their solution; the first wrong step is found; non-linear work is left unchecked", () => {
    expect(checkLinearWorking("2x + 3 = 11\n2x = 8\nx = 5")?.firstWrong).toBe(2);
    expect(checkLinearWorking("3(x - 2) = 2x + 1\n3x - 6 = 2x + 1\nx = 7")?.firstWrong).toBeNull();
    expect(checkLinearWorking("x/2 + 1 = 4\nx/2 = 3\nx = 6")?.firstWrong).toBeNull();
    expect(checkLinearWorking("২x + ৩ = ১১\n২x = ৮\nx = ৪")?.firstWrong).toBeNull();
    expect(checkLinearWorking("x^2 = 4\nx = 2")).toBeNull();
    expect(checkLinearWorking("x + y = 3\nx = 1")).toBeNull();
  });
});
