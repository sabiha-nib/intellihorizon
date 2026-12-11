import { describe, expect, test } from "bun:test";

import { findDuplicates, normalizePrompt, similarity, snapshot } from "../src/lib/learning/questionbank";
import { sourceQuality } from "../src/lib/tutor/evidence";

describe("question bank: duplicates and versions", () => {
  const q = (id: string, prompt: string, answer = "3:4", chapterId = "c1", options: string | null = null) => ({ id, chapterId, prompt, answer, options });
  test("normalising ignores case, digits script, punctuation and spacing", () => {
    expect(normalizePrompt("৩ : ৪ অনুপাতটি  কী?")).toBe(normalizePrompt("3:4 অনুপাতটি কী"));
    expect(normalizePrompt("What IS a Noun?")).toBe("what is a noun");
  });
  test("same text and answer in the same chapter is an exact duplicate", () => {
    const d = findDuplicates(q("a", "৩ : ৪ অনুপাতটি কী?"), [q("b", "3:4 অনুপাতটি কী"), q("c", "3:4 অনুপাতটি কী", "3:4", "c2")]);
    expect(d.exact).toEqual(["b"]);
  });
  test("same text but a different answer is not an exact duplicate, but is flagged as similar", () => {
    const d = findDuplicates(q("a", "Simplify the ratio 12 : 16."), [q("b", "Simplify the ratio 12 : 16.", "4:3")]);
    expect(d.exact).toEqual([]);
    expect(d.similar[0]?.id).toBe("b");
  });
  test("different questions are neither", () => {
    const d = findDuplicates(q("a", "What is photosynthesis?"), [q("b", "Name the capital of Bangladesh.")]);
    expect(d).toEqual({ exact: [], similar: [] });
    expect(similarity("abc", "xyz")).toBe(0);
  });
  test("a version snapshot keeps the marking-relevant fields and nothing else", () => {
    const s = JSON.parse(snapshot({ prompt: "p", answer: "a", options: null, review_status: "draft", secret: "x" }));
    expect(s.prompt).toBe("p");
    expect(s.answer).toBe("a");
    expect("secret" in s).toBe(false);
  });
});

describe("evidence labels: reviewed text vs unreviewed OCR", () => {
  test("classifies the sources behind an answer", () => {
    expect(sourceQuality([]).kind).toBe("none");
    expect(sourceQuality([{ extraction: "checked" }, { extraction: "teacher_reviewed" }]).kind).toBe("all_reviewed");
    expect(sourceQuality([{ extraction: "ocr" }, { extraction: "ocr" }])).toEqual({ total: 2, reviewed: 0, unreviewed: 2, kind: "all_unreviewed" });
    expect(sourceQuality([{ extraction: "checked" }, { extraction: "ocr" }]).kind).toBe("mixed");
    expect(sourceQuality([{ extraction: "text" }]).kind).toBe("all_unreviewed");
  });
});

import { cqChecks, examResult, markPart, secondsLeft, type CqItemInput } from "../src/lib/learning/cq";

