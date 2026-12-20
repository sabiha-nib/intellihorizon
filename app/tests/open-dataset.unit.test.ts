import { describe, expect, test } from "bun:test";
import { CHAPTER_KEYWORDS, DATASET, type RawItem, chapterFor, planItems } from "../scripts/content/open-datasets/ssc-banglatutor.plan";
import { questionOrigin } from "../src/lib/learning/quiz";

const row = (o: Partial<Record<string, unknown>>, subject: "physics" | "chemistry" | "biology" = "physics", line = 1): RawItem =>
  ({ Question: "সমতল দর্পণে প্রতিচ্ছবি কেমন হয়?", ExactAnswer: "সমান, সোজা, অবাস্তব", Candidates_Answers: ["বড়, উল্টো, বাস্তব", "ছোট, উল্টো, বাস্তব", "সমান, উল্টো, বাস্তব"], Hints: ["আয়নায় নিজেকে দেখো।"], TopicTags: ["Physics", "Optics"], ...o, _subject: subject, _line: line }) as RawItem;

describe("SSC-BanglaTutor import plan", () => {
  test("the dataset record carries the licence and credit the import must show", () => {
    expect(DATASET.licence).toBe("CC BY 4.0");
    expect(DATASET.doi).toBe("10.17632/krn9bzypsn.2");
  });
  test("keyword lists match the number of chapters in each book", () => {
    expect(CHAPTER_KEYWORDS.physics.length).toBe(13);
    expect(CHAPTER_KEYWORDS.chemistry.length).toBe(12);
    expect(CHAPTER_KEYWORDS.biology.length).toBe(14);
  });
  test("chapters are chosen by keywords and tags; an unclear item gets no chapter", () => {
    expect(chapterFor("physics", "সমতল দর্পণে প্রতিফলন", [])?.position).toBe(8);
    expect(chapterFor("biology", "সালোকসংশ্লেষণে ক্লোরোফিল", ["Photosynthesis"])?.position).toBe(4);
    expect(chapterFor("chemistry", "অম্ল ও ক্ষারের প্রশমন", [])?.position).toBe(9);
    expect(chapterFor("physics", "এটি কী?", [])).toBeNull();
  });
  test("a good row becomes a draft MCQ with four options and the right letter", () => {
    const { items, sql } = planItems([row({})], "2026-12-20T00:00:00Z");
    expect(items.length).toBe(1);
    const q = items[0];
    expect(q.options.map((o) => o.id)).toEqual(["ক", "খ", "গ", "ঘ"]);
    expect(q.options.find((o) => o.id === q.answer)?.text).toBe("সমান, সোজা, অবাস্তব");
    expect(q.chapter).toBe(8);
    expect(sql).toContain("'draft', 'draft'");
    expect(sql).toContain("ON CONFLICT (id) DO NOTHING");
    expect(sql).toContain('"origin":"open-dataset"');
    expect(sql).toContain("CC BY 4.0");
  });
  test("ids are stable, so importing twice adds nothing", () => {
    const a = planItems([row({})], "x").items[0].id;
    const b = planItems([row({})], "y").items[0].id;
    expect(a).toBe(b);
  });
  test("unsafe rows are held back with a reason", () => {
    const { items, report } = planItems([
      row({ Candidates_Answers: ["বড়", "ছোট"] }, "physics", 2),
      row({ ExactAnswer: "সমান", Candidates_Answers: ["সমান, সোজা", "বড়", "ছোট"] }, "physics", 3),
      row({ Question: "ইলেকট্রন ট্রান্সপোর্ট চেইনের最終 গ্রহীতা দর্পণে?" }, "physics", 4),
      row({ Candidates_Answers: ["$1 imes 10^9$", "বড়", "ছোট"] }, "physics", 5),
      row({ Candidates_Answers: ["সবগুলো", "বড়", "ছোট"] }, "physics", 6),
      row({ Question: "এটি কী?" }, "physics", 7),
      row({}, "physics", 8), row({}, "physics", 9),
    ], "x");
    expect(items.length).toBe(1);
    expect(report.held["fewer than three distinct wrong options"]).toBe(1);
    expect(report.held["two options overlap"]).toBe(1);
    expect(report.held["stray foreign script"]).toBe(1);
    expect(report.held["damaged maths markup"]).toBe(1);
    expect(report.held["'all/none of the above' options change meaning when re-ordered"]).toBe(1);
    expect(report.held["chapter unclear"]).toBe(1);
    expect(report.held.duplicate).toBe(1);
  });
  test("the Bangla danda is not mistaken for foreign script", () => {
    expect(planItems([row({ Question: "সমতল দর্পণে প্রতিচ্ছবি কেমন হয়। বলো?" })], "x").items.length).toBe(1);
  });
  test("SQL quotes are escaped", () => {
    expect(planItems([row({ Question: "দর্পণে 'প্রতিচ্ছবি' কেমন?" })], "x").sql).toContain("দর্পণে ''প্রতিচ্ছবি'' কেমন?");
  });
});

describe("question origin", () => {
  test("open-dataset questions are credited as such, never as IntelliHorizon's own", () => {
    expect(questionOrigin("educerro_authored", { origin: "open-dataset" })).toBe("open_dataset");
    expect(questionOrigin("educerro_authored", null)).toBe("intellihorizon_reviewed");
  });
});
