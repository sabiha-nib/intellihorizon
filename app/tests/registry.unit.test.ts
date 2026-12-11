import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { SUBJECT_KEYS } from "../src/lib/curriculum/config";
import { BOOKS, OFFERINGS, SUBJECTS, SUBJECT_IDS, SUPPORTED_GRADES, bookGrade, booksFor, detectBook, subjectIdsForGrade, subjectsForGrade, detectSubject, detectUnsupportedSubject, isSubjectId, offeringFor, stripScopeNames } from "../src/lib/curriculum/registry";
import { queryTerms } from "../src/lib/curriculum/text";
import { resolveQuestionScope, subjectForClass } from "../src/lib/curriculum/subject-scope.server";
import { OCR_MIN_CONFIDENCE, classifyOcrPage, indexable } from "../src/lib/curriculum/text";

const migration = readFileSync(new URL("../migrations/0006_grade7_registry.sql", import.meta.url), "utf8");
const grade6 = readFileSync(new URL("../supabase/migrations/20261207120000_seed_grade6.sql", import.meta.url), "utf8");
const grade8 = readFileSync(new URL("../supabase/migrations/20261205120000_seed_grade8.sql", import.meta.url), "utf8");
const grade9 = readFileSync(new URL("../supabase/migrations/20261209120000_seed_grade9_10.sql", import.meta.url), "utf8");
const JUNIOR = ["bangla-1st", "bangla-2nd", "english-1st", "english-2nd", "mathematics", "science", "bgs", "ict"];
const SECONDARY = ["bangla-1st", "bangla-2nd", "english-1st", "english-2nd", "mathematics", "higher-math", "physics", "chemistry", "biology", "bgs", "ict"];