describe("creative questions: checks, rubric marking, board results", () => {
  const item = (over: Partial<CqItemInput> = {}): CqItemInput => ({
    stem: "রহিম একটি দোকান থেকে ৫টি কলম ৫০ টাকায় কিনল।", source: "teacher_authored", sourcePage: null, evidence: null,
    parts: [
      { label: "ka", level: "knowledge", marks: 1, prompt: "অনুপাত কী?", modelAnswer: "দুটি রাশির তুলনা", rubric: [{ id: "r1", points: 1, criterion: "Defines ratio" }] },
      { label: "kha", level: "comprehension", marks: 2, prompt: "ব্যাখ্যা করো", modelAnswer: "…", rubric: [{ id: "r1", points: 1, criterion: "a" }, { id: "r2", points: 1, criterion: "b" }] },
    ],
    ...over,
  });
  test("a well-formed item passes; rubric totals must equal the part's marks", () => {
    expect(cqChecks(item())).toEqual([]);
    const bad = item(); bad.parts[1].rubric = [{ id: "r1", points: 1, criterion: "a" }];
    expect(cqChecks(bad)).toContain("part_kha_rubric_total_1_not_2");
  });
  test("parts must start at ক and go in order; more than 10 marks is refused", () => {
    const skip = item(); skip.parts[1].label = "ga";
    expect(cqChecks(skip)).toContain("parts_out_of_order");
    const big = item(); big.parts[1].marks = 10; big.parts[1].rubric = [{ id: "r1", points: 10, criterion: "all" }];
    expect(cqChecks(big)).toContain("over_10_marks");
  });
  test("textbook items need a page; AI drafts need their evidence", () => {
    expect(cqChecks(item({ source: "textbook_exercise" }))).toContain("source_page_missing");
    expect(cqChecks(item({ source: "ai_draft" }))).toContain("evidence_missing");
  });
  test("rubric marking gives partial credit and never more than the part's marks", () => {
    const r = [{ id: "r1", points: 1, criterion: "a" }, { id: "r2", points: 2, criterion: "b" }, { id: "r3", points: 1, criterion: "c" }];
    expect(markPart(r, ["r2"], 3)).toBe(2);
    expect(markPart(r, ["r1", "r2", "r3"], 3)).toBe(3);
    expect(markPart(r, ["r9"], 3)).toBe(0);
  });
  test("board rule: only the first N answered questions are marked; per-level totals", () => {
    const items = ["a", "b", "c"].map((id) => ({ id, parts: [{ id: `${id}1`, label: "ka" as const, level: "knowledge" as const, marks: 1 }, { id: `${id}2`, label: "kha" as const, level: "comprehension" as const, marks: 2 }] }));
    const res = examResult(items, 2, [
      { partId: "a1", answer: "x", awarded: 1 }, { partId: "a2", answer: "y", awarded: 1 },
      { partId: "c1", answer: "x", awarded: 1 }, { partId: "c2", answer: null, awarded: null },
      { partId: "b1", answer: "x", awarded: 0 },
    ]);
    expect(res.perItem.map((p) => p.itemId)).toEqual(["a", "b"]);
    expect(res.notMarkedBecauseExtra).toEqual(["c"]);
    expect(res.awarded).toBe(2);
    expect(res.possible).toBe(6);
    expect(res.levels.knowledge).toEqual({ awarded: 1, possible: 2 });
  });
  test("time left comes from the server start time", () => {
    expect(secondsLeft("2026-12-08T10:00:00Z", 600, Date.parse("2026-12-08T10:04:00Z"))).toBe(360);
    expect(secondsLeft("2026-12-08T10:00:00Z", 600, Date.parse("2026-12-08T11:00:00Z"))).toBe(0);
  });
});

import { healthOf, rankByHealth } from "../src/lib/ai/health";
import { fingerprint, redact } from "../src/lib/observability";

