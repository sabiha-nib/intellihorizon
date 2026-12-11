// Curriculum scope (13 Dec 2026 release): NCTB Bangla Medium only, Classes 6-10; Classes 9-10 offer the Science
// group only. English Version is not selectable anywhere; the English subject (English 1st and 2nd Paper) stays.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { CURRICULA } from "../src/lib/auth/config";
import { validateProfile } from "../src/lib/auth/validation";
import { mediumForCurriculum } from "../src/lib/curriculum/config";
import { APP_SCOPE_LINE, SUPPORTED_MEDIA, buildMatrix } from "../src/lib/curriculum/scope";
import { BOOKS, OFFERINGS, SUPPORTED_GRADES, detectUnsupportedSubject, subjectIdsForGrade } from "../src/lib/curriculum/registry";

const profile = (curriculum: string) => ({ school: "", country: "OTHER", district: "", region: "", grade: 7, curriculum, curriculumOther: "", curriculumOtherText: "" });

describe("Bangla Medium is the only supported medium", () => {
  test("signup and profile offer NCTB Bangla Medium (and 'another curriculum'), never English Version", () => {
    expect(CURRICULA.map((c) => c.id)).toEqual(["nctb-bangla", "other"]);
    expect(JSON.stringify(CURRICULA)).not.toMatch(/English Version|ইংলিশ ভার্সন/);
  });
  test("the server refuses an English Version profile even if a client sends one", () => {
    expect(validateProfile(profile("nctb-english") as never).curriculum).toBe("curriculum_invalid");
    expect(validateProfile(profile("nctb-bangla") as never).curriculum).toBeUndefined();
  });
  test("a legacy English Version profile maps to no NCTB books, not to English-version text", () => {
    expect(mediumForCurriculum("nctb-english")).toBeNull();
    expect(mediumForCurriculum("nctb-bangla")).toBe("bangla");
  });
  test("offerings, app media, scope line and availability matrix are Bangla Medium only", () => {
    expect(OFFERINGS.every((o) => o.medium === "bangla")).toBe(true);
    expect(SUPPORTED_MEDIA.map((m) => m.id)).toEqual(["bangla"]);
    expect(APP_SCOPE_LINE.en).toMatch(/Bangla Medium/);
    expect(APP_SCOPE_LINE.en).not.toMatch(/English Version/);
    expect(buildMatrix([]).every((c) => c.medium === "bangla")).toBe(true);
  });
  test("every registered textbook is a Bangla Medium book", () => {
    expect(BOOKS.length).toBeGreaterThan(0);
    expect(BOOKS.every((b) => b.medium === "bangla")).toBe(true);
  });
  test("no English Version selector remains in the app's routes and components (landing page excluded)", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, f.name);
        if (f.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f.name) && !p.endsWith("components/home/Home.tsx") && !p.endsWith("routes/index.tsx") && !p.endsWith("routeTree.gen.ts")) {
          const s = readFileSync(p, "utf8");
          if (/nctb-english|data-medium=\{?"english|value="english"|\["bangla", "english"\]/.test(s)) hits.push(p);
        }
      }
    };
    walk(join(import.meta.dir, "../src"));
    expect(hits).toEqual([]);
  });
});

describe("the English subject stays", () => {
  test("English 1st and 2nd Paper are offered in every class 6-10", () => {
    for (const g of [6, 7, 8, 9, 10]) {
      expect(subjectIdsForGrade(g)).toContain("english-1st");
      expect(subjectIdsForGrade(g)).toContain("english-2nd");
    }
  });
  test("English-language books for the English subject are still registered", () => {
    expect(BOOKS.some((b) => b.subjectId.startsWith("english") && b.language === "en")).toBe(true);
  });
});

describe("classes and groups", () => {
  test("Classes 6-10 are supported", () => {
    expect(SUPPORTED_GRADES).toEqual([6, 7, 8, 9, 10]);
  });
  test("Classes 6-8 keep their eight subjects", () => {
    for (const g of [6, 7, 8]) expect([...subjectIdsForGrade(g)].sort()).toEqual(["bangla-1st", "bangla-2nd", "bgs", "english-1st", "english-2nd", "ict", "mathematics", "science"].sort());
  });
  test("Classes 9-10 offer the Science group: Physics, Chemistry, Biology, Higher Mathematics plus the common subjects", () => {
    for (const g of [9, 10]) expect([...subjectIdsForGrade(g)].sort()).toEqual(["bangla-1st", "bangla-2nd", "bgs", "biology", "chemistry", "english-1st", "english-2nd", "higher-math", "ict", "mathematics", "physics"].sort());
  });
  test("no Humanities or Business Studies subject is offered or registered", () => {
    const groupOnly = /(accounting|finance|business|history|geography|civics|economics|হিসাববিজ্ঞান|ফিন্যান্স|ব্যবসায়|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি)/i;
    for (const g of [9, 10]) expect(subjectIdsForGrade(g).some((id) => groupOnly.test(id))).toBe(false);
    expect(BOOKS.filter((b) => b.grade === 9).some((b) => groupOnly.test(b.key) || groupOnly.test(b.titleLatin))).toBe(false);
  });
  test("this release adds no new 'unsupported subject' triggers (they stop the tutor from teaching)", () => {
    // Pre-existing behaviour, unchanged: naming a Business Studies paper is answered with a "not offered" note.
    expect(detectUnsupportedSubject("Accounting er debit credit ki?")?.en).toBe("Business studies");
    // Humanities topics and ordinary BGS questions are not caught, so the tutor still teaches them.
    expect(detectUnsupportedSubject("পৌরনীতি ও নাগরিকতা কী?")).toBeNull();
    expect(detectUnsupportedSubject("Humanities group er subject gulo ki?")).toBeNull();
    expect(detectUnsupportedSubject("বাংলাদেশের মুক্তিযুদ্ধ কবে শুরু হয়?")).toBeNull();
  });
});

describe("Class 9-10 formula OCR is never shown unchecked", () => {
  test("Higher Mathematics, Physics and Chemistry passages with formulas are held for review, like Mathematics", async () => {
    const { checkPassage } = await import("../src/lib/curriculum/quality");
    const base = { confidence: 92, printedPage: 12, inChapter: true, duplicate: false };
    const formula = "বল F = ma, যেখানে m ভর এবং a ত্বরণ। যদি m = 2 kg এবং a = 3 m/s² হয়, তবে F = 6 N হবে। এটি নিউটনের দ্বিতীয় সূত্র।";
    for (const subjectKey of ["mathematics", "higher-math", "physics", "chemistry"]) {
      const q = checkPassage({ ...base, text: formula, subjectKey });
      expect(q.flags).toContain("math_unverified");
      expect(q.blocked).toBe(true);
      expect(checkPassage({ ...base, text: formula, subjectKey, mathConfirmed: true }).flags).not.toContain("math_unverified");
    }
    // Prose without expressions in a non-formula subject is not held.
    const prose = "বাংলাদেশের মুক্তিযুদ্ধ ১৯৭১ সালে সংঘটিত হয়েছিল এবং এই যুদ্ধে দেশের মানুষ স্বাধীনতার জন্য লড়াই করেছিল।";
    expect(checkPassage({ ...base, text: prose, subjectKey: "bgs" }).blocked).toBe(false);
  });
});