describe("canonical subject registry", () => {
  test("eight subjects for Classes 6-8 and eleven for Classes 9-10, from the owner-supplied books; unique ids, both languages", () => {
    expect(subjectIdsForGrade(6)).toEqual(JUNIOR);
    expect(subjectIdsForGrade(8)).toEqual(JUNIOR);
    expect(subjectIdsForGrade(9)).toEqual(SECONDARY);
    expect(subjectIdsForGrade(10)).toEqual(SECONDARY);
    expect(subjectsForGrade(10).map((s) => s.id)).toEqual(SECONDARY);
    expect(new Set(SUBJECT_IDS).size).toBe(12);
    expect([...SUBJECT_IDS].sort()).toEqual(SUBJECTS.map((s) => s.id).sort());
    // Database positions: the original eight keep 1-8; the Class 9-10 subjects are 9-12.
    expect(Object.fromEntries(SUBJECTS.map((s) => [s.id, s.position]))).toEqual({ "bangla-1st": 1, "bangla-2nd": 2, "english-1st": 3, "english-2nd": 4, mathematics: 5, science: 6, bgs: 7, ict: 8, "higher-math": 9, physics: 10, chemistry: 11, biology: 12 });
    for (const s of SUBJECTS) { expect(s.label.en.length).toBeGreaterThan(1); expect(/[ঀ-৿]/.test(s.label.bn)).toBe(true); }
    expect(subjectsForGrade(7).map((s) => s.label.en)).toEqual(["Bangla 1st Paper", "Bangla 2nd Paper", "English 1st Paper", "English 2nd Paper", "Mathematics", "Science", "Bangladesh and Global Studies", "Information and Communication Technology"]);
  });
  test("the only other subject list in the app is derived from the registry", () => {
    expect(SUBJECT_KEYS.map((s) => s.key)).toEqual(SUBJECTS.map((s) => s.id));
  });
  test("no Soptoborna or Anandapath subject exists", () => {
    expect(SUBJECTS.some((s) => /sopto|ananda|সপ্তবর্ণা|আনন্দপাঠ/i.test(`${s.id} ${s.label.en} ${s.label.bn}`))).toBe(false);
    expect(isSubjectId("soptoborna")).toBe(false);
    expect(isSubjectId("anandapath")).toBe(false);
    expect(isSubjectId("religion")).toBe(false);
  });
  test("Bangla 1st Paper has exactly two books: Soptoborna and Anandapath, each keeping its own identity", () => {
    const b1 = booksFor("bangla-1st", 7, "bangla");
    expect(b1.map((b) => b.key).sort()).toEqual(["anandapath", "soptoborna"]);
    const [a, s] = [b1.find((b) => b.key === "anandapath")!, b1.find((b) => b.key === "soptoborna")!];
    expect(a.title).toBe("আনন্দপাঠ");
    expect(s.title).toBe("সপ্তবর্ণা");
    expect(a.id).not.toBe(s.id);
    expect(s.chapters.length).toBe(18);
    expect(a.chapters.length).toBe(9);
    expect(s.pdfPages).toBe(102);
    expect(a.pdfPages).toBe(70);
  });
  test("every other subject has exactly one book; nine books per class 6-8, twelve for 9-10, thirty-nine in all", () => {
    expect(BOOKS.length).toBe(39);
    for (const g of [6, 7, 8]) {
      expect(BOOKS.filter((b) => b.grade === g).length).toBe(9);
      for (const s of subjectsForGrade(g).filter((x) => x.id !== "bangla-1st")) expect(booksFor(s.id, g, "bangla").length).toBe(1);
      for (const id of ["physics", "chemistry", "biology", "higher-math"] as const) expect(booksFor(id, g, "bangla").length).toBe(0);
    }
    expect(BOOKS.filter((b) => b.grade === 9).length).toBe(12);
    expect(BOOKS.some((b) => b.grade === 10)).toBe(false);
    expect(new Set(BOOKS.map((b) => b.id)).size).toBe(39);
    expect(new Set(BOOKS.map((b) => b.key)).size).toBe(39);
  });
  test("Class 8 Bangla 1st Paper is Sahitya Kanika (the counterpart of Soptoborna) plus Anandapath", () => {
    const b1 = booksFor("bangla-1st", 8, "bangla");
    expect(b1.map((b) => b.key).sort()).toEqual(["anandapath8", "sahittokonika"]);
    const sk = b1.find((b) => b.key === "sahittokonika")!;
    expect(sk.title).toBe("সাহিত্য-কণিকা");
    expect(sk.chapters.length).toBe(24);
    expect(sk.pdfPages).toBe(138);
    expect(detectBook("Sahityo Konika: who wrote the poem?", 8, "bangla")?.key).toBe("sahittokonika");
    expect(detectBook("সাহিত্য-কণিকা বইয়ের প্রথম গদ্য", 8, "bangla")?.key).toBe("sahittokonika");
    expect(detectBook("সাহিত্য-কণিকা", 7, "bangla")).toBeNull();
    expect(detectBook("আনন্দপাঠ বইয়ের গল্প", 8, "bangla")?.key).toBe("anandapath8");
  });
  test("chapters are ordered, non-overlapping and inside each book", () => {
    let n = 0;
    const ids = new Set<string>();
    for (const b of BOOKS) {
      let prevEnd = 0;
      b.chapters.forEach((c, i) => {
        expect(c.position).toBe(i + 1);
        expect(c.printedStart).toBeGreaterThan(prevEnd);
        expect(c.printedEnd).toBeGreaterThanOrEqual(c.printedStart);
        expect(c.printedEnd + b.pageOffset).toBeLessThanOrEqual(b.pdfPages);
        prevEnd = c.printedEnd;
        ids.add(c.id);
        n++;
      });
    }
    expect(n).toBe(589);
    expect(ids.size).toBe(589);
  });
  test("offerings: Classes 6-10 Bangla Medium have books; English Version is not offered", () => {
    expect(OFFERINGS.length).toBe(5);
    for (const g of [6, 7, 8, 9, 10]) {
      expect(offeringFor(g, "bangla")?.status).toBe("books_supplied");
      expect(offeringFor(g, "english" as never)).toBeNull();
    }
    expect(offeringFor(11, "bangla")).toBeNull();
    expect(SUPPORTED_GRADES).toEqual([6, 7, 8, 9, 10]);
    expect(BOOKS.every((b) => b.medium === "bangla" && [6, 7, 8, 9].includes(b.grade))).toBe(true);
  });
  test("source language is separate from medium: English papers are printed in English in the Bangla-medium set", () => {
    expect(booksFor("english-1st", 7, "bangla")[0].language).toBe("en");
    expect(booksFor("english-2nd", 7, "bangla")[0].language).toBe("en");
    expect(booksFor("science", 7, "bangla")[0].language).toBe("bn");
  });
});

