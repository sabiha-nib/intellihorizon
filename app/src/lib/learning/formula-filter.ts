// FormulaVault filtering: pure, so it can be unit-tested without a browser.
import type { CuratedFormula, FormulaSubject } from "../../content/formulas";

export type GradeFilter = "all" | 6 | 7 | 8 | 9;

const norm = (s: string) => s.normalize("NFC").toLowerCase();

export function filterFormulas(all: CuratedFormula[], f: { grade: GradeFilter; subject: FormulaSubject | "all"; chapter: string; q: string }): CuratedFormula[] {
  const q = norm(f.q.trim());
  return all.filter(
    (x) =>
      (f.grade === "all" || x.grade === f.grade) &&
      (f.subject === "all" || x.subject === f.subject) &&
      (f.chapter === "all" || x.chapterId === f.chapter) &&
      (!q || norm(`${x.name.en} ${x.name.bn} ${x.expr} ${x.chapterTitle} ${(x.symbols ?? []).map((s) => `${s.s} ${s.m.en} ${s.m.bn}`).join(" ")}`).includes(q)),
  );
}
