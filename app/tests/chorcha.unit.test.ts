// Practice features informed by the Chorcha competitive review: Question Bank, mock exam builder, Mistake Book.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EXAM_SECONDS_PER_QUESTION,
  examSeconds,
  filterPool,
  mistakeStatus,
  questionOrigin,
} from "../src/lib/learning/quiz";

const root = join(import.meta.dir, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const api = read("src/lib/api/quiz.functions.ts");
const fn = (name: string) => {
  const i = api.indexOf(`export const ${name} =`);
  const j = api.indexOf("\nexport const ", i + 10);
  return api.slice(i, j < 0 ? undefined : j);
};

describe("filterPool", () => {
  const pool = [
    { id: "a", chapter_id: "c1", difficulty: 1, type: "mcq" },
    { id: "b", chapter_id: "c1", difficulty: 2, type: "numeric" },
    { id: "c", chapter_id: "c2", difficulty: 3, type: "mcq" },
    { id: "d", chapter_id: "c3", difficulty: null, type: "short" },
  ];
  test("an empty filter keeps everything", () =>
    expect(filterPool(pool, {}).map((q) => q.id)).toEqual(["a", "b", "c", "d"]));
  test("several chapters", () =>
    expect(filterPool(pool, { chapterIds: ["c1", "c3"] }).map((q) => q.id)).toEqual([
      "a",
      "b",
      "d",
    ]));
  test("types and difficulty combine", () =>
    expect(filterPool(pool, { types: ["mcq"], difficulty: 3 }).map((q) => q.id)).toEqual(["c"]));
  test("a difficulty filter drops unrated questions", () =>
    expect(filterPool(pool, { difficulty: 1 }).map((q) => q.id)).toEqual(["a"]));
  test("no match is an empty list, not an error", () =>
    expect(filterPool(pool, { chapterIds: ["zz"] })).toEqual([]));
});

describe("examSeconds", () => {
  test("default is 90 seconds a question", () => {
    expect(EXAM_SECONDS_PER_QUESTION).toBe(90);
    expect(examSeconds(10, null)).toBe(900);
  });
  test("the student's minutes win", () => expect(examSeconds(10, 25)).toBe(1500));
  test("minutes are bounded to 1–180", () => {
    expect(examSeconds(5, 0)).toBe(60);
    expect(examSeconds(5, 999)).toBe(10800);
  });
  test("a non-number falls back to the default", () =>
    expect(examSeconds(4, Number.NaN)).toBe(360));
});

describe("questionOrigin", () => {
  test("textbook exercise", () =>
    expect(questionOrigin("textbook_exercise", null)).toBe("textbook_exercise"));
  test("IntelliHorizon-authored", () =>
    expect(questionOrigin("educerro_authored", {})).toBe("intellihorizon_reviewed"));
  test("AI drafts are labelled as AI even when stored as authored", () =>
    expect(questionOrigin("educerro_authored", { origin: "ai_generated" })).toBe("ai_generated"));
  test("unknown sources never claim to be textbook or board questions", () =>
    expect(questionOrigin("board_2024", null)).toBe("intellihorizon_reviewed"));
});

describe("mistakeStatus", () => {
  test("never wrong is not a mistake", () => {
    expect(mistakeStatus([])).toBeNull();
    expect(mistakeStatus([true, true])).toBeNull();
  });
  test("latest wrong is open", () => {
    expect(mistakeStatus([false])).toBe("open");
    expect(mistakeStatus([true, true, false])).toBe("open");
  });
  test("one right retry is not mastery", () =>
    expect(mistakeStatus([false, true])).toBe("fixed_once"));
  test("two right in a row is steady", () =>
    expect(mistakeStatus([false, true, true])).toBe("steady"));
  test("a new mistake resets it", () =>
    expect(mistakeStatus([false, true, true, false, true])).toBe("fixed_once"));
});

describe("server functions: ownership, scope and answer safety", () => {
  test("the bank never sends answers in its list", () => {
    const bank = fn("questionBank");
    expect(bank).toContain("toClient(q)");
    expect(bank).not.toMatch(/feedbackOf|correctAnswer|explanation:/);
    expect(api).toMatch(/function toClient[\s\S]{0,600}\n\}/);
    const toClient = api.slice(
      api.indexOf("function toClient"),
      api.indexOf("export type QuizQuestion"),
    );
    expect(toClient).not.toMatch(/answer:|explanation|misconceptions/);
  });
  test("the bank and builder are limited to the student's class", () => {
    expect(fn("questionBank")).toContain("t.grade = ?");
    expect(api).toMatch(/POOL_SQL[\s\S]{0,400}t\.grade = \?/);
  });
  test("every new read is scoped to the signed-in student", () => {
    for (const name of ["questionBank", "mistakeBook", "toggleBookmark", "revealAnswer"]) {
      const body = fn(name);
      expect(body).toContain("guard(");
      for (const m of body.matchAll(/FROM (attempts|saved_items|quiz_sets)\b[^`"]*/g))
        expect(m[0]).toContain("user_id = ?");
    }
  });
  test("revealing an answer records no attempt and is refused inside an unfinished mock exam", () => {
    const r = fn("revealAnswer");
    expect(r).not.toMatch(/recordAttempt|INSERT/);
    expect(r).toContain('fail("in_exam")');
    expect(r).toContain("rateLimit(");
  });
  test("bookmarking is rate-limited, same-origin, deduplicated and capped", () => {
    const b = fn("toggleBookmark");
    expect(b).toContain("guard(true)");
    expect(b).toContain("rateLimit(");
    expect(b).toMatch(/2000/);
  });
  test("a strict mock exam reports how many questions are available", () =>
    expect(api).toContain('fail("not_enough", pool.length)'));
  test("retry-the-wrong-ones uses only the student's own set", () =>
    expect(api).toMatch(/fromSetId[\s\S]{0,600}user_id = \?/));
});

describe("pages", () => {
  test("Question Bank and Mistake Book exist and require an account", () => {
    for (const p of ["src/routes/quiz.bank.tsx", "src/routes/quiz.mistake-book.tsx"]) {
      expect(existsSync(join(root, p))).toBe(true);
      expect(read(p)).toContain("requireAccount(");
    }
  });
  test("they are reachable from navigation without reviving removed pages", () => {
    const nav = read("src/components/universe/nav.ts");
    expect(nav).toContain('"/quiz/bank"');
    expect(nav).toContain('"/quiz/mistake-book"');
    expect(nav).not.toMatch(/TopicWise|ConceptConnect|"\/topics"|"\/concepts"/);
  });
  test("the player auto-submits a timed exam once when time runs out", () => {
    const p = read("src/routes/quiz.$setId.tsx");
    expect(p).toContain("autoSubmitted");
    expect(p).toMatch(/left !== 0 \|\| !active/);
  });
  test("every question card states its origin", () =>
    expect(read("src/components/app/QuestionCard.tsx")).toContain("ORIGIN_LABEL[q.origin]"));
});
