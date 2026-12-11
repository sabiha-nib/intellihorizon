// 13 Dec 2026 release: FormulaVault content, dashboard helpers, answer-key filtering, appearance, removed features.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { MATH_COMMANDS } from "../src/components/app/MathText";
import { CURATED_FORMULAS, FORMULA_CHAPTERS } from "../src/content/formulas";
import { ANSWER_KEY_TITLES, isAnswerKeyTitle, realChapterSql } from "../src/lib/curriculum/answer-key";
import { resolveAppearance, APPEARANCE_BOOT } from "../src/lib/appearance";
import { assessmentTrend, greetingFor, percent, relativeDay } from "../src/lib/learning/dashboard";
import { filterFormulas } from "../src/lib/learning/formula-filter";

const root = join(import.meta.dir, "..");
const seeds = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(join(root, "supabase/migrations", f), "utf8")).join("\n");

describe("FormulaVault curated formulas", () => {
  test("there is a meaningful, unique set", () => {
    expect(CURATED_FORMULAS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(CURATED_FORMULAS.map((f) => f.id)).size).toBe(CURATED_FORMULAS.length);
  });
  test("every chapter id and title is a real seeded NCTB chapter, not an answer key", () => {
    for (const [id, title] of Object.values(FORMULA_CHAPTERS)) {
      expect(seeds.includes(id)).toBe(true);
      expect(seeds.includes(title)).toBe(true);
      expect(isAnswerKeyTitle(title)).toBe(false);
    }
    for (const f of CURATED_FORMULAS) expect(Object.values(FORMULA_CHAPTERS).some(([id, t]) => id === f.chapterId && t === f.chapterTitle)).toBe(true);
  });
  test("no entry claims page verification or carries a page number", () => {
    for (const f of CURATED_FORMULAS) {
      expect(f.status).toBe("chapter_mapped");
      expect("page" in f).toBe(false);
    }
  });
  test("markup is balanced and uses only commands the renderer supports", () => {
    for (const f of CURATED_FORMULAS) {
      const e = f.expr;
      expect((e.match(/\$/g) ?? []).length % 2).toBe(0);
      expect((e.match(/\{/g) ?? []).length).toBe((e.match(/\}/g) ?? []).length);
      for (const [, cmd] of e.matchAll(/\\([A-Za-z]+)/g)) expect({ id: f.id, cmd, ok: MATH_COMMANDS.includes(cmd) }).toEqual({ id: f.id, cmd, ok: true });
      expect(f.name.en.length && f.name.bn.length).toBeTruthy();
    }
  });
  test("standard identities hold numerically", () => {
    const [a, b] = [3.7, -1.2];
    expect((a + b) ** 2).toBeCloseTo(a * a + 2 * a * b + b * b);
    expect(a ** 3 - b ** 3).toBeCloseTo((a - b) * (a * a + a * b + b * b));
    expect(Math.sin(0.7) ** 2 + Math.cos(0.7) ** 2).toBeCloseTo(1);
    expect(Math.log10(a * 5)).toBeCloseTo(Math.log10(a) + Math.log10(5));
    // arithmetic series: n/2 (2a + (n-1)d)
    const n = 9, d = 2.5; expect(Array.from({ length: n }, (_, i) => a + i * d).reduce((x, y) => x + y)).toBeCloseTo((n / 2) * (2 * a + (n - 1) * d));
  });
  test("filtering by class, subject, chapter and search", () => {
    const all = { grade: "all" as const, subject: "all" as const, chapter: "all", q: "" };
    expect(filterFormulas(CURATED_FORMULAS, all).length).toBe(CURATED_FORMULAS.length);
    expect(filterFormulas(CURATED_FORMULAS, { ...all, grade: 6 }).every((f) => f.grade === 6)).toBe(true);
    expect(filterFormulas(CURATED_FORMULAS, { ...all, subject: "physics" }).every((f) => f.subject === "physics")).toBe(true);
    expect(filterFormulas(CURATED_FORMULAS, { ...all, q: "zzzz-no-match" })).toEqual([]);
    expect(filterFormulas(CURATED_FORMULAS, { ...all, q: "PYTHAG" }).length).toBeGreaterThan(0);
  });
});