describe("migration mirrors the registry", () => {
  test("seeds 8 subjects, 16 offerings, 9 books and 110 chapters", () => {
    expect((migration.match(/INSERT OR IGNORE INTO subjects /g) ?? []).length).toBe(8);
    expect((migration.match(/INSERT OR IGNORE INTO subject_offerings /g) ?? []).length).toBe(16);
    expect((migration.match(/INSERT OR IGNORE INTO textbooks /g) ?? []).length).toBe(9);
    expect((migration.match(/INSERT OR IGNORE INTO chapters /g) ?? []).length).toBe(110);
  });
  test("every registry book and chapter id is in the migration with PDF page ranges", () => {
    for (const b of BOOKS.filter((x) => x.grade === 7)) {
      expect(migration).toContain(`'${b.id}', 'nctb-2026', 7, 'bangla', '${b.subjectId}'`);
      for (const c of b.chapters) expect(migration).toContain(`'${c.id}', '${b.id}', ${c.position}, `);
      const first = b.chapters[0];
      expect(migration).toContain(`${first.printedStart + b.pageOffset}, ${first.printedEnd + b.pageOffset}, '2026`);
    }
  });
  test("is additive and guards subjects at the database level", () => {
    expect(/DROP TABLE|DELETE FROM|DROP COLUMN/i.test(migration)).toBe(false);
    expect(migration).toContain("RAISE(ABORT, 'subject_not_in_registry')");
  });
});

describe("Class 6: Charupath is Bangla 1st Paper with Anandapath; the seed migration mirrors the registry", () => {
  const g6 = BOOKS.filter((b) => b.grade === 6);
  test("Bangla 1st Paper holds Charupath and Class 6 Anandapath", () => {
    const b1 = booksFor("bangla-1st", 6, "bangla");
    expect(b1.map((b) => b.key).sort()).toEqual(["anandapath6", "charupath"]);
    const c = b1.find((b) => b.key === "charupath")!;
    expect(c.title).toBe("চারুপাঠ");
    expect(c.chapters.length).toBe(18);
    expect(c.pdfPages).toBe(110);
    expect(detectBook("Charupath: who wrote Minu?", 6, "bangla")?.key).toBe("charupath");
    expect(detectBook("চারুপাঠ বইয়ের মিনু গল্প", 6, "bangla")?.key).toBe("charupath");
    expect(detectBook("চারুপাঠ", 7, "bangla")).toBeNull();
    expect(detectBook("আনন্দপাঠ বইয়ের আদুভাই", 6, "bangla")?.key).toBe("anandapath6");
  });
  test("seeds 16 offerings, 9 books and 124 chapters, additively", () => {
    expect((grade6.match(/INSERT INTO subject_offerings/g) ?? []).length).toBe(16);
    expect((grade6.match(/INSERT INTO textbooks/g) ?? []).length).toBe(9);
    expect((grade6.match(/INSERT INTO chapters/g) ?? []).length).toBe(124);
    expect(g6.reduce((n, b) => n + b.chapters.length, 0)).toBe(124);
    expect(/DROP TABLE|DELETE FROM|DROP COLUMN|TRUNCATE/i.test(grade6)).toBe(false);
    for (const b of g6) {
      expect(grade6).toContain(`'${b.id}', 'nctb-2026', 6, 'bangla', '${b.subjectId}'`);
      for (const c of b.chapters) expect(grade6).toContain(`'${c.id}', '${b.id}', ${c.position}, `);
    }
  });
});

describe("Class 8 seed migration mirrors the registry", () => {
  const g8 = BOOKS.filter((b) => b.grade === 8);
  test("seeds 16 offerings, 9 books and 119 chapters, additively", () => {
    expect((grade8.match(/INSERT INTO subject_offerings/g) ?? []).length).toBe(16);
    expect((grade8.match(/INSERT INTO textbooks/g) ?? []).length).toBe(9);
    expect(g8.reduce((n, b) => n + b.chapters.length, 0)).toBe(119);
    expect(/DROP TABLE|DELETE FROM|DROP COLUMN|TRUNCATE/i.test(grade8)).toBe(false);
  });
  test("every Class 8 book and chapter id is in it, with PDF page ranges", () => {
    for (const b of g8) {
      expect(grade8).toContain(b.id);
      for (const c of b.chapters) expect(grade8).toContain(c.id);
      const first = b.chapters[0];
      expect(grade8).toContain(`${first.printedStart + b.pageOffset}, ${first.printedEnd + b.pageOffset}`);
    }
  });
});

