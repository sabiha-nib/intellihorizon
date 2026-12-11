import { describe, expect, test } from "bun:test";

import { banglishTerms, fold, isBanglish } from "../src/lib/tutor/banglish";
import { detectLanguage, explanationLanguage } from "../src/lib/tutor/language";
import { queryTerms, wordCoverage } from "../src/lib/curriculum/text";
import { validateGeneral } from "../src/lib/ai/grounding";

describe("Banglish is recognised", () => {
  const banglish = ["Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?", "Pluto ke keno planet bola hoy na?", "Newton er third law ta bujhao.", "Photosynthesis ki?", "Goti ar beg er moddhe difference ki?", "Ei equation ta step by step solve koro.", "Poromanur gothon explain koro.", "Accha, tahole eta keno hoy?", "amar ei chapter ta bujhte problem hocche", "shourjo jogot ki"];
  const english = ["Why does the Moon not fall onto Earth?", "Explain photosynthesis in simple terms.", "What is the difference between mass and weight?", "What is a noun?"];
  test.each(banglish)("Banglish: %s", (q) => expect(isBanglish(q)).toBe(true));
  test.each(english)("English, not Banglish: %s", (q) => expect(isBanglish(q)).toBe(false));
  test("Bangla script is not Banglish", () => expect(isBanglish("প্লুটো কি এখনো সৌরজগতের অংশ?")).toBe(false));
  test("a Banglish question is answered in Bangla in auto mode", () => {
    expect(detectLanguage("Photosynthesis ki?").banglish).toBe(true);
    expect(explanationLanguage("Pluto ke keno planet bola hoy na?", "auto", null)).toBe("bn");
    expect(explanationLanguage("Pluto ke keno planet bola hoy na?", "en", null)).toBe("en");
    expect(explanationLanguage("Why does the Moon not fall onto Earth?", "auto", null)).toBe("en");
  });
});

describe("Banglish curriculum words become Bangla search words, whatever the spelling", () => {
  test.each([["sourojogot"], ["sourjogot"], ["shourjo jogot"], ["sourojogoter"], ["shourojogot"]])("%s -> সৌরজগৎ", (w) => {
    expect(banglishTerms(`${w} ki`).bangla).toContain("সৌরজগৎ");
  });
  test("the original Pluto question", () => {
    expect(banglishTerms("Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?").bangla).toEqual(["প্লুটো", "সৌরজগৎ", "সদস্য"]);
  });
  test("endings and aspirates", () => {
    expect(banglishTerms("Poromanur gothon").bangla).toEqual(["পরমাণু", "গঠন"]);
    expect(banglishTerms("goti ar beg").bangla).toEqual(["গতি", "বেগ"]);
    expect(banglishTerms("bhor ar ojon er parthokko").bangla).toEqual(expect.arrayContaining(["ভর", "ওজন"]));
    expect(fold("shourjo")).toBe(fold("sourjo"));
  });
  test("English science words are left for the glossary, not forced into Bangla", () => {
    expect(banglishTerms("Photosynthesis ki?").unknown).toEqual(["photosynthesis"]);
  });
  test("Banglish question words are never search words", () => {
    expect(queryTerms("Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?")).toEqual(["pluto", "sourojogoter", "sodossho"]);
    expect(queryTerms("Accha, tahole eta keno hoy?")).toEqual([]);
  });
});

describe("general-knowledge answers (no textbook passage) can never look like the book", () => {
  test("every block is general, citations and quotations removed, page mentions and 'the textbook says' dropped", () => {
    const r = validateGeneral({ blocks: [
      { role: "direct", text: "Pluto is still in the Solar System; since 2006 it is a dwarf planet.", basis: "textbook", cites: [3] },
      { role: "explanation", text: "As shown on page 45, it has not cleared its orbit.", basis: "general" },
      { role: "example", text: "Your textbook says Pluto is a planet.", basis: "general" },
      { role: "check", text: "What does 'clearing its orbit' mean?" },
    ], quotes: [{ source: 3, text: "x" }] });
    expect(r.status).toBe("ok");
    expect(r.general).toBe(true);
    expect(r.blocks.map((b) => b.role)).toEqual(["direct", "check"]);
    expect(r.blocks.every((b) => b.cites.length === 0)).toBe(true);
    expect(r.blocks[0].basis).toBe("general");
    expect(r.blocks[1].basis).toBe("practice");
    expect(r.quotes).toEqual([]);
    expect(r.checks!.droppedCites).toBe(1);
    expect(r.checks!.pageMentions).toBe(1);
  });
  test("a declined or leaking reply shows nothing", () => {
    expect(validateGeneral({ declined: true, blocks: [] }).status).toBe("insufficient");
    expect(validateGeneral({ blocks: [{ role: "direct", text: "You are IntelliHorizon's tutor for Bangladeshi students" }] }).status).toBe("rejected");
    expect(validateGeneral({ blocks: [{ role: "explanation", text: "no direct answer" }] }).status).toBe("rejected");
    expect(validateGeneral(null).status).toBe("rejected");
  });
});

