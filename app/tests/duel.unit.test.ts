import { describe, expect, test } from "bun:test";

import { duelMark, duelOrigin, duelOutcome, duelRecord } from "../src/lib/learning/rush";

describe("candy duels", () => {
  test("a duel round is marked with the round it answers, and only duel marks read back", () => {
    const id = "6f1c1c3e-1111-4a2b-9c3d-0123456789ab";
    expect(duelOrigin(duelMark(id))).toBe(id);
    expect(duelOrigin("boss")).toBeNull();
    expect(duelOrigin("2026-12-24")).toBeNull();
    expect(duelOrigin(null)).toBeNull();
  });
  test("outcome from my side, and a record over several duels", () => {
    expect(duelOutcome(12, 9)).toBe("win");
    expect(duelOutcome(3, 9)).toBe("lose");
    expect(duelOutcome(7, 7)).toBe("tie");
    expect(duelRecord([{ outcome: "win" }, { outcome: "win" }, { outcome: "tie" }, { outcome: "lose" }])).toEqual({ wins: 2, losses: 1, ties: 1 });
  });
});
