import { describe, expect, test } from "bun:test";
import { chapterState, completionGap, meetsCompletion, nextChapter, type ChapterFacts } from "../src/lib/learning/chapter-path";

const f = (o: Partial<ChapterFacts> = {}): ChapterFacts => ({ opened: false, attempts: 0, correct: 0, completed: false, questions: 10, ...o });

describe("chapter path", () => {
  test("states follow learn → practise → complete", () => {
    expect(chapterState(f())).toBe("not_started");
    expect(chapterState(f({ opened: true }))).toBe("learning");
    expect(chapterState(f({ tutored: true }))).toBe("learning");
    expect(chapterState(f({ opened: true, attempts: 3, correct: 3 }))).toBe("practising");
    expect(chapterState(f({ opened: true, attempts: 5, correct: 4 }))).toBe("ready");
    expect(chapterState(f({ completed: true }))).toBe("done");
  });

  test("completion mirrors the server rule: 5+ answers and smoothed estimate ≥ 0.6", () => {
    expect(meetsCompletion({ attempts: 4, correct: 4 })).toBe(false);
    expect(meetsCompletion({ attempts: 5, correct: 4 })).toBe(true); // (4+1)/(5+2) = 0.714
    expect(meetsCompletion({ attempts: 5, correct: 3 })).toBe(false); // (3+1)/7 = 0.571
    expect(meetsCompletion({ attempts: 8, correct: 5 })).toBe(true); // 6/10
  });

  test("the gap says what is missing", () => {
    expect(completionGap({ attempts: 2, correct: 2 })).toEqual({ answersLeft: 3, scoreLow: false });
    expect(completionGap({ attempts: 6, correct: 2 })).toEqual({ answersLeft: 0, scoreLow: true });
  });

  test("next chapter finishes what is under way before starting a new one", () => {
    const chs = [{ id: "1" }, { id: "2" }, { id: "3" }];
    const m: Record<string, ChapterFacts> = { "1": f({ completed: true }), "2": f(), "3": f({ opened: true }) };
    expect(nextChapter(chs, (c) => m[c.id])?.id).toBe("3");
    m["3"] = f();
    expect(nextChapter(chs, (c) => m[c.id])?.id).toBe("2");
    m["2"] = m["3"] = f({ completed: true });
    expect(nextChapter(chs, (c) => m[c.id])).toBeNull();
  });
});
