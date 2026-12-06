import { describe, expect, test } from "bun:test";

import { embed, embedConfig } from "../src/lib/ai/provider";
import { chapterMatch, definesTerm, exerciseBlock, lessonHeading, phraseMatch } from "../src/lib/curriculum/retrieval.server";
import { statements } from "../scripts/content/apply-sql-pg";

describe("retrieval ranking signals", () => {
  test("chapter titles that name the topic count", () => {
    expect(chapterMatch("The Tense", ["tense"])).toBe(1);
    expect(chapterMatch("Voice", ["tense"])).toBe(0);
    expect(chapterMatch("উদ্ভিদ ও প্রাণীর কোষীয় সংগঠন", ["কোষীয়"])).toBe(1);
  });
  test("a definition of the asked term is recognised, a passing mention is not", () => {
    expect(definesTerm("A noun is a word used to refer to people, animals and things.", ["noun"])).toBe(1);
    expect(definesTerm("জীবদেহের গঠন ও কাজের একককে কোষ বলে।", ["কোষ"])).toBe(1);
    expect(definesTerm("কোষ নিয়ে আমরা পরের অধ্যায়ে আরও অনেক কিছু শিখব এবং তারপর একে কলা বলে।", ["কোষ"])).toBe(0);
  });
  test("phrases and lesson headings", () => {
    expect(phraseMatch("এটি একটি জনপ্রিয় ইনপুট ডিভাইস।", ["ইনপুট", "ডিভাইস"])).toBe(1);
    expect(phraseMatch("ডিভাইস দিয়ে ইনপুট দেওয়া হয়", ["ইনপুট", "ডিভাইস"])).toBe(0);
    expect(lessonHeading("পাঠ ৯: ইনপুট ডিভাইস ডিজিটাল ক্যামেরা", ["ইনপুট"])).toBe(1);
    expect(lessonHeading("Lesson 7: Past Continuous Tense", ["tense"])).toBe(1);
  });
  test("exercise blocks are recognised", () => {
    expect(exerciseBlock("১. কোনটি সঠিক? ক. কোষ খ. কলা গ. অঙ্গ ঘ. তন্ত্র")).toBe(1);
    expect(exerciseBlock("Answer the following questions.")).toBe(1);
    expect(exerciseBlock("A noun is a word used to name a person, place or thing.")).toBe(0);
  });
});

describe("import file splitting", () => {
  test("semicolons inside quoted text and comments don't split statements", () => {
    const s = statements("-- a comment; still a comment\nINSERT INTO t VALUES ('a; b', 'it''s');\nUPDATE t SET x = 1;");
    expect(s).toEqual(["INSERT INTO t VALUES ('a; b', 'it''s')", "UPDATE t SET x = 1"]);
  });
});

