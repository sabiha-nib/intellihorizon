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