describe("dashboard helpers never invent numbers", () => {
  test("percent", () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(3, 4)).toBe(75);
    expect(percent(9, 4)).toBe(100);
    expect(percent(Number.NaN, 4)).toBe(0);
  });
  test("relative day uses the Bangladesh local day", () => {
    expect(relativeDay("2026-12-11T20:00:00Z", "2026-12-12", "en")).toBe("today"); // 02:00 on 12 Dec in Dhaka
    expect(relativeDay("2026-12-11T10:00:00Z", "2026-12-12", "en")).toBe("yesterday");
    expect(relativeDay("2026-12-09T10:00:00Z", "2026-12-12", "bn")).toBe("৩ দিন আগে");
    expect(relativeDay("not a date", "2026-12-12", "en")).toBe("");
  });
  test("a trend needs at least three results", () => {
    expect(assessmentTrend([{ answered: 5, correct: 4 }, { answered: 5, correct: 2 }])).toBeNull();
    expect(assessmentTrend([{ answered: 4, correct: 4 }, { answered: 4, correct: 2 }, { answered: 0, correct: 0 }, { answered: 4, correct: 1 }])).toEqual([25, 50, 100]);
  });
  test("greeting by hour", () => {
    expect(greetingFor(8, "en")).toBe("Good morning");
    expect(greetingFor(14, "bn")).toBe("শুভ অপরাহ্ন");
    expect(greetingFor(21, "en")).toBe("Good evening");
  });
});

describe("answer-key chapters are not lessons", () => {
  test("titles", () => {
    expect(isAnswerKeyTitle("উত্তরমালা")).toBe(true);
    expect(isAnswerKeyTitle(" Answer Key ")).toBe(true);
    expect(isAnswerKeyTitle("অনুশীলনীর উত্তর")).toBe(true);
    expect(isAnswerKeyTitle("পরিমিতি")).toBe(false);
  });
  test("SQL filter names every title and the alias", () => {
    const sql = realChapterSql("ch");
    expect(sql).toContain("ch.title");
    for (const t of ANSWER_KEY_TITLES) expect(sql).toContain(t.toLowerCase());
  });
});

describe("appearance", () => {
  test("a stored choice wins, otherwise the system setting", () => {
    expect(resolveAppearance("light", "dark")).toBe("light");
    expect(resolveAppearance(null, "light")).toBe("light");
    expect(resolveAppearance(null, "dark")).toBe("dark");
  });
  test("the boot script sets the attribute before paint and survives storage errors", () => {
    expect(APPEARANCE_BOOT).toContain("data-appearance");
    expect(APPEARANCE_BOOT).toContain("catch");
  });
});

describe("removed features are gone from the student product", () => {
  const routes = readdirSync(join(root, "src/routes"));
  test("no TopicWise, ConceptConnect or Sky routes", () => {
    for (const r of ["topics.index.tsx", "topics.$topicId.tsx", "concepts.tsx", "sky.tsx", "learn.fall.tsx", "learn.tree.tsx", "learn.share.tsx", "world.$subject.tsx", "tomorrow.tsx"]) expect(routes.includes(r)).toBe(false);
  });
  test("navigation and the module explorer do not link to them", () => {
    for (const f of ["src/components/universe/nav.ts", "src/components/universe/modules.ts", "src/components/app/ModuleExplorer.tsx"]) {
      if (!existsSync(join(root, f))) continue;
      const s = readFileSync(join(root, f), "utf8");
      expect(s).not.toMatch(/["'`]\/(topics|concepts|sky|tomorrow|world)\b/);
      expect(s).not.toMatch(/TopicWise|ConceptConnect/);
    }
  });
});
