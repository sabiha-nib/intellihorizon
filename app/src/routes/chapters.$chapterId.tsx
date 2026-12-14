import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { BookStatus, EmptyState, bookLabel, todayLocal } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import type { L } from "../content/types";
import { addChapterToPlan, getChapter, markChapterOpened } from "../lib/api/learning.functions";
import { useLearner } from "../lib/store";
import { LESSONS } from "../lib/learning/lessons";
import { SaveOffline } from "../components/app/SaveOffline";
import { STRUCTURE_SOURCE } from "../lib/curriculum/nctb-structure";

export const Route = createFileRoute("/chapters/$chapterId")({
  loader: ({ params }) => getChapter({ data: { id: params.chapterId } }),
  head: () => ({ meta: [{ title: "Chapter | IntelliHorizon" }] }),
  component: Chapter,
});

const BLOOM: Record<string, L> = {
  remember: { en: "Remember", bn: "মনে রাখা" }, understand: { en: "Understand", bn: "বোঝা" }, apply: { en: "Apply", bn: "প্রয়োগ" },
  analyze: { en: "Analyse", bn: "বিশ্লেষণ" }, evaluate: { en: "Evaluate", bn: "মূল্যায়ন" }, create: { en: "Create", bn: "সৃষ্টি" },
};

