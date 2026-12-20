import { describe, expect, test } from "bun:test";
import { LEAGUES, leagueFor } from "../src/lib/learning/leagues";

describe("leagues", () => {
  test("tiers are in rising order from zero", () => {
    expect(LEAGUES[0].at).toBe(0);
    for (let i = 1; i < LEAGUES.length; i++) expect(LEAGUES[i].at).toBeGreaterThan(LEAGUES[i - 1].at);
  });
  test("boundaries belong to the higher tier", () => {
    expect(leagueFor(0).league.id).toBe("dawn");
    expect(leagueFor(99).league.id).toBe("dawn");
    expect(leagueFor(100).league.id).toBe("sunrise");
    expect(leagueFor(2999).league.id).toBe("twilight");
    expect(leagueFor(3000).league.id).toBe("starlight");
  });
  test("progress and distance to the next tier", () => {
    const l = leagueFor(200);
    expect(l.next?.id).toBe("daylight");
    expect(l.toNext).toBe(100);
    expect(l.progress).toBeCloseTo(0.5);
    expect(leagueFor(99999).progress).toBe(1);
    expect(leagueFor(99999).next).toBeNull();
  });
  test("bad input is treated as no XP", () => {
    expect(leagueFor(-5).xp).toBe(0);
    expect(leagueFor(Number.NaN).league.id).toBe("dawn");
  });
});
