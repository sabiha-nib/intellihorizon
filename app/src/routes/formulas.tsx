import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { call } from "../components/auth/messages";
import { MathText } from "../components/app/MathText";
import { EmptyState } from "../components/app/kit";
import { StudioPage } from "../components/app/studio-kit";
import { CURATED_FORMULAS, FORMULA_SUBJECT_LABEL, type CuratedFormula, type FormulaSubject } from "../content/formulas";
import { listFormulas } from "../lib/api/studio.functions";
import { bookGrade } from "../lib/curriculum/registry";
import { filterFormulas, type GradeFilter } from "../lib/learning/formula-filter";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/formulas")({
  head: () => ({ meta: [{ title: "FormulaVault | IntelliHorizon" }] }),
  component: Formulas,
});

type F = { id: string; name: string; name_en: string | null; expression: string; variables: string | null; explanation: string | null; example: string | null; printed_page: number | null; provenance: string; review_status: string; chapter_title: string; book_title: string; passage_text: string | null };

const GRADES: { id: GradeFilter; en: string; bn: string }[] = [
  { id: "all", en: "All classes", bn: "সব শ্রেণি" },
  { id: 6, en: "Class 6", bn: "৬ষ্ঠ" },
  { id: 7, en: "Class 7", bn: "৭ম" },
  { id: 8, en: "Class 8", bn: "৮ম" },
  { id: 9, en: "Class 9–10", bn: "৯ম–১০ম" },
];