describe("Gemini embeddings", () => {
  test("the Gemini key is used when no EMBED_* secrets are set, with short vectors", () => {
    const c = embedConfig({ GEMINI_API_KEY: "k" })!;
    expect(c.model).toBe("gemini-embedding-001");
    expect(c.baseUrl).toBe("https://generativelanguage.googleapis.com/v1beta/openai");
    expect(c.dims).toBe(256);
    expect(embedConfig({ GEMINI_API_KEY: "k", GEMINI_EMBED: "off" })).toBeNull();
    expect(embedConfig({ GEMINI_API_KEY: "k", EMBED_API_KEY: "e", EMBED_MODEL: "m" })!.model).toBe("m");
    expect(embedConfig({})).toBeNull();
  });
  test("vectors are cut to the configured length, and the key goes in a header, never the URL", async () => {
    let url = "", auth = "";
    const fetcher = (async (u: string, init: RequestInit) => {
      url = u; auth = (init.headers as Record<string, string>).authorization;
      return new Response(JSON.stringify({ data: [{ index: 0, embedding: Array.from({ length: 3072 }, (_, i) => i / 3072) }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await embed(embedConfig({ GEMINI_API_KEY: "secret" })!, ["x"], fetcher);
    expect(r.ok && r.vectors[0].length).toBe(256);
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/openai/embeddings");
    expect(url.includes("secret")).toBe(false);
    expect(auth).toBe("Bearer secret");
  });
});

import { callProvider, configuredProviders, geminiThinks } from "../src/lib/ai/providers";

describe("Gemini speed and time limits", () => {
  test("Gemini 3+ gets a low thinking level, earlier models get none", async () => {
    expect(geminiThinks("gemini-3.8-flash")).toBe(true);
    expect(geminiThinks("gemini-4-argon")).toBe(true);
    expect(geminiThinks("gemini-2.5-flash")).toBe(false);
    let body: { generationConfig?: { thinkingConfig?: { thinkingLevel?: string }; maxOutputTokens?: number } } = {};
    const fetcher = (async (_u: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const cfg = configuredProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.8-flash" }).find((c) => c.id === "gemini")!;
    await callProvider(cfg, { system: "s", user: "u" }, { maxTokens: 900 }, fetcher, 0);
    expect(body.generationConfig?.thinkingConfig?.thinkingLevel).toBe("LOW");
    expect(body.generationConfig?.maxOutputTokens).toBe(cfg.maxTokens + 1024);
    const old = configuredProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-2.5-flash" }).find((c) => c.id === "gemini")!;
    await callProvider(old, { system: "s", user: "u" }, { maxTokens: 900 }, fetcher, 0);
    expect(body.generationConfig?.thinkingConfig).toBeUndefined();
  });
  test("a call never runs past its deadline, retries included", async () => {
    const slow = (async (_u: string, init: RequestInit) => new Promise((_res, rej) => { (init.signal as AbortSignal).addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))); })) as unknown as typeof fetch;
    const cfg = configuredProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.8-flash" }).find((c) => c.id === "gemini")!;
    const t0 = Date.now();
    const r = await callProvider(cfg, { system: "s", user: "u" }, { deadlineAt: Date.now() + 2500 }, slow, 3);
    expect(r.ok).toBe(false);
    expect(Date.now() - t0).toBeLessThan(3500);
  });
});

import { generate, shareOf } from "../src/lib/ai/orchestrator.server";

describe("a hung model leaves time for the next one", () => {
  test("time is shared: the first of several gets 60% (at least 20 s), the last gets what is left", () => {
    const now = 1_000_000;
    expect(shareOf(now + 44000, 1, now)).toBe(now + 44000);
    expect(shareOf(now + 44000, 3, now)).toBe(now + 26400);
    expect(shareOf(now + 30000, 2, now)).toBe(now + 20000);
    expect(shareOf(now + 10000, 2, now)).toBe(now + 10000);
    expect(shareOf(undefined, 3, now)).toBeUndefined();
  });
  test("Gemini fallback models come from GEMINI_FALLBACK_MODELS, same key, never the main model twice", () => {
    const [g] = configuredProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.8-flash", GEMINI_FALLBACK_MODELS: "gemini-3.5-flash-lite, gemini-3.8-flash ,gemini-2.5-flash" } as never);
    expect(g.fallbackModels).toEqual(["gemini-3.5-flash-lite", "gemini-2.5-flash"]);
    expect(configuredProviders({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m" } as never)[0].fallbackModels).toEqual([]);
  });
  test("when the main Gemini model hangs, the fallback model answers before the deadline", async () => {
    const DB = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 0 }), run: async () => ({}), all: async () => ({ results: [] }) }) }) } as never;
    const seen: string[] = [];
    const fetcher = (async (url: string, init: { signal: AbortSignal }) => {
      seen.push(String(url).includes("lite") ? "lite" : "main");
      if (!String(url).includes("lite")) return await new Promise<Response>((_, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))));
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "hello" }] }, finishReason: "STOP" }], usageMetadata: {} }), { status: 200 });
    }) as unknown as typeof fetch;
    const env = { GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.8-flash", GEMINI_FALLBACK_MODELS: "gemini-3.5-flash-lite" } as never;
    const t0 = Date.now();
    const r = await generate({ DB, env, userId: "u", purpose: "test", fetcher, deadlineAt: Date.now() + 25000 }, "conceptual" as never, { system: "s", user: "u" });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.model).toBe("gemini-3.5-flash-lite"); expect(r.fellBack).toBe(true); }
    expect(seen).toEqual(["main", "lite"]);
    expect(Date.now() - t0).toBeLessThan(24000);
  }, 30000);
});