describe("AI provider health (G06)", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  const at = (minAgo: number) => new Date(now - minAgo * 60000).toISOString();
  const row = (model: string, status: string, minAgo: number, latency = 2000) => ({ provider: "gemini", model, status, latency_ms: latency, created_at: at(minAgo) });
  test("a model is judged by its own recent calls, not by having a key", () => {
    expect(healthOf([], "gemini", "m", now).state).toBe("unknown");
    expect(healthOf([row("m", "ok", 1)], "gemini", "m", now).state).toBe("healthy");
  });
  test("three failures in a row is down; mostly failing over 5+ calls is degraded", () => {
    expect(healthOf([row("m", "timeout", 1), row("m", "timeout", 2), row("m", "provider_error", 3), row("m", "ok", 4)], "gemini", "m", now).state).toBe("down");
    const rows = [row("m", "ok", 1), row("m", "timeout", 2), row("m", "timeout", 3), row("m", "timeout", 4), row("m", "timeout", 5), row("m", "ok", 6), row("m", "ok", 7)]; // 4 of 7 failed
    expect(healthOf(rows, "gemini", "m", now).state).toBe("healthy");
    const worse = [row("m", "ok", 1), row("m", "timeout", 2), row("m", "timeout", 3), row("m", "timeout", 4), row("m", "timeout", 5), row("m", "timeout", 6), row("m", "timeout", 7)];
    expect(healthOf(worse, "gemini", "m", now).state).toBe("degraded");
  });
  test("a rate limit means back off for a minute", () => {
    expect(healthOf([row("m", "rate_limited", 0.5)], "gemini", "m", now).state).toBe("cooling_down");
    expect(healthOf([row("m", "rate_limited", 2)], "gemini", "m", now).state).toBe("healthy");
  });
  test("calls older than 30 minutes don't count; latency percentiles come from successful calls", () => {
    const h = healthOf([row("m", "timeout", 40), row("m", "ok", 1, 1000), row("m", "ok", 2, 3000)], "gemini", "m", now);
    expect(h.calls).toBe(2);
    expect(h.p50).toBe(3000);
  });
  test("failing models move to the back, otherwise the configured order is kept", () => {
    const tries = [{ id: "gemini", model: "main" }, { id: "gemini", model: "lite" }, { id: "groq", model: "g" }];
    const rows = [row("main", "timeout", 1), row("main", "timeout", 2), row("main", "timeout", 3)];
    expect(rankByHealth(tries, rows, now).map((t) => t.model)).toEqual(["lite", "g", "main"]);
    expect(rankByHealth(tries, [], now).map((t) => t.model)).toEqual(["main", "lite", "g"]);
  });
});

describe("error monitoring: redaction and grouping (G07)", () => {
  test("personal data and secrets never reach a log message", () => {
    const r = redact("Failed for rafi@example.com 01712345678 key=AIzaSyA1234567890abcdef token=abc user 3f1c0a5e-1111-4222-8333-444455556666 প্রশ্ন: সালোকসংশ্লেষণ কী");
    expect(r).not.toContain("rafi@example.com");
    expect(r).not.toContain("01712345678");
    expect(r).not.toContain("AIza");
    expect(r).not.toContain("3f1c0a5e");
    expect(r).not.toMatch(/[ঀ-৿]/);
    expect(redact("x".repeat(2000)).length).toBeLessThanOrEqual(600);
  });
  test("the same error with different numbers or ids groups together; different errors don't", () => {
    expect(fingerprint("server", "Timeout after 1200 ms")).toBe(fingerprint("server", "Timeout after 980 ms"));
    expect(fingerprint("server", "Timeout")).not.toBe(fingerprint("client", "Timeout"));
    expect(fingerprint("server", "A")).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe("alert webhook (G07)", () => {
  test("only https URLs are used, and the result says whether it was delivered", async () => {
    const { postAlert } = await import("../src/lib/monitor.server");
    const sent: string[] = [];
    const ok = (async (u: string, init: RequestInit) => { sent.push(String(u) + " " + String(init.body)); return new Response("ok", { status: 200 }); }) as unknown as typeof fetch;
    const bad = (async () => new Response("no", { status: 404 })) as unknown as typeof fetch;
    expect(await postAlert("", "x", ok)).toEqual({ configured: false, delivered: false, status: null });
    expect(await postAlert("http://example.com/hook", "x", ok)).toEqual({ configured: false, delivered: false, status: null });
    expect(await postAlert("https://hooks.example.com/a", "hello", ok)).toEqual({ configured: true, delivered: true, status: 200 });
    expect(sent[0]).toContain('"text":"hello"');
    expect(await postAlert("https://hooks.example.com/a", "x", bad)).toEqual({ configured: true, delivered: false, status: 404 });
  });
});