function Chapter() {
  const data = Route.useLoaderData();
  const { chapterId } = Route.useParams();
  const { tx, t, lang, account } = useLearner();
  const [planned, setPlanned] = useState<"idle" | "busy" | "done" | "error">("idle");
  useEffect(() => { if (account) void call(markChapterOpened({ data: { chapterId } })); }, [account, chapterId]);
  if (!data.ok) return <PaperPage><main className="mx-auto max-w-3xl px-4 pt-6"><EmptyState title={tx("Chapter not found", "অধ্যায় পাওয়া যায়নি")} body={tx("It may have been removed.", "হয়তো সরিয়ে ফেলা হয়েছে।")} /></main></PaperPage>;
  const c = data.chapter as Record<string, string | number | null>;
  const s = (k: string) => (c[k] === null ? "" : String(c[k]));
  const n = (k: string) => Number(c[k] ?? 0);
  const ready = n("searchable") > 0; // whole book approved, or passages here checked against the page
  const hasLesson = !!LESSONS[chapterId];
  const idx = data.siblings.findIndex((x) => x.id === chapterId);
  const prev = idx > 0 ? data.siblings[idx - 1] : null;
  const next = idx >= 0 && idx < data.siblings.length - 1 ? data.siblings[idx + 1] : null;
  const offset = c.page_offset === null ? null : n("page_offset");
  const pages = c.start_page && c.end_page ? (offset !== null ? tx(`pages ${n("start_page") - offset} to ${n("end_page") - offset}`, `পৃষ্ঠা ${n("start_page") - offset} থেকে ${n("end_page") - offset}`) : tx(`PDF pages ${s("start_page")} to ${s("end_page")}`, `পিডিএফ পৃষ্ঠা ${s("start_page")} থেকে ${s("end_page")}`)) : "";
  const teachPrompt = s("language") === "en"
    ? `Teach me the chapter "${s("title")}" step by step: the main ideas, a worked example, and a quick check question.`
    : `"${s("title")}" অধ্যায়টি ধাপে ধাপে বুঝিয়ে দাও: মূল ধারণা, একটি সমাধান করা উদাহরণ, আর একটি ছোট যাচাই-প্রশ্ন।`;
  const btn = "inline-flex h-11 items-center justify-center rounded-[12px] px-4 text-[15px] font-semibold transition-transform active:scale-[0.98]";
  const st = data.structure;
  const bookLang = s("language") === "en" ? "en" : "bn";
  const COUNT: [string, L][] = [
    ["worked_examples", { en: "worked examples", bn: "সমাধানকৃত উদাহরণ" }],
    ["ex_mcq", { en: "multiple-choice questions", bn: "বহুনির্বাচনি প্রশ্ন" }],
    ["ex_sq", { en: "short questions", bn: "সংক্ষিপ্ত প্রশ্ন" }],
    ["ex_cq", { en: "creative questions", bn: "সৃজনশীল প্রশ্ন" }],
  ];
  const counts = st ? COUNT.filter(([k]) => (st.counts[k] ?? 0) > 0) : [];
  const printed = st ? tx(`Book pages ${st.printed[0]}–${st.printed[1]}`, `বইয়ের পৃষ্ঠা ${st.printed[0]}–${st.printed[1]}`) : pages;
  return (
    <PaperPage>
      <main className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 md:px-8">
        <Link to="/books/$bookId" params={{ bookId: s("textbook_id") }} className="ih-meta hover:text-ink" lang={s("language")}>{s("book_title")}</Link>
        <header className="mt-3 max-w-3xl space-y-3">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-low">{bookLabel({ subject_key: s("subject_key"), subject_name: s("subject_name"), paper: s("paper") }, t, lang)} · {s("label") || tx(`Chapter ${s("position")}`, `অধ্যায় ${s("position")}`)}</p>
          <h1 className="font-display text-[2rem] font-bold leading-tight tracking-tight md:text-[2.5rem]" lang={s("language")}>{s("title")}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-mid">
            {data.completed === true && <span className="ih-status ih-status--done" data-testid="chapter-completed">✓ {tx("Completed", "সম্পন্ন")}</span>}
            <BookStatus status={s("book_status") === "indexed" && ready ? "indexed" : ready ? "partial" : s("book_status") === "indexed" ? "discovered" : s("book_status")} />
            {printed && <span className="ih-meta" data-testid="chapter-pages">{printed}</span>}
          </div>
        </header>

        <div className="mt-6 flex max-w-3xl flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link to="/tutor" search={{ book: s("textbook_id"), chapter: chapterId, q: teachPrompt }} className={`${btn} ih-cta`} data-testid="learn-with-tutor">{tx("Learn this chapter with IntelliTutor", "ইন্টেলিটিউটরের সঙ্গে অধ্যায়টি শেখো")}</Link>
          {(n("questions") > 0 || hasLesson) && <Link to="/practice/$chapterId" params={{ chapterId }} className={`${btn} ih-btn-quiet`}>{n("questions") > 0 ? tx(`Start a Learning Session (${n("questions")} checked questions)`, `লার্নিং সেশন শুরু করো (${n("questions")}টি যাচাই করা প্রশ্ন)`) : tx("Start a short lesson and explain it back", "ছোট পাঠ শুরু করো ও নিজের ভাষায় বলো")}</Link>}
        </div>
        <p className="mt-3 max-w-3xl text-[13px] leading-snug text-ink-low" data-testid="tutor-grounding">
          {ready
            ? tx("The tutor explains step by step and quotes this chapter's pages as evidence.", "টিউটর ধাপে ধাপে বোঝায় এবং এই অধ্যায়ের পৃষ্ঠা প্রমাণ হিসেবে উদ্ধৃত করে।")
            : tx("This chapter's text isn't imported yet, so the tutor explains from general knowledge and says so. It never invents a page reference.", "এই অধ্যায়ের লেখা এখনো যোগ হয়নি, তাই টিউটর সাধারণ জ্ঞান থেকে ব্যাখ্যা করে এবং তা জানিয়ে দেয়। কখনো বানানো পৃষ্ঠা-উল্লেখ দেয় না।")}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="min-w-0 space-y-8">
            {st && st.topics.length > 0 && (
              <section aria-labelledby="topics-h" data-testid="chapter-topics">
                <h2 id="topics-h" className="font-display text-xl font-bold">{tx("Inside this chapter", "এই অধ্যায়ে যা আছে")}</h2>
                <ol className="ih-panel mt-3 divide-y divide-line">
                  {st.topics.map((tp) => (
                    <li key={tp.n} className={`flex items-baseline gap-3 py-2.5 pr-4 ${tp.lv === "subtopic" ? "pl-10" : "pl-4"}`}>
                      <span className="w-10 shrink-0 font-semibold tabular-nums text-ink-low">{tp.n}</span>
                      <span className={`flex-1 ${tp.lv === "topic" ? "font-semibold" : "text-ink-mid"}`}>
                        <span lang={bookLang}>{tp.t}</span>
                        {lang === "en" && tp.en && bookLang === "bn" && <span className="block text-[13px] font-normal text-ink-low" lang="en">{tp.en}</span>}
                      </span>
                      <span className="ih-meta shrink-0">{tx(`p. ${tp.p}`, `পৃ. ${tp.p}`)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <section aria-labelledby="obj-h">
              <h2 id="obj-h" className="font-display text-xl font-bold">{tx("Learning outcomes", "শিখনফল")}</h2>
              {data.objectives.length === 0 ? (
                <p className="mt-2 text-ink-mid">{tx("The learning outcomes for this chapter haven't been entered yet.", "এই অধ্যায়ের শিখনফল এখনো যোগ হয়নি।")}</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {data.objectives.map((o) => (
                    <li key={o.id} className="flex gap-3">
                      <span className="w-6 shrink-0 font-semibold tabular-nums text-ink-low">{o.position}.</span>
                      <span className="flex-1" lang={s("language")}>{o.text}{o.bloom && <span className="ml-2 text-[13px] text-ink-low">· {t(BLOOM[o.bloom])}</span>}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <aside className="space-y-6 lg:border-l lg:border-line lg:pl-6" aria-label={tx("About this chapter", "অধ্যায় সম্পর্কে")}>
            {account && (
              <section data-testid="chapter-progress">
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-low">{tx("Your progress here", "এখানে তোমার অগ্রগতি")}</h2>
                <p className="mt-2 text-ink">
                  {data.mine ? tx(`${data.mine.correct} of ${data.mine.attempts} answers right so far.`, `এ পর্যন্ত ${data.mine.attempts}টি উত্তরের ${data.mine.correct}টি সঠিক।`) : tx("No answers here yet.", "এখানে এখনো কোনো উত্তর নেই।")}
                </p>
                {data.completed === true ? (
                  <p className="mt-2 font-semibold text-sage">{tx("You've completed this chapter.", "তুমি এই অধ্যায় সম্পন্ন করেছ।")}</p>
                ) : data.completed === false ? (
                  <p className="mt-2 text-[14px] text-ink-mid">{tx("Not completed yet. A chapter counts as complete after 5+ answers at 60%+; then mark it done in ", "এখনো সম্পন্ন নয়। ৫+ উত্তরে ৬০%+ হলে অধ্যায়টি সম্পন্ন গণ্য হয়; তারপর চিহ্নিত করো ")}<Link to="/coach" className="font-semibold text-ink underline underline-offset-4">{tx("Learning Coach", "লার্নিং কোচে")}</Link>.</p>
                ) : null}
              </section>
            )}
            <div className="flex flex-col gap-2">
              {account && (
                <button type="button" disabled={planned === "busy" || planned === "done"} onClick={async () => { setPlanned("busy"); const r = await call(addChapterToPlan({ data: { chapterId, date: todayLocal() } })); setPlanned(r.ok ? "done" : "error"); }} className={`${btn} ih-btn-quiet disabled:opacity-70`}>
                  {planned === "done" ? tx("Added to today's plan", "আজকের পরিকল্পনায় যোগ হয়েছে") : planned === "error" ? tx("Couldn't add. Try again", "যোগ হয়নি। আবার চেষ্টা করো") : tx("Add to today's plan", "আজকের পরিকল্পনায় যোগ করো")}
                </button>
              )}
              <SaveOffline chapterId={chapterId} className={`${btn} ih-btn-quiet`} />
              {c.official_url && <a href={s("official_url")} target="_blank" rel="noopener noreferrer" className={`${btn} ih-btn-quiet`}>{tx("Read it in the official book", "মূল বইয়ে পড়ো")}</a>}
            </div>
            {st && (
              <section className="ih-rule pt-5" data-testid="chapter-source">
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-low">{tx("In the textbook", "পাঠ্যবইয়ে")}</h2>
                <dl className="mt-2 space-y-1.5 text-[14px]">
                  <div className="flex justify-between gap-3"><dt className="text-ink-mid">{tx("Printed pages", "ছাপা পৃষ্ঠা")}</dt><dd className="tabular-nums">{st.printed[0]}–{st.printed[1]}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-ink-mid">{tx("PDF pages", "পিডিএফ পৃষ্ঠা")}</dt><dd className="tabular-nums">{st.pdf[0]}–{st.pdf[1]}</dd></div>
                  {counts.map(([k, label]) => (
                    <div key={k} className="flex justify-between gap-3"><dt className="text-ink-mid">{t(label)}</dt><dd className="tabular-nums">{st.counts[k]}</dd></div>
                  ))}
                </dl>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-low">
                  {tx("Headings and page numbers from the open ", "শিরোনাম ও পৃষ্ঠাসংখ্যা উন্মুক্ত ")}
                  <a href={STRUCTURE_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">{STRUCTURE_SOURCE.name}</a>
                  {tx(` index (${STRUCTURE_SOURCE.license}). They were extracted by machine, so check them against the official NCTB book. The book's text belongs to NCTB.`, ` সূচি থেকে (${STRUCTURE_SOURCE.license})। এগুলো যন্ত্রে বের করা, তাই NCTB-র মূল বইয়ের সঙ্গে মিলিয়ে নাও। বইয়ের লেখার স্বত্ব NCTB-র।`)}
                </p>
              </section>
            )}
          </aside>
        </div>

        <nav className="ih-rule mt-10 flex justify-between gap-3 pt-4 text-sm font-semibold" aria-label={tx("Chapters", "অধ্যায়")}>
          {prev ? <Link to="/chapters/$chapterId" params={{ chapterId: prev.id }} className="inline-flex min-h-[44px] items-center text-ink-mid hover:text-ink" lang={s("language")}>← {prev.position}. {prev.title}</Link> : <span />}
          {next ? <Link to="/chapters/$chapterId" params={{ chapterId: next.id }} className="inline-flex min-h-[44px] items-center text-right text-ink-mid hover:text-ink" lang={s("language")}>{next.position}. {next.title} →</Link> : <span />}
        </nav>
      </main>
    </PaperPage>
  );
}