describe("Classes 9-10: one book set stored at grade 9, shared by both classes; the seed migration mirrors the registry", () => {
  const g9 = BOOKS.filter((b) => b.grade === 9);
  test("Class 10 looks up the Class 9 books; no other class is mapped", () => {
    expect([6, 7, 8, 9, 10].map(bookGrade)).toEqual([6, 7, 8, 9, 9]);
    for (const id of SECONDARY) expect(booksFor(id as never, 10, "bangla").map((b) => b.id)).toEqual(booksFor(id as never, 9, "bangla").map((b) => b.id));
    expect(booksFor("science", 9, "bangla").length).toBe(0);
    expect(booksFor("physics", 10, "bangla")[0].title).toBe("পদার্থবিজ্ঞান");
    expect(booksFor("bangla-1st", 10, "bangla").map((b) => b.key).sort()).toEqual(["sahitto-910", "sohopath-910"]);
    expect(detectBook("বহিপীর নাটকের চরিত্র", 10, "bangla")?.key).toBe("sohopath-910");
    expect(detectBook("উচ্চতর গণিত বইয়ের ভেক্টর", 9, "bangla")?.key).toBe("highermath-910");
    expect(detectBook("বহিপীর", 8, "bangla")).toBeNull();
    // Ordinary words must not pick a book: "১৯৭১" (the war) and "সহপাঠী" (classmate).
    expect(detectBook("১৯৭১ সালে মুক্তিযুদ্ধ কীভাবে শুরু হয়?", 9, "bangla")).toBeNull();
    expect(detectBook("সহপাঠীকে একটি চিঠি লেখো", 10, "bangla")).toBeNull();
  });
  test("chapter counts per book, read from each printed contents page", () => {
    const n = Object.fromEntries(g9.map((b) => [b.key, b.chapters.length]));
    expect(n).toEqual({ "sahitto-910": 53, "sohopath-910": 2, "bangla2-910": 49, "english1-910": 17, "english2-910": 23, "math-910": 18, "highermath-910": 14, "physics-910": 13, "chemistry-910": 12, "biology-910": 14, "bgs-910": 15, "ict-910": 6 });
    expect(g9.every((b) => b.pageOffset === 5 && b.edition === "২০২৬ শিক্ষাবর্ষ" && b.medium === "bangla")).toBe(true);
    expect(g9.find((b) => b.key === "english1-910")!.language).toBe("en");
    expect(g9.find((b) => b.key === "physics-910")!.chapters[12].title).toBe("তেজস্ক্রিয়তা ও ইলেকট্রনিকস");
  });
  test("seeds 4 new subjects, offerings for Class 9 and Class 10, 12 books and 236 chapters, additively", () => {
    expect((grade9.match(/INSERT INTO subjects /g) ?? []).length).toBe(4);
    expect((grade9.match(/INSERT INTO subject_offerings/g) ?? []).length).toBe(44);
    for (const g of [9, 10]) for (const id of SECONDARY) expect(grade9).toContain(`VALUES (${g}, 'bangla', '${id}', 'books_supplied')`);
    expect(grade9).not.toContain("'science', 'books_supplied'");
    expect((grade9.match(/INSERT INTO textbooks/g) ?? []).length).toBe(12);
    expect((grade9.match(/INSERT INTO chapters/g) ?? []).length).toBe(236);
    expect(/DROP TABLE|DELETE FROM|DROP COLUMN|TRUNCATE|UPDATE /i.test(grade9)).toBe(false);
    for (const b of g9) {
      expect(grade9).toContain(`'${b.id}', 'nctb-2026', 9, 'bangla', '${b.subjectId}'`);
      for (const c of b.chapters) expect(grade9).toContain(`'${c.id}', '${b.id}', ${c.position}, `);
    }
    for (const s of SUBJECTS.filter((x) => x.position > 8)) expect(grade9).toContain(`('${s.id}', ${s.position}, '${s.label.en}', '${s.label.bn}')`);
  });
  test("a named subject is fitted to the student's class", () => {
    expect(detectSubject("পদার্থবিজ্ঞানের গতি অধ্যায়")).toBe("physics");
    expect(detectSubject("পদার্থ বিজ্ঞান: বল কী?")).toBe("physics");
    expect(detectSubject("উচ্চতর গণিতের ভেক্টর")).toBe("higher-math");
    expect(detectSubject("higher math vectors")).toBe("higher-math");
    expect(detectSubject("রসায়নে মোলের ধারণা")).toBe("chemistry");
    expect(detectSubject("জীববিজ্ঞানে কোষ বিভাজন")).toBe("biology");
    expect(subjectForClass("physics", 7)).toEqual({ kind: "fit", subjectId: "science" });
    expect(subjectForClass("higher-math", 8).kind).toBe("unsupported");
    expect(subjectForClass("science", 9)).toEqual({ kind: "fit", subjectId: null });
    expect(subjectForClass("physics", 10)).toEqual({ kind: "fit", subjectId: "physics" });
    const none = { subjectId: null, textbookId: null, chapterId: null };
    const r = resolveQuestionScope("উচ্চতর গণিতে সম্ভাবনা কী?", { grade: 7, medium: "bangla" }, none);
    expect(r.kind).toBe("unsupported");
    const p = resolveQuestionScope("পদার্থবিজ্ঞানে ত্বরণ কী?", { grade: 10, medium: "bangla" }, none);
    expect(p.kind === "scope" && p.ctx.subjectId === "physics").toBe(true);
    const q = resolveQuestionScope("Physics: what is acceleration?", { grade: 7, medium: "bangla" }, none);
    expect(q.kind === "scope" && q.ctx.subjectId === "science").toBe(true);
  });
});

