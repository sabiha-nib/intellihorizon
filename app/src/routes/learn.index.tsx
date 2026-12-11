import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { BookStatus, EmptyState } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { Icon } from "../components/universe/icons";
import { bnDigits } from "../components/universe/learning";
import { getCatalog } from "../lib/api/learning.functions";
import { bnClass, gradesText } from "../lib/curriculum/registry";
import { percent } from "../lib/learning/dashboard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/learn/")({
  head: () => ({ meta: [{ title: "Learning Library | IntelliHorizon" }] }),
  component: Learn,
});

type Cat = Extract<Awaited<ReturnType<typeof getCatalog>>, { ok: true }>;

/**
 * The Learning Library: the student's NCTB subjects, their real books and chapter counts, and verified completion.
 * Teaching happens chapter by chapter (chapter page → IntelliTutor, grounded in the book; practice; completion).
 * Nothing here is generated: titles and counts come from the textbook registry, answer-key sections excluded.
 */
function Learn() {
  const { tx, t, lang } = useLearner();
  const medium = "bangla" as const; // Bangla Medium is the only supported medium.
  const [data, setData] = useState<Cat | null>(null);
  const [err, setErr] = useState(false);
  const load = () => {
    setData(null);
    setErr(false);
    void call(getCatalog({ data: { grade: null, medium } })).then((r) => (r.ok ? setData(r as Cat) : setErr(true)));
  };
  useEffect(load, []);
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const chaptersOf = (s: Cat["subjects"][number]) => s.books.reduce((n, b) => n + Number(b.chapters ?? 0), 0);
  const subjects = data?.subjects.filter((s) => s.books.length > 0) ?? [];
  const missing = data?.subjects.filter((s) => s.books.length === 0) ?? [];

  return (
    <PaperPage>
      <main className="mx-auto w-full max-w-[1120px] space-y-8 px-4 pt-4 md:px-8 md:pt-10">
        <header className="max-w-[62ch]">
          <p className="ih-kicker text-ink-low">{data ? tx(`Class ${data.grade} · NCTB 2026 · Bangla Medium`, `${bnClass(data.grade)} শ্রেণি · এনসিটিবি ২০২৬ · বাংলা মাধ্যম`) : tx("NCTB 2026 · Bangla Medium", "এনসিটিবি ২০২৬ · বাংলা মাধ্যম")}</p>
          <h1 className="mt-2 font-display text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink md:text-[40px]">{tx("Learning Library", "লার্নিং লাইব্রেরি")}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-mid">{tx("Your textbooks, chapter by chapter. Open a subject to see its real chapters and what you've completed.", "তোমার পাঠ্যবই, অধ্যায় ধরে ধরে। বিষয় খুলে আসল অধ্যায়গুলো আর তুমি কী শেষ করেছ দেখো।")}</p>
        </header>

        {data && data.profileGrade !== null && data.profileGrade !== data.grade && (
          <p className="rounded-[14px] border border-line bg-sheet p-4 text-[15px] text-ink-mid">{tx(`Your profile says Class ${data.profileGrade}. Only Classes ${gradesText("en")} have textbooks so far, so these are the Class ${data.grade} books.`, `তোমার প্রোফাইলে ${data.profileGrade} শ্রেণি। এখন পর্যন্ত শুধু ${gradesText("bn")} শ্রেণির পাঠ্যবই আছে, তাই এগুলো ${bnClass(data.grade)} শ্রেণির বই।`)}</p>
        )}

        {/* How a chapter is learned here: the four steps the product actually supports. */}
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={tx("How to learn a chapter", "একটি অধ্যায় কীভাবে শিখবে")}>
          {[
            { n: 1, icon: "book" as const, en: ["Read", "Open the chapter in your book."], bn: ["পড়ো", "বইয়ে অধ্যায়টি খোলো।"] },
            { n: 2, icon: "tutor" as const, en: ["Understand", "IntelliTutor explains it step by step, citing the book."], bn: ["বোঝো", "ইন্টেলিটিউটর বই থেকে উদ্ধৃতি দিয়ে ধাপে ধাপে বোঝায়।"] },
            { n: 3, icon: "practice" as const, en: ["Practise", "Answer checked questions and fix mistakes."], bn: ["অনুশীলন", "যাচাই করা প্রশ্নের উত্তর দাও, ভুল শোধরাও।"] },
            { n: 4, icon: "check" as const, en: ["Complete", "Mark it done once your answers show it."], bn: ["সম্পন্ন", "উত্তরে প্রমাণ হলে ‘সম্পন্ন’ চিহ্নিত করো।"] },
          ].map((x) => (
            <li key={x.n} className="flex items-start gap-3 rounded-[14px] border border-line bg-sheet p-4">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${x.n === 4 ? "bg-sage-soft text-sage" : "bg-pink-soft text-pink-text"}`}><Icon name={x.icon} size={17} /></span>
              <span>
                <span className="block font-display text-[15px] font-bold text-ink">{lang === "bn" ? x.bn[0] : x.en[0]}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-ink-mid">{lang === "bn" ? x.bn[1] : x.en[1]}</span>
              </span>
            </li>
          ))}
        </ol>

        {err && <EmptyState title={tx("Couldn't load the subjects", "বিষয়গুলো লোড হয়নি")} body={tx("Check your connection and try again.", "সংযোগ দেখে আবার চেষ্টা করো।")} action={<button type="button" onClick={load} className="ih-btn-quiet">{tx("Try again", "আবার চেষ্টা করো")}</button>} />}
        {!err && data === null && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="ih-panel h-44 animate-pulse motion-reduce:animate-none" />)}
          </div>
        )}

        {data && (
          <section aria-labelledby="subj-h" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="subj-h" className="font-display text-[20px] font-bold text-ink">{tx("Subjects", "বিষয়")}</h2>
              <p className="text-[13px] text-ink-low" aria-live="polite">
                {data.offering?.status === "books_not_supplied" ? t(data.offering.note) : tx(`${data.books.length} books`, `${num(data.books.length)}টি বই`)}
              </p>
            </div>
            {subjects.length === 0 ? (
              <EmptyState title={tx("No books for your class yet", "তোমার শ্রেণির বই এখনো নেই")} body={tx("Books appear here once they are imported.", "বই যোগ হলে এখানে দেখা যাবে।")} />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="library-subjects">
                {subjects.map((s) => {
                  const total = chaptersOf(s);
                  const done = data.completed ? (data.completed[s.id] ?? 0) : null;
                  const pct = done !== null ? percent(done, total) : null;
                  return (
                    <li key={s.id}>
                      <Link to="/subjects/$subjectId" params={{ subjectId: s.id }} search={{ medium }} className="ih-card-link ih-panel group flex h-full flex-col p-5" data-testid="library-subject">
                        <div className="flex items-start justify-between gap-3">
                          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-[12px]" style={{ background: `${s.hue}22`, color: s.hue }}>
                            <Icon name="book" size={21} />
                          </span>
                          <Icon name="arrow" size={16} className="mt-1 text-ink-low transition-transform duration-200 group-hover:translate-x-0.5" />
                        </div>
                        <span className="mt-4 block font-display text-[18px] font-bold leading-snug text-ink">{t(s.label)}</span>
                        <span className="block text-[13px] text-ink-low">{t({ en: s.label.bn, bn: s.label.en })}</span>
                        <span className="mt-3 block space-y-1">
                          {s.books.map((b) => (
                            <span key={b.id} className="flex items-center gap-2 text-[13px] text-ink-mid">
                              <span className="truncate" lang={b.language}>{b.title}</span>
                              <BookStatus status={b.status} />
                            </span>
                          ))}
                        </span>
                        <span className="mt-auto block pt-4">
                          <span className="flex items-center justify-between text-[12.5px] text-ink-low">
                            <span>{tx(`${total} chapters`, `${num(total)}টি অধ্যায়`)}</span>
                            {done !== null && <span className="font-semibold text-sage">{tx(`${done} completed`, `${num(done)}টি সম্পন্ন`)}</span>}
                          </span>
                          <span className="ih-track mt-1.5 block h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                            {pct !== null && pct > 0 && <span className="block h-full rounded-full bg-sage-fill" style={{ width: `${pct}%` }} />}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {missing.length > 0 && (
              <p className="text-[13px] text-ink-low">{tx("Not added yet: ", "এখনো যোগ হয়নি: ")}{missing.map((s) => t(s.short)).join(", ")}</p>
            )}
          </section>
        )}

        <section className="grid gap-3 sm:grid-cols-2" aria-label={tx("More ways to learn", "শেখার আরও উপায়")}>
          <Link to="/formulas" className="ih-card-link ih-panel flex items-center gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-lilac text-ink"><Icon name="pen" size={19} /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-bold text-ink">FormulaVault</span><span className="block text-[13px] text-ink-mid">{tx("Maths and science formulas by class and chapter", "শ্রেণি ও অধ্যায় ধরে গণিত ও বিজ্ঞানের সূত্র")}</span></span>
            <Icon name="arrow" size={16} className="text-ink-low" />
          </Link>
          <Link to="/knowledge-map" className="ih-card-link ih-panel flex items-center gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-lilac text-ink"><Icon name="map" size={19} /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[16px] font-bold text-ink">KnowledgeMap</span><span className="block text-[13px] text-ink-mid">{tx("Every chapter, coloured by what your answers show", "প্রতিটি অধ্যায়, তোমার উত্তরের প্রমাণ অনুযায়ী রঙে")}</span></span>
            <Icon name="arrow" size={16} className="text-ink-low" />
          </Link>
        </section>
        <p className="text-[12px] text-ink-low">{tx("Books are the owner-supplied NCTB PDFs. The tutor searches a book only after its text is imported and approved. Answer-key pages at the back of a book are not listed as chapters.", "বইগুলো মালিকের দেওয়া এনসিটিবি পিডিএফ। লেখা আমদানি ও অনুমোদনের পরেই টিউটর বইয়ে খোঁজে। বইয়ের শেষের উত্তরমালা অধ্যায় হিসেবে দেখানো হয় না।")}</p>
      </main>
    </PaperPage>
  );
}