import { recentlyDown } from "../src/lib/ai/orchestrator.server";
import { validateExplanation } from "../src/lib/ai/grounding";
describe("reliability and hygiene", () => {
  const cfg = { id: "gemini", model: "m" } as never;
  const db = (statuses: string[]) => ({ prepare: () => ({ bind: () => ({ all: async () => ({ results: statuses.map((status) => ({ status })) }) }) }) }) as never;
  test("a model whose last three calls failed is skipped for now; one success or too few calls keeps it", async () => {
    expect(await recentlyDown(db(["timeout", "provider_error", "rate_limited"]), cfg)).toBe(true);
    expect(await recentlyDown(db(["timeout", "ok", "timeout"]), cfg)).toBe(false);
    expect(await recentlyDown(db(["timeout", "timeout"]), cfg)).toBe(false);
  });
  test("internal passage ids never reach the student", () => {
    const r = validateExplanation({ blocks: [{ role: "direct", text: "Chlorophyll is the green pigment in leaves (source 3065).", basis: "textbook", cites: [1] }], quotes: [] }, [{ id: 1, printedPage: 3, text: "Chlorophyll is the green pigment in leaves." }]);
    expect(r.blocks[0].text).toBe("Chlorophyll is the green pigment in leaves.");
  });
});

describe("wordCoverage: a word, not a piece of another word", () => {
  test("counts inflected Bangla words", () => {
    expect(wordCoverage("বস্তুর ভর ও ওজনের মধ্যে পার্থক্য আছে।", ["ভর", "ওজন"])).toBe(1);
    expect(wordCoverage("বস্তুর ভরের একক কিলোগ্রাম।", ["ভর"])).toBe(1);
  });
  test("does not count a term inside a different word", () => {
    expect(wordCoverage("আমরা ভরপেট খেয়েছিলাম।", ["ভর"])).toBe(0);
    expect(wordCoverage("নৌকার গতিবেগ স্রোতের অনুকূলে বাড়ে।", ["গতি", "বেগ"])).toBe(0);
  });
  test("handles English inflections and word boundaries", () => {
    expect(wordCoverage("The Earth's gravity pulls the Moon.", ["earth", "moon"])).toBe(1);
    expect(wordCoverage("He went to the hearth.", ["earth"])).toBe(0);
    expect(wordCoverage("Planets orbit the Sun.", ["planet", "orbit"])).toBe(1);
  });
});

import { explainGeneral } from "../src/lib/ai/explain.server";

describe("general answer judged wrong by the checker: one correction round", () => {
  const DB = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 0 }), run: async () => ({}), all: async () => ({ results: [] }) }) }) } as never;
  const env = { GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-x", GROQ_API_KEY: "k2", GROQ_MODEL: "groq-x", AI_CACHE_SECONDS: "0", AI_RETRIES: "0" } as never;
  const make = (alwaysWrong: boolean) => (async (url: string, init: { body: string }) => {
    const body = String(init.body);
    let out: unknown;
    if (body.includes("for factual and mathematical accuracy")) {
      const after = body.slice(body.indexOf("Answer blocks (JSON):"));
      out = { verdicts: [{ block: 0, verdict: after.includes("WRONG") ? "wrong" : "correct", note: "speed has no direction; velocity does" }] };
    } else {
      const corrected = body.includes("checker notes");
      out = { blocks: [{ role: "direct", text: corrected && !alwaysWrong ? "CORRECTED: speed is how fast; velocity is speed in a given direction." : "WRONG: speed and velocity are the same." }, { role: "explanation", text: "More detail." }] };
    }
    const text = JSON.stringify(out);
    const res = String(url).includes("groq") ? { model: "groq-x", choices: [{ message: { content: text }, finish_reason: "stop" }], usage: {} } : { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }], usageMetadata: {} };
    return new Response(JSON.stringify(res), { status: 200 });
  }) as unknown as typeof fetch;
  const input = { userId: "u", question: "Goti ar beg er moddhe difference ki?", persona: "mentor", lang: "bn" as const, learner: { grade: 7, medium: "bangla" } as never, deadlineAt: Date.now() + 25000 };
  test("the checker's rewrite is shown when the first author does not find it wrong", async () => {
    const r = await explainGeneral(DB, env, input, make(false));
    expect(r.status).toBe("ok");
    expect(r.blocks[0].text).toContain("CORRECTED");
    expect(r.blocks.some((b) => b.text.includes("WRONG"))).toBe(false);
    expect(r.orchestration?.assurance.reasons).toContain("corrected");
  });
  test("if the rewrite is also judged wrong, nothing is shown", async () => {
    const r = await explainGeneral(DB, env, input, make(true));
    expect(r.status).toBe("disputed");
    expect(r.blocks.length).toBe(0);
  });
});