describe("subject and book detection", () => {
  test("names of the eight subjects", () => {
    expect(detectSubject("Explain this from Bangla 1st Paper")).toBe("bangla-1st");
    expect(detectSubject("বাংলা দ্বিতীয় পত্রের সন্ধি")).toBe("bangla-2nd");
    expect(detectSubject("english 2nd paper voice change")).toBe("english-2nd");
    expect(detectSubject("বিজ্ঞানের শ্বসন অধ্যায়")).toBe("science");
    expect(detectSubject("গণিতে ভগ্নাংশ")).toBe("mathematics");
    expect(detectSubject("BGS chapter 4")).toBe("bgs");
    expect(detectSubject("আইসিটি ওয়ার্ড প্রসেসিং")).toBe("ict");
  });
  test("no false matches inside other words, and ambiguity gives no subject", () => {
    expect(detectSubject("dictionary meaning of kite")).toBeNull();
    expect(detectSubject("হিসাববিজ্ঞান কী")).toBeNull();
    expect(detectSubject("english 1st paper or english 2nd paper?")).toBeNull();
    expect(detectSubject("what is a cell")).toBeNull();
  });
  test("book titles, in Bangla and Latin script", () => {
    expect(detectBook("আনন্দপাঠ বইয়ের জিদ গল্পের মূলভাব কী?", 7, "bangla")?.key).toBe("anandapath");
    expect(detectBook("In Soptoborna, who is Mini?", 7, "bangla")?.key).toBe("soptoborna");
    expect(detectBook("English For Today unit 3", 7, "bangla")?.key).toBe("english1");
    expect(detectBook("photosynthesis", 7, "bangla")).toBeNull();
    expect(detectBook("সপ্তবর্ণা আর আনন্দপাঠ", 7, "bangla")).toBeNull();
    expect(detectBook("আনন্দপাঠ", 7, "english")).toBeNull();
  });
  test("subjects outside the eight are recognised so the tutor can decline politely", () => {
    expect(detectUnsupportedSubject("ইসলাম ও নৈতিক শিক্ষা বইয়ের প্রশ্ন")?.en).toBe("Religion and Moral Education");
    expect(detectUnsupportedSubject("হিসাববিজ্ঞান কী")?.en).toBe("Business studies");
    expect(detectUnsupportedSubject("agriculture studies chapter 2")?.en).toBe("Agriculture Studies");
    expect(detectUnsupportedSubject("What is photosynthesis?")).toBeNull();
    expect(detectUnsupportedSubject("ধর্ম মানে কী? কাবুলিওয়ালা গল্পে")).toBeNull();
  });
});

