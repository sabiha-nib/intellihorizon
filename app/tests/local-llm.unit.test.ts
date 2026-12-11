// Local inference gateway: loopback-only configuration, task allow-list, privacy mode, health check, timeouts and
// schema validation. Uses a fake local server (fetch double); the live run is in docs/LOCAL-LLM-BENCHMARK.md.
import { describe, expect, test } from "bun:test";

import { isLoopback, localComplete, localConfig, localHealth, localUnderstand } from "../src/lib/ai/local.server";
import { understandQuery } from "../src/lib/ai/explain.server";

const fake = (reply: unknown, ok = true, delay = 0): typeof fetch => (async (url: string, init?: RequestInit) => {
  if (delay) await new Promise((res, rej) => { const t = setTimeout(res, delay); init?.signal?.addEventListener("abort", () => { clearTimeout(t); rej(Object.assign(new Error("timeout"), { name: "TimeoutError" })); }); });
  if (String(url).endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "qwen" }] }));
  return new Response(JSON.stringify({ choices: [{ message: { content: typeof reply === "string" ? reply : JSON.stringify(reply) } }], usage: { completion_tokens: 12 } }), { status: ok ? 200 : 500 });
}) as never;

describe("local gateway configuration", () => {
  test("only loopback addresses are accepted", () => {
    expect(isLoopback("http://127.0.0.1:8080/v1")).toBe(true);
    expect(isLoopback("http://localhost:11434/v1")).toBe(true);
    expect(isLoopback("http://[::1]:8080/v1")).toBe(true);
    expect(isLoopback("http://192.168.1.5:8080/v1")).toBe(false);
    expect(isLoopback("https://my-laptop.example.com/v1")).toBe(false);
    expect(localConfig({ LOCAL_LLM_BASE_URL: "http://10.0.0.2:8080/v1", LOCAL_LLM_MODEL: "m" })).toBeNull();
  });
  test("tasks are limited to the safe list; grading or maths can't be enabled", () => {
    const c = localConfig({ LOCAL_LLM_BASE_URL: "http://127.0.0.1:8080/v1", LOCAL_LLM_MODEL: "m", LOCAL_LLM_TASKS: "query_understanding,grading,math,note_summary" })!;
    expect(c.tasks).toEqual(["query_understanding", "note_summary"]);
  });
});

describe("calls", () => {
  const c = localConfig({ LOCAL_LLM_BASE_URL: "http://127.0.0.1:8080/v1", LOCAL_LLM_MODEL: "qwen", LOCAL_LLM_TIMEOUT_MS: "1000" })!;
  test("health check lists models", async () => { expect(await localHealth(c, fake("x"))).toMatchObject({ ok: true, models: ["qwen"] }); });
  test("a task that isn't allowed is refused without a call", async () => { expect(await localComplete(c, "flashcard_draft", { system: "s", user: "u" }, {}, fake("x"))).toMatchObject({ ok: false, code: "task_not_allowed" }); });
  test("timeouts and server errors are reported, not thrown", async () => {
    expect(await localComplete(c, "query_understanding", { system: "s", user: "u" }, {}, fake("x", true, 1500))).toMatchObject({ ok: false, code: "timeout" });
    expect(await localComplete(c, "query_understanding", { system: "s", user: "u" }, {}, fake("x", false))).toMatchObject({ ok: false, code: "unavailable" });
  });
  test("understanding output is schema-validated; malformed output is rejected", async () => {
    expect(await localUnderstand(c, { question: "salokshongshleshon ki", grade: 7, subject: null }, fake({ bangla: "সালোকসংশ্লেষণ কী", english: "What is photosynthesis", keywords_bn: ["সালোকসংশ্লেষণ"], keywords_en: ["photosynthesis"], academic: true }))).toMatchObject({ bangla: "সালোকসংশ্লেষণ কী", local: true });
    expect(await localUnderstand(c, { question: "q", grade: 7, subject: null }, fake("not json"))).toBeNull();
    // Glosses that a small model adds (seen in the live run) are removed from search words.
    expect((await localUnderstand(c, { question: "q", grade: 7, subject: null }, fake({ bangla: "খাদ্য", keywords_bn: ["খাদ্য (Khaddo)", "পানি (Pani)"], keywords_en: [] })))?.keywordsBn).toEqual(["খাদ্য", "পানি"]);
    expect(await localUnderstand(c, { question: "q", grade: 7, subject: null }, fake({ english: "missing bangla" }))).toBeNull();
  });
});

describe("privacy mode in the tutor's query understanding", () => {
  test("privacy on: a local failure returns nothing and never calls a cloud model", async () => {
    let cloudCalls = 0;
    const f = (async (url: string) => { if (String(url).startsWith("http://127.0.0.1")) return new Response("{}", { status: 500 }); cloudCalls++; return new Response("{}"); }) as never;
    const env = { LOCAL_LLM_BASE_URL: "http://127.0.0.1:8080/v1", LOCAL_LLM_MODEL: "qwen", LOCAL_LLM_PRIVACY: "on", GEMINI_API_KEY: "test", GEMINI_MODEL: "gemini-x" };
    const r = await understandQuery({} as never, env, { userId: "u", question: "salokshongshleshon ki", grade: 7, subject: null }, f);
    expect(r).toBeNull(); expect(cloudCalls).toBe(0);
  });
  test("a working local model answers the step locally", async () => {
    const env = { LOCAL_LLM_BASE_URL: "http://127.0.0.1:8080/v1", LOCAL_LLM_MODEL: "qwen", LOCAL_LLM_PRIVACY: "on" };
    const r = await understandQuery({} as never, env, { userId: "u", question: "salokshongshleshon ki", grade: 7, subject: null }, fake({ bangla: "সালোকসংশ্লেষণ কী", english: "What is photosynthesis", keywords_bn: ["সালোকসংশ্লেষণ"], keywords_en: ["photosynthesis"], academic: true }));
    expect(r?.keywordsBn).toEqual(["সালোকসংশ্লেষণ"]);
  });
});
