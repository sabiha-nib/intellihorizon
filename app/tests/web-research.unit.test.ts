import { describe, expect, test } from "bun:test";
import { webResearch, webResearchEnabled } from "../src/lib/ai/web-research.server";

const env = { GEMINI_API_KEY: "test-not-a-secret", GEMINI_MODEL: "gemini-test" };
const reply = (body: unknown, ok = true) => (async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 })) as unknown as typeof fetch;

describe("web research", () => {
  test("on with free Gemini, off without Gemini, off on a paid tier unless forced, off when switched off", () => {
    expect(webResearchEnabled(env)).toBe(true);
    expect(webResearchEnabled({})).toBe(false);
    expect(webResearchEnabled({ ...env, GEMINI_TIER: "paid" })).toBe(false);
    expect(webResearchEnabled({ ...env, GEMINI_TIER: "paid", TUTOR_WEB_RESEARCH: "on" })).toBe(true);
    expect(webResearchEnabled({ ...env, TUTOR_WEB_RESEARCH: "off" })).toBe(false);
  });

  test("returns notes and up to five unique https links from the search grounding", async () => {
    const chunks = [
      { web: { uri: "https://a.example/1", title: "a.example" } },
      { web: { uri: "https://a.example/1", title: "dup" } },
      { web: { uri: "http://insecure.example", title: "no" } },
      ...[2, 3, 4, 5, 6, 7].map((n) => ({ web: { uri: `https://b.example/${n}`, title: `b${n}` } })),
    ];
    const r = await webResearch(env, { question: "What is photosynthesis?", grade: 7, lang: "en" }, reply({ candidates: [{ content: { parts: [{ text: "Plants make food from light." }] }, groundingMetadata: { groundingChunks: chunks } }] }));
    expect(r?.notes).toBe("Plants make food from light.");
    expect(r?.links.length).toBe(5);
    expect(r?.links[0]).toEqual({ title: "a.example", url: "https://a.example/1" });
    expect(r?.links.every((l) => l.url.startsWith("https://"))).toBe(true);
  });

  test("no research without grounding links, for NONE, or on an error", async () => {
    expect(await webResearch(env, { question: "q", grade: 7, lang: "en" }, reply({ candidates: [{ content: { parts: [{ text: "Notes" }] } }] }))).toBeNull();
    expect(await webResearch(env, { question: "hi", grade: 7, lang: "en" }, reply({ candidates: [{ content: { parts: [{ text: "NONE" }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://x.example" } }] } }] }))).toBeNull();
    expect(await webResearch(env, { question: "q", grade: 7, lang: "en" }, reply({}, false))).toBeNull();
    expect(await webResearch(env, { question: "q", grade: 7, lang: "en", deadlineAt: Date.now() + 5000 }, reply({}))).toBeNull();
  });
});

import { researchModel } from "../src/lib/ai/web-research.server";
import { failingLately, rankByHealth } from "../src/lib/ai/health";

describe("routing around a slow model", () => {
  test("web research uses a lite Gemini model unless one is named", () => {
    expect(researchModel({}, "gemini-3.6-flash", ["gemini-3.5-flash-lite", "gemini-3.8-flash"])).toBe("gemini-3.5-flash-lite");
    expect(researchModel({}, "gemini-3.6-flash", [])).toBe("gemini-3.6-flash");
    expect(researchModel({ TUTOR_WEB_RESEARCH_MODEL: "gemini-x" }, "gemini-3.6-flash", ["a-lite"])).toBe("gemini-x");
  });

  test("a model that hung on its last two calls, an hour apart, is tried after the others", () => {
    const now = Date.parse("2026-12-20T12:00:00Z");
    const at = (min: number) => new Date(now - min * 60_000).toISOString();
    const rows = [
      { provider: "gemini", model: "main", status: "timeout", latency_ms: 12000, created_at: at(50) },
      { provider: "gemini", model: "main", status: "timeout", latency_ms: 12000, created_at: at(120) },
      { provider: "gemini", model: "lite", status: "ok", latency_ms: 2500, created_at: at(50) },
    ];
    expect(failingLately(rows, "gemini", "main", now)).toBe(true);
    expect(failingLately(rows, "gemini", "lite", now)).toBe(false);
    const tries = [{ id: "gemini", model: "main" }, { id: "gemini", model: "lite" }];
    expect(rankByHealth(tries, rows, now).map((t) => t.model)).toEqual(["lite", "main"]);
    // One success puts it back in front.
    const healed = [{ provider: "gemini", model: "main", status: "ok", latency_ms: 9000, created_at: at(10) }, ...rows];
    expect(rankByHealth(tries, healed, now).map((t) => t.model)).toEqual(["main", "lite"]);
    // Failures older than six hours are forgotten.
    const old = rows.map((r) => ({ ...r, created_at: new Date(Date.parse(r.created_at) - 7 * 3600_000).toISOString() }));
    expect(failingLately(old, "gemini", "main", now)).toBe(false);
  });
});