describe("question scope resolution", () => {
  const me = { grade: 7, medium: "bangla" as const };
  const none = { subjectId: null, textbookId: null, chapterId: null };
  const anandapath = BOOKS.find((b) => b.key === "anandapath")!;
  const soptoborna = BOOKS.find((b) => b.key === "soptoborna")!;
  test("a named book narrows the search to that book", () => {
    const r = resolveQuestionScope("আনন্দপাঠ বইয়ের জিদ গল্পে কী আছে?", me, none);
    expect(r.kind).toBe("scope");
    if (r.kind === "scope") { expect(r.ctx.textbookId).toBe(anandapath.id); expect(r.ctx.subjectId).toBe("bangla-1st"); expect(r.from).toBe("book"); }
  });
  test("a named book inside the selected subject narrows within it", () => {
    const r = resolveQuestionScope("Anandapath: King Lear", me, { subjectId: "bangla-1st", textbookId: null, chapterId: null });
    expect(r.kind === "scope" && r.ctx.textbookId === anandapath.id && r.from === "selected").toBe(true);
  });
  test("a book from another subject, or the other Bangla 1st book, is a conflict, never a silent switch", () => {
    expect(resolveQuestionScope("আনন্দপাঠ বইয়ের প্রশ্ন", me, { subjectId: "science", textbookId: null, chapterId: null }).kind).toBe("conflict");
    expect(resolveQuestionScope("আনন্দপাঠ বইয়ের প্রশ্ন", me, { subjectId: "bangla-1st", textbookId: soptoborna.id, chapterId: null }).kind).toBe("conflict");
  });
  test("a named subject is used only when none is selected; otherwise the selection holds", () => {
    const a = resolveQuestionScope("গণিতে লাভ-ক্ষতি কী?", me, none);
    expect(a.kind === "scope" && a.ctx.subjectId === "mathematics" && a.from === "question").toBe(true);
    const b = resolveQuestionScope("science: what is energy", me, { subjectId: "mathematics", textbookId: null, chapterId: null });
    expect(b.kind === "scope" && b.ctx.subjectId === "mathematics" && b.mentioned === "science").toBe(true);
  });
  test("an unsupported subject is declined even with a subject selected", () => {
    expect(resolveQuestionScope("Explain agriculture studies chapter 2", me, { subjectId: "science", textbookId: null, chapterId: null }).kind).toBe("unsupported");
  });
});

describe("search words", () => {
  test("a named book or subject is not itself a search word, nor are question words", () => {
    const anandapath = BOOKS.find((b) => b.key === "anandapath")!;
    expect(queryTerms(stripScopeNames("আনন্দপাঠ বইয়ে মিনি কে?", { bookId: anandapath.id }))).toEqual(["মিনি"]);
    expect(queryTerms(stripScopeNames("গণিতে লাভ-ক্ষতি কী?", { subjectId: "mathematics" }))).toEqual(["লাভ", "ক্ষতি"]);
    expect(queryTerms("Who is Mini in this chapter?")).toEqual(["mini"]);
  });
});

describe("OCR page quality", () => {
  const text = "কাবুলিওয়ালার সহিত মিনির যেদিন প্রথম সাক্ষাৎ হইয়াছিল, আমার সেই দিনের কথা মনে পড়িল। মনটা কেমন ব্যথিত হইয়া উঠিল। ".repeat(2);
  test("confident pages are indexed; very low confidence is held back", () => {
    expect(classifyOcrPage(text, 91).quality).toBe("ok");
    expect(indexable(classifyOcrPage(text, OCR_MIN_CONFIDENCE - 1).quality)).toBe(false);
    expect(classifyOcrPage("  ", 90).quality).toBe("empty");
    expect(classifyOcrPage("৬৫", 90).quality).toBe("empty");
    expect(classifyOcrPage("ফর্মা-৪, আনন্দপাঠ, ৭ম শ্রেণি", 90).quality).toBe("low_text");
  });
});
