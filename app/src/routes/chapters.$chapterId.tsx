import { Link, createFileRoute } from "@tanstack/react-router";
import { Confetti } from "../components/universe/Confetti";
import { MascotSays } from "../components/universe/Mascot";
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
import { markChapterDone } from "../lib/api/coach.functions";
import { NEED_ANSWERS, chapterState, completionGap } from "../lib/learning/chapter-path";
import { StateChip, StepMeter } from "../components/app/ChapterPath";

const CHAPTER_DONE = [
  ["Chapter complete! I'd give you a trophy, but I only have candy. Here, have candy.", "অধ্যায় শেষ! তোমাকে ট্রফি দিতাম, কিন্তু আমার কাছে শুধু ক্যান্ডি আছে। নাও, ক্যান্ডি খাও।"],
  ["Another chapter conquered. The textbook surrenders.", "আরেকটা অধ্যায় জয়। বইটা আত্মসমর্পণ করল।"],
  ["You finished it properly: learned, practised, checked. That's the real deal.", "ঠিকঠাক শেষ করেছ: শিখেছ, অনুশীলন করেছ, যাচাই হয়েছে। এটাই আসল।"],
] as const;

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
  const [finish, setFinish] = useState<"idle" | "busy" | "done" | "short" | "error">("idle");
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

        {/* The chapter's path: learn it, practise it, complete it. Each step says whether it's done and what to do now,
            and completion happens here (verified on the server), not on another page. */}
        {(() => {
          const facts = { opened: data.opened || !!account, tutored: data.tutorThreads > 0, attempts: data.mine?.attempts ?? 0, correct: data.mine?.correct ?? 0, completed: data.completed === true || finish === "done", questions: n("questions") };
          const state = chapterState(facts);
          const gap = completionGap(facts);
          const canPractise = n("questions") > 0 || hasLesson;
          const step = (i: number, title: string, status: "done" | "now" | "later", body: React.ReactNode, action?: React.ReactNode, testid?: string) => (
            <li className={`ih-path-step is-${status}`} data-testid={testid}>
              <span className="ih-path-dot" aria-hidden="true">{status === "done" ? "✓" : lang === "bn" ? "০১২৩".charAt(i) : i}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-[17px] font-bold leading-snug">{title}<span className="sr-only"> · {status === "done" ? tx("done", "হয়েছে") : status === "now" ? tx("do this now", "এখন এটা করো") : tx("later", "পরে")}</span></h3>
                <div className="mt-1 text-[14px] leading-relaxed text-ink-mid">{body}</div>
                {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
              </div>
            </li>
          );
          const learnDone = facts.tutored || facts.attempts > 0 || facts.completed;
          const practiseDone = facts.completed || state === "ready";
          return (
            <section className="ih-pcard mt-6 max-w-3xl p-5 md:p-6" aria-labelledby="path-h" data-testid="chapter-path" data-state={state}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="path-h" className="font-display text-[20px] font-bold">{tx("Your path through this chapter", "এই অধ্যায়ে তোমার পথ")}</h2>
                {account && <span className="flex items-center gap-3"><StateChip state={state} /><StepMeter state={state} /></span>}
              </div>
              <ol className="ih-path mt-4">
                {step(1, tx("Learn it with IntelliTutor", "ইন্টেলিটিউটরের সঙ্গে শেখো"), learnDone ? "done" : "now",
                  <span data-testid="tutor-grounding">{ready
                    ? tx("The tutor teaches it step by step and quotes this chapter's pages as evidence.", "টিউটর ধাপে ধাপে শেখায় এবং এই অধ্যায়ের পৃষ্ঠা প্রমাণ হিসেবে উদ্ধৃত করে।")
                    : tx("This chapter's text isn't in the tutor yet, so it teaches from general knowledge and tells you so. It never makes up a page number.", "এই অধ্যায়ের লেখা এখনো টিউটরে যোগ হয়নি, তাই এটি সাধারণ জ্ঞান থেকে শেখায় এবং তা জানিয়ে দেয়। কখনো পৃষ্ঠা নম্বর বানায় না।")}
                    {data.tutorThreads > 0 && <> {tx(`You've had ${data.tutorThreads} conversation${data.tutorThreads === 1 ? "" : "s"} about it.`, `এ নিয়ে তোমার ${data.tutorThreads}টি কথোপকথন হয়েছে।`)}</>}</span>,
                  <Link to="/tutor" search={{ book: s("textbook_id"), chapter: chapterId, q: teachPrompt }} className={`${btn} ${learnDone ? "ih-btn-quiet" : "ih-cta"}`} data-testid="learn-with-tutor">{learnDone ? tx("Ask the tutor again", "টিউটরকে আবার জিজ্ঞেস করো") : tx("Learn this chapter with IntelliTutor", "ইন্টেলিটিউটরের সঙ্গে অধ্যায়টি শেখো")}</Link>)}
                {step(2, tx("Practise checked questions", "যাচাই করা প্রশ্ন অনুশীলন করো"), practiseDone ? "done" : learnDone ? "now" : "later",
                  !canPractise
                    ? tx("Checked practice questions for this chapter are still being written, so it can't be completed yet. Ask the tutor for a quick quiz meanwhile.", "এই অধ্যায়ের যাচাই করা প্রশ্ন এখনো তৈরি হচ্ছে, তাই এটি এখনো সম্পন্ন করা যাবে না। ততক্ষণ টিউটরের কাছে একটি ছোট কুইজ চাও।")
                    : facts.attempts === 0
                      ? tx(`Answer at least ${NEED_ANSWERS} questions. Each one says why the answer is right.`, `অন্তত ${NEED_ANSWERS}টি প্রশ্নের উত্তর দাও। প্রতিটিতে উত্তরের কারণ বলা থাকে।`)
                      : <>{tx(`${facts.correct} of ${facts.attempts} right so far.`, `এ পর্যন্ত ${facts.attempts}টির ${facts.correct}টি সঠিক।`)} {practiseDone ? "" : gap.answersLeft > 0 ? tx(`${gap.answersLeft} more to go.`, `আরও ${gap.answersLeft}টি বাকি।`) : tx("A few more right answers and you're there.", "আর কয়েকটি সঠিক হলেই হয়ে যাবে।")}</>,
                  canPractise
                    ? <Link to="/practice/$chapterId" params={{ chapterId }} className={`${btn} ${learnDone && !practiseDone ? "ih-cta" : "ih-btn-quiet"}`}>{n("questions") > 0 ? tx(`Practise (${n("questions")} questions)`, `অনুশীলন করো (${n("questions")}টি প্রশ্ন)`) : tx("Short lesson and explain it back", "ছোট পাঠ ও নিজে ব্যাখ্যা")}</Link>
                    : <Link to="/tutor" search={{ book: s("textbook_id"), chapter: chapterId, q: bookLang === "en" ? `Give me a 5-question quiz on "${s("title")}", one question at a time, and check each answer.` : `"${s("title")}" অধ্যায় থেকে ৫টি প্রশ্নের একটি কুইজ দাও, একটি একটি করে, আর প্রতিটি উত্তর যাচাই করো।` }} className={`${btn} ih-btn-quiet`}>{tx("Quick quiz with the tutor", "টিউটরের সঙ্গে ছোট কুইজ")}</Link>)}
                {step(3, tx("Complete the chapter", "অধ্যায় সম্পন্ন করো"), facts.completed ? "done" : state === "ready" ? "now" : "later",
                  <span data-testid="chapter-progress">{facts.completed
                    ? <>
                        <span className="font-semibold text-sage" data-testid="chapter-completed">{tx("Complete. It now counts on your KnowledgeMap, and revision brings it back in a week.", "সম্পন্ন। এটি এখন তোমার নলেজম্যাপে গণ্য হয়, আর এক সপ্তাহ পর পুনরালোচনায় ফিরে আসবে।")}</span>
                        {finish === "done" && (
                          <span className="ih-chapter-party mt-3 block" data-testid="chapter-party">
                            <Confetti />
                            <MascotSays lines={CHAPTER_DONE} seed={s("title").length} mood="cheer" size={70} />
                          </span>
                        )}
                      </>
                    : !account
                      ? tx("Sign in to keep your progress and complete chapters.", "অগ্রগতি রাখতে আর অধ্যায় সম্পন্ন করতে সাইন ইন করো।")
                      : state === "ready"
                        ? tx("You've met the goal. Mark it complete.", "লক্ষ্য পূরণ হয়েছে। সম্পন্ন চিহ্নিত করো।")
                        : finish === "short"
                          ? tx("Not yet: the check needs a few more right answers. Practise a little more and try again.", "এখনো না: আরও কয়েকটি সঠিক উত্তর দরকার। আরেকটু অনুশীলন করে আবার চেষ্টা করো।")
                          : tx(`Unlocks after ${NEED_ANSWERS} or more answers with about 60% right.`, `${NEED_ANSWERS}টি বা তার বেশি উত্তরে প্রায় ৬০% সঠিক হলে খুলবে।`)}</span>,
                  account && !facts.completed
                    ? <button type="button" disabled={state !== "ready" || finish === "busy"} onClick={async () => {
                        setFinish("busy");
                        const r = await call(markChapterDone({ data: { chapterId } }));
                        const v = r.ok ? (r.verified as { complete?: boolean } | null) : null;
                        setFinish(!r.ok ? "error" : v?.complete ? "done" : "short");
                      }} className={`${btn} ih-cta disabled:opacity-50`} data-testid="chapter-complete">{finish === "busy" ? tx("Checking…", "যাচাই হচ্ছে…") : finish === "error" ? tx("Couldn't save. Try again", "সংরক্ষণ হয়নি। আবার চেষ্টা করো") : tx("Mark complete", "সম্পন্ন চিহ্নিত করো")}</button>
                    : undefined)}
              </ol>
            </section>
          );
        })()}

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
            {data.objectives.length > 0 && <section aria-labelledby="obj-h">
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
            </section>}
          </div>

          <aside className="space-y-6 lg:border-l lg:border-line lg:pl-6" aria-label={tx("About this chapter", "অধ্যায় সম্পর্কে")}>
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
