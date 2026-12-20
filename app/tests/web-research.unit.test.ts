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
