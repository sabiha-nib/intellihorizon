import { describe, expect, test } from "bun:test";

import { prescreen } from "../src/lib/content/prescreen";

const opts = (...t: string[]) => t.map((text, i) => ({ id: "abcd"[i], text }));

describe("batch review pre-screen", () => {
  test("a clean Bangla question has no flags", () => {
    expect(prescreen({ prompt: "H₂O অণুতে মুক্ত-জোড় ইলেকট্রনের সংখ্যা কত?", options: opts("১", "২", "৩", "৪"), answer: "b", hint: "অক্সিজেনে দুটি মুক্ত জোড় থাকে।" })).toEqual([]);
  });
  test("flags repeated, empty and give-away options", () => {
    expect(prescreen({ prompt: "নিচের কোনটি সমযোজী বন্ধনের উদাহরণ?", options: opts("মিথেন", "মিথেন ", "NaCl", "KCl"), answer: "a", hint: "x" })).toContain("duplicate_options");
    expect(prescreen({ prompt: "নিচের কোনটি সমযোজী বন্ধনের উদাহরণ?", options: opts("মিথেন", "", "NaCl", "KCl"), answer: "a", hint: "x" })).toContain("blank_option");
    expect(prescreen({ prompt: "সালোকসংশ্লেষণ প্রক্রিয়ায় কোন গ্যাস নির্গত হয়, অক্সিজেন না কি?", options: opts("অক্সিজেন", "নাইট্রোজেন", "হাইড্রোজেন", "মিথেন"), answer: "a", hint: "x" })).toContain("answer_in_prompt");
  });
  test("short numbers in the prompt don't count as give-aways", () => {
    expect(prescreen({ prompt: "২ + ২ এর সঙ্গে ২ যোগ করলে কত হয়?", options: opts("২", "৪", "৬", "৮"), answer: "a", hint: "x" })).not.toContain("answer_in_prompt");
  });
  test("short, unexplained, English-heavy and near-duplicate questions are flagged", () => {
    const f = prescreen({ prompt: "What is the unit of force?", options: opts("N", "J", "W", "Pa"), answer: "a", hint: null, similar: 1 });
    expect(f).toEqual(expect.arrayContaining(["no_hint", "latin_heavy", "similar_exists"]));
    expect(prescreen({ prompt: "কম্পাংক?", options: opts("f", "λ", "v", "T"), answer: "a", hint: "x" })).toContain("short_prompt");
  });
});
