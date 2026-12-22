import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SubjectPic } from "../components/universe/ModulePics";
import { HeroPic } from "../components/universe/HeroPic";

import { call } from "../components/auth/messages";
import { EmptyState } from "../components/app/kit";
import { STATE_NEXT, StateChip, StepMeter } from "../components/app/ChapterPath";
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

const GROUPS = [
  { en: "Languages", bn: "ভাষা", ids: ["bangla-1st", "bangla-2nd", "english-1st", "english-2nd"] },
  { en: "Mathematics", bn: "গণিত", ids: ["mathematics", "higher-math"] },
  { en: "Science", bn: "বিজ্ঞান", ids: ["physics", "chemistry", "biology", "science"] },
  { en: "Society and technology", bn: "সমাজ ও প্রযুক্তি", ids: ["bgs", "ict"] },
];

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
        <header className="flex items-center gap-4"><HeroPic id="library" /><div className="max-w-[62ch]">
          <p className="ih-kicker text-ink-low">{data ? tx(`Class ${data.grade} · NCTB 2026 · Bangla Medium`, `${bnClass(data.grade)} শ্রেণি · এনসিটিবি ২০২৬ · বাংলা মাধ্যম`) : tx("NCTB 2026 · Bangla Medium", "এনসিটিবি ২০২৬ · বাংলা মাধ্যম")}</p>
          <h1 className="mt-2 font-display text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink md:text-[40px]">{tx("Learning Library", "লার্নিং লাইব্রেরি")}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-mid">{tx("Your textbooks, chapter by chapter. Open a subject to see its real chapters and what you've completed.", "তোমার পাঠ্যবই, অধ্যায় ধরে ধরে। বিষয় খুলে আসল অধ্যায়গুলো আর তুমি কী শেষ করেছ দেখো।")}</p>
        </div></header>

        {data && data.profileGrade !== null && data.profileGrade !== data.grade && (
          <p className="rounded-[14px] border border-line bg-sheet p-4 text-[15px] text-ink-mid">{tx(`Your profile says Class ${data.profileGrade}. Only Classes ${gradesText("en")} have textbooks so far, so these are the Class ${data.grade} books.`, `তোমার প্রোফাইলে ${data.profileGrade} শ্রেণি। এখন পর্যন্ত শুধু ${gradesText("bn")} শ্রেণির পাঠ্যবই আছে, তাই এগুলো ${bnClass(data.grade)} শ্রেণির বই।`)}</p>
        )}

        {/* Continue where you left off: the chapter opened or practised most recently and not yet complete. Without one,
            the first subject's first chapter, so a new student always has one obvious place to begin. */}
        {data && (() => {
          const firstSubject = subjects[0]?.id;
          const pick = data.path.resume ?? data.path.stayWith ?? (firstSubject ? data.path.next[firstSubject] : null);
          if (!pick) return null;
          const subj = subjects.find((x) => x.id === pick.subject);
          const resuming = !!data.path.resume;
          return (
            <section className="ih-pcard ih-continue flex flex-wrap items-center gap-5 p-5 md:p-6" data-testid="library-continue" aria-labelledby="cont-h">
              {subj && <SubjectPic id={subj.id} size={64} />}
              <div className="min-w-0 flex-1">
                <p id="cont-h" className="text-[13px] font-semibold text-pink-text">{resuming ? tx("Continue where you left off", "যেখানে থেমেছিলে সেখান থেকে") : data.path.stayWith ? tx("Up next", "এরপর") : tx("Start here", "এখান থেকে শুরু করো")}{subj ? ` · ${t(subj.label)}` : ""}</p>
                <h2 className="mt-1 font-display text-[22px] font-bold leading-snug text-ink">{pick.label ? `${pick.label}: ` : ""}{pick.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-ink-mid"><StateChip state={pick.state} /><StepMeter state={pick.state} />{pick.attempts > 0 && <span className="tabular-nums">{tx(`${pick.correct} of ${pick.attempts} right`, `${num(pick.attempts)}টির ${num(pick.correct)}টি সঠিক`)}</span>}</div>
              </div>
              <Link to="/chapters/$chapterId" params={{ chapterId: pick.id }} className="ih-cta" data-testid="library-continue-go">{t(STATE_NEXT[pick.state])}</Link>
            </section>
          );
        })()}

        {/* How every chapter works here: the same three steps the chapter page walks through. */}
        <ol className="ih-howto" aria-label={tx("How a chapter works", "একটি অধ্যায় কীভাবে শেষ করবে")}>
          {[
            [tx("Learn", "শেখো"), tx("with IntelliTutor, from your textbook", "ইন্টেলিটিউটরের সঙ্গে, তোমার পাঠ্যবই থেকে")],
            [tx("Practise", "অনুশীলন"), tx(`${5} checked questions or more`, "অন্তত ৫টি যাচাই করা প্রশ্ন")],
            [tx("Complete", "সম্পন্ন"), tx("once 60% or more are right", "৬০% বা তার বেশি সঠিক হলে")],
          ].map(([a, b], i) => (
            <li key={i}><span className="ih-howto-n">{num(i + 1)}</span><span><b>{a}</b> {b}</span></li>
          ))}
        </ol>

        {err && <EmptyState title={tx("Couldn't load the subjects", "বিষয়গুলো লোড হয়নি")} body={tx("Check your connection and try again.", "সংযোগ দেখে আবার চেষ্টা করো।")} action={<button type="button" onClick={load} className="ih-btn-quiet">{tx("Try again", "আবার চেষ্টা করো")}</button>} />}
        {!err && data === null && (
          <div className="ih-panel divide-y divide-line" aria-busy="true" aria-label={tx("Loading subjects", "বিষয় লোড হচ্ছে")}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <span className="h-2.5 w-2.5 rounded-full bg-lilac" />
                <span className="h-4 w-40 animate-pulse rounded-[6px] bg-lilac motion-reduce:animate-none" />
                <span className="ml-auto h-1.5 w-32 rounded-full bg-lilac" />
              </div>
            ))}
          </div>
        )}

        {data && (
          <section aria-labelledby="subj-h" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="subj-h" className="font-display text-[20px] font-bold text-ink">{tx("Subjects", "বিষয়")}</h2>
              <p className="text-[13px] text-ink-low" aria-live="polite">
                {data.offering?.status === "books_not_supplied" ? t(data.offering.note) : tx(`${subjects.length} subjects · ${data.books.length} books`, `${num(subjects.length)}টি বিষয় · ${num(data.books.length)}টি বই`)}
              </p>
            </div>
            {subjects.length === 0 ? (
              <EmptyState title={tx("No books for your class yet", "তোমার শ্রেণির বই এখনো নেই")} body={tx("Books appear here once they are imported.", "বই যোগ হলে এখানে দেখা যাবে।")} />
            ) : (
              <div className="space-y-6" data-testid="library-subjects">
                {[...GROUPS, { en: "Other subjects", bn: "অন্যান্য বিষয়", ids: subjects.map((x) => x.id).filter((id) => !GROUPS.some((g) => g.ids.includes(id))) }].map((g) => {
                  const rows = subjects.filter((s) => g.ids.includes(s.id));
                  if (rows.length === 0) return null;
                  return (
                    <div key={g.en}>
                      <h3 className="ih-kicker mb-2 text-ink-low">{lang === "bn" ? g.bn : g.en}</h3>
                      <ul className="grid gap-4 md:grid-cols-2">
                        {rows.map((s) => {
                          const total = chaptersOf(s);
                          const done = data.completed ? (data.completed[s.id] ?? 0) : null;
                          const pct = done !== null ? percent(done, total) : 0;
                          const nx = data.path.next[s.id];
                          return (
                            <li key={s.id} className="min-w-0">
                              <Link to="/subjects/$subjectId" params={{ subjectId: s.id }} search={{ medium }} className="ih-pcard ih-subject-card group flex h-full flex-col gap-4 p-5" data-testid="library-subject">
                                <span className="flex min-w-0 items-center gap-3">
                                  <SubjectPic id={s.id} size={48} />
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-display text-[18px] font-bold leading-snug text-ink">{t(s.label)}</span>
                                    <span className="block truncate text-[13px] text-ink-low">{s.books.map((b) => b.title).join(" · ")}</span>
                                  </span>
                                  <Icon name="arrow" size={18} className="shrink-0 text-ink-low transition-transform duration-200 group-hover:translate-x-0.5" />
                                </span>
                                <span className="block">
                                  <span className="flex items-center justify-between text-[13px] tabular-nums text-ink-mid">
                                    <span>{done !== null ? tx(`${done} of ${total} chapters complete`, `${num(total)}টির ${num(done)}টি অধ্যায় সম্পন্ন`) : tx(`${total} chapters`, `${num(total)}টি অধ্যায়`)}</span>
                                    {done !== null && <span className="font-semibold">{num(pct)}%</span>}
                                  </span>
                                  <span className="ih-track mt-1.5 block h-2 overflow-hidden rounded-full" aria-hidden="true">
                                    {pct > 0 && <span className="block h-full rounded-full bg-sage-fill" style={{ width: `${pct}%` }} />}
                                  </span>
                                </span>
                                <span className="mt-auto flex min-w-0 items-center gap-2 border-t border-line pt-3 text-[13.5px]">
                                  {nx ? (
                                    <>
                                      <span className="shrink-0 font-semibold text-ink">{nx.state === "not_started" ? tx("Next:", "পরের:") : tx("Now:", "এখন:")}</span>
                                      <span className="min-w-0 flex-1 truncate text-ink-mid">{nx.label ? `${nx.label}: ` : ""}{nx.title}</span>
                                      {nx.state !== "not_started" && <StateChip state={nx.state} className="shrink-0" />}
                                    </>
                                  ) : (
                                    <span className="font-semibold text-sage">{tx("Every chapter complete", "সব অধ্যায় সম্পন্ন")}</span>
                                  )}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
            {missing.length > 0 && (
              <p className="text-[13px] text-ink-low">{tx("Not added yet: ", "এখনো যোগ হয়নি: ")}{missing.map((s) => t(s.short)).join(", ")}</p>
            )}
          </section>
        )}

        <nav className="ih-rule flex flex-wrap gap-x-8 gap-y-3 pt-5 text-[14px]" aria-label={tx("More ways to learn", "শেখার আরও উপায়")}>
          <Link to="/formulas" className="group inline-flex items-center gap-2 font-semibold text-ink"><Icon name="pen" size={16} className="text-ink-low" />FormulaVault<span className="font-normal text-ink-mid">{tx("· formulas by class and chapter", "· শ্রেণি ও অধ্যায় ধরে সূত্র")}</span></Link>
          <Link to="/knowledge-map" className="group inline-flex items-center gap-2 font-semibold text-ink"><Icon name="map" size={16} className="text-ink-low" />KnowledgeMap<span className="font-normal text-ink-mid">{tx("· every chapter, by what your answers show", "· প্রতিটি অধ্যায়, তোমার উত্তর অনুযায়ী")}</span></Link>
        </nav>
        <p className="text-[12px] text-ink-low">{tx("Books are the owner-supplied NCTB PDFs. The tutor searches a book only after its text is imported and approved. Answer-key pages at the back of a book are not listed as chapters.", "বইগুলো মালিকের দেওয়া এনসিটিবি পিডিএফ। লেখা আমদানি ও অনুমোদনের পরেই টিউটর বইয়ে খোঁজে। বইয়ের শেষের উত্তরমালা অধ্যায় হিসেবে দেখানো হয় না।")}</p>
      </main>
    </PaperPage>
  );
}