function Formulas() {
  const { tx, t, lang, account } = useLearner();
  const [verified, setVerified] = useState<F[] | null>(null);
  const own = account?.grade ? (bookGrade(account.grade) as GradeFilter) : "all";
  const [grade, setGrade] = useState<GradeFilter>(GRADES.some((g) => g.id === own) ? own : "all");
  const [subject, setSubject] = useState<FormulaSubject | "all">("all");
  const [chapter, setChapter] = useState<string>("all");
  const [q, setQ] = useState("");
  useEffect(() => { void call(listFormulas()).then((r) => setVerified(r.ok ? r.formulas : [])); }, []);

  const inGrade = useMemo(() => filterFormulas(CURATED_FORMULAS, { grade, subject: "all", chapter: "all", q: "" }), [grade]);
  const subjects = [...new Set(inGrade.map((f) => f.subject))];
  const inSubject = subject === "all" ? inGrade : inGrade.filter((f) => f.subject === subject);
  const chapters = [...new Map(inSubject.map((f) => [f.chapterId, f.chapterTitle])).entries()];
  const list = filterFormulas(CURATED_FORMULAS, { grade, subject, chapter, q });
  const groups = [...list.reduce((m, f) => m.set(f.chapterId, [...(m.get(f.chapterId) ?? []), f]), new Map<string, CuratedFormula[]>()).values()];
  const vList = (verified ?? []).filter((f) => !q.trim() || `${f.name} ${f.name_en ?? ""} ${f.expression}`.toLowerCase().includes(q.trim().toLowerCase()));
  const chip = (on: boolean) => `inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[14px] font-semibold transition-colors ${on ? "border-transparent bg-[#fce7f3] text-[#191d23]" : "border-line text-ink-mid hover:border-line-strong hover:text-ink"}`;

  return (
    <StudioPage needsAccount={false} next="/formulas" title={tx("FormulaVault", "সূত্র ভান্ডার")} subtitle={tx("Maths and science formulas for NCTB Classes 6–10, by class and chapter. Each card says how far it has been checked.", "এনসিটিবি ৬ষ্ঠ–১০ম শ্রেণির গণিত ও বিজ্ঞানের সূত্র, শ্রেণি ও অধ্যায় ধরে। প্রতিটি কার্ডে লেখা আছে কতটা যাচাই হয়েছে।")}>
      <div className="space-y-3" role="search">
        <label className="sr-only" htmlFor="fq">{tx("Search formulas", "সূত্র খোঁজো")}</label>
        <input id="fq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search: velocity, ঘনত্ব, log, area…", "খোঁজো: বেগ, ঘনত্ব, log, ক্ষেত্রফল…")} className="h-12 w-full rounded-[14px] border border-line bg-sheet px-4 text-[16px] text-ink outline-none focus:border-line-strong" data-testid="formula-search" />
        <div className="ih-chiprow -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={tx("Class", "শ্রেণি")}>
          {GRADES.map((g) => <button key={g.id} type="button" role="radio" aria-checked={grade === g.id} onClick={() => { setGrade(g.id); setSubject("all"); setChapter("all"); }} className={chip(grade === g.id)}>{lang === "bn" ? g.bn : g.en}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="ih-chiprow -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={tx("Subject", "বিষয়")}>
            <button type="button" role="radio" aria-checked={subject === "all"} onClick={() => { setSubject("all"); setChapter("all"); }} className={chip(subject === "all")}>{tx("All subjects", "সব বিষয়")}</button>
            {subjects.map((s) => <button key={s} type="button" role="radio" aria-checked={subject === s} onClick={() => { setSubject(s); setChapter("all"); }} className={chip(subject === s)}>{t(FORMULA_SUBJECT_LABEL[s])}</button>)}
          </div>
          <label className="sr-only" htmlFor="fch">{tx("Chapter", "অধ্যায়")}</label>
          <select id="fch" value={chapter} onChange={(e) => setChapter(e.target.value)} className="h-9 max-w-full rounded-full border border-line bg-sheet px-3 text-[14px] text-ink" data-testid="formula-chapter">
            <option value="all">{tx("All chapters", "সব অধ্যায়")}</option>
            {chapters.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </div>
        <p className="text-[13px] text-ink-low" aria-live="polite" data-testid="formula-count">{tx(`${list.length} formulas`, `${list.length}টি সূত্র`)}</p>
      </div>

      {vList.length > 0 && (
        <section aria-labelledby="ver-h" className="space-y-3">
          <h2 id="ver-h" className="font-display text-[18px] font-bold text-ink">{tx("Verified against your book", "তোমার বইয়ের সঙ্গে যাচাই করা")}</h2>
          <ul className="grid gap-3 md:grid-cols-2">{vList.map((f) => <VerifiedCard key={f.id} f={f} />)}</ul>
        </section>
      )}

      {groups.length === 0 ? (
        <EmptyState title={tx("No formulas match", "কোনো সূত্র মেলেনি")} body={tx("Try another word, or choose All classes.", "অন্য শব্দে খোঁজো, অথবা সব শ্রেণি বেছে নাও।")} />
      ) : (
        <div className="space-y-8" data-testid="formula-groups">
          {groups.map((g) => (
            <section key={g[0].chapterId} aria-label={g[0].chapterTitle}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-[18px] font-bold text-ink" lang="bn">{g[0].chapterTitle}</h2>
                <p className="text-[13px] text-ink-low">{t(FORMULA_SUBJECT_LABEL[g[0].subject])} · {g[0].grade === 9 ? tx("Class 9–10", "৯ম–১০ম শ্রেণি") : tx(`Class ${g[0].grade}`, `${GRADES.find((x) => x.id === g[0].grade)?.bn} শ্রেণি`)}</p>
                <Link to="/chapters/$chapterId" params={{ chapterId: g[0].chapterId }} className="text-[13px] font-semibold text-ink underline-offset-4 hover:underline">{tx("Open chapter", "অধ্যায় খোলো")}</Link>
              </div>
              <ul className="grid gap-3 md:grid-cols-2">{g.map((f) => <FormulaCard key={f.id} f={f} />)}</ul>
            </section>
          ))}
        </div>
      )}

      <div className="rounded-[14px] border border-line p-4 text-[13px] leading-relaxed text-ink-mid">
        <p className="font-semibold text-ink">{tx("About these formulas", "এই সূত্রগুলো সম্পর্কে")}</p>
        <p className="mt-1">{tx("Each one is a standard formula placed in the real NCTB chapter where it is taught. They were checked for mathematical correctness, but not yet matched to a printed page, so no page number is shown. Your book may use different letters for the same quantity. Formulas a reviewer checks against the book appear under “Verified against your book”, with the page.", "প্রতিটি একটি প্রচলিত সূত্র, এনসিটিবির যে আসল অধ্যায়ে পড়ানো হয় সেখানে রাখা। গাণিতিক শুদ্ধতা যাচাই করা হয়েছে, তবে ছাপা পৃষ্ঠার সঙ্গে এখনো মেলানো হয়নি, তাই পৃষ্ঠা নম্বর দেখানো হয় না। তোমার বইয়ে একই রাশির জন্য ভিন্ন অক্ষর থাকতে পারে। পর্যালোচক বইয়ের সঙ্গে যাচাই করলে সূত্রটি পৃষ্ঠাসহ “তোমার বইয়ের সঙ্গে যাচাই করা” অংশে আসে।")}</p>
      </div>
      <p className="text-sm"><Link to="/cards" className="font-semibold underline underline-offset-4">{tx("Practise recall with MemoryCards", "মেমরি কার্ডে মনে রাখার অনুশীলন করো")}</Link></p>
    </StudioPage>
  );
}

function FormulaCard({ f }: { f: CuratedFormula }) {
  const { tx, t, lang } = useLearner();
  const details = (f.symbols?.length ?? 0) > 0 || f.units || f.condition || f.note || f.example;
  return (
    <li className="ih-panel flex flex-col p-5" data-testid="formula" data-status={f.status}>
      <h3 className="font-display text-[16px] font-bold leading-snug text-ink">{t(f.name)}</h3>
      <p className="text-[12.5px] text-ink-low" lang={lang === "bn" ? "en" : "bn"}>{lang === "bn" ? f.name.en : f.name.bn}</p>
      <div className="math mt-3 overflow-x-auto rounded-[12px] bg-lilac px-4 py-3 text-[19px] leading-relaxed text-ink" data-testid="formula-expr">
        <MathText commands text={f.expr} />
      </div>
      {details && (
        <details className="group mt-3 text-[14px]">
          <summary className="cursor-pointer list-none font-semibold text-ink-mid hover:text-ink [&::-webkit-details-marker]:hidden"><span aria-hidden className="mr-1 inline-block transition-transform group-open:rotate-90">›</span>{tx("Symbols, units and conditions", "চিহ্ন, একক ও শর্ত")}</summary>
          <div className="mt-2 space-y-2 text-ink-mid">
            {f.symbols && f.symbols.length > 0 && (
              <ul className="space-y-0.5">{f.symbols.map((s) => <li key={s.s}><span className="math font-semibold text-ink">{s.s}</span> — {t(s.m)}</li>)}</ul>
            )}
            {f.units && <p><span className="font-semibold text-ink">{tx("Units: ", "একক: ")}</span>{f.units}</p>}
            {f.condition && <p><span className="font-semibold text-ink">{tx("When it applies: ", "কখন খাটে: ")}</span>{t(f.condition)}</p>}
            {f.note && <p>{t(f.note)}</p>}
            {f.example && <p><span className="font-semibold text-ink">{tx("Example: ", "উদাহরণ: ")}</span>{t(f.example)}</p>}
          </div>
        </details>
      )}
      <p className="mt-auto pt-3 text-[12px] text-ink-low">
        <span className="mr-1.5 inline-block rounded-full border border-line px-2 py-0.5">{tx("Chapter-mapped · page not yet verified", "অধ্যায়ে স্থাপিত · পৃষ্ঠা এখনো যাচাই হয়নি")}</span>
      </p>
    </li>
  );
}

function VerifiedCard({ f }: { f: F }) {
  const { tx } = useLearner();
  const vars = f.variables ? (JSON.parse(f.variables) as { symbol: string; meaning: string }[]) : [];
  return (
    <li className="ih-panel space-y-2 p-5" data-testid="formula-verified">
      <h3 className="font-display text-[16px] font-bold text-ink" lang="bn">{f.name}</h3>
      {f.name_en && <p className="text-[12.5px] text-ink-low">{f.name_en}</p>}
      <div className="math rounded-[12px] bg-lilac px-4 py-3 text-[19px] text-ink" lang="bn"><MathText commands text={f.expression} /></div>
      {vars.length > 0 && <ul className="text-[14px] text-ink-mid">{vars.map((v) => <li key={v.symbol} lang="bn"><MathText commands text={`$${v.symbol}$`} />: {v.meaning}</li>)}</ul>}
      {f.explanation && <p lang="bn" className="text-[14px] leading-relaxed text-ink-mid">{f.explanation}</p>}
      {f.example && <p lang="bn" className="text-[14px] text-ink-mid">{tx("Book example: ", "বইয়ের উদাহরণ: ")}{f.example}</p>}
      <p className="text-[12px] text-ink-low">
        <span className="mr-1.5 inline-block rounded-full bg-sage-soft px-2 py-0.5 font-semibold text-sage">{f.review_status === "teacher_reviewed" ? tx("Teacher reviewed", "শিক্ষক পর্যালোচিত") : tx("Checked against the book", "বইয়ের সঙ্গে যাচাই করা")}</span>
        {f.book_title} · {f.chapter_title}{f.printed_page ? tx(` · printed page ${f.printed_page}`, ` · ছাপা পৃষ্ঠা ${f.printed_page}`) : ""}
      </p>
      {f.passage_text && <details className="text-[14px]"><summary className="cursor-pointer font-semibold text-ink-mid">{tx("Show the textbook passage", "পাঠ্যবইয়ের অংশ দেখাও")}</summary><blockquote lang="bn" className="mt-2 border-l-[3px] border-line-strong pl-3.5 leading-[1.75] text-ink-mid">{f.passage_text}</blockquote></details>}
    </li>
  );
}
