import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Composer, ContextPicker, PersonaPicker, usePersona, type TutorContext, useTutorLang, LangPicker } from "../components/app/Tutor";
import { SUBJECTS, isSubjectId, subjectById, subjectsForGrade, type SubjectId } from "../lib/curriculum/registry";
import { PERSONAS } from "../lib/tutor/teach";
import { PageHeader, SignInPrompt } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { ask, deleteThread, listThreads } from "../lib/api/tutor.functions";
import type { ThreadSummary } from "../lib/tutor/types";
import { useLearner } from "../lib/store";
import { HeroPic } from "../components/universe/HeroPic";
import { ModulePic, SubjectPic } from "../components/universe/ModulePics";

/** A suggested question and the subject picture shown beside it. */
type Starter = [question: string, subjectId: string];
const SUGGEST_7: Starter[] = [["ধারাবাহিক অনুপাত কাকে বলে?", "mathematics"], ["সমানুপাত কী? একটি উদাহরণ দাও।", "mathematics"], ["বহুরাশিক অনুপাত কীভাবে লিখতে হয়?", "mathematics"], ["What is a ratio? Explain with an example.", "mathematics"], ["৫০০ টাকার ২০% কত?", "mathematics"]];
const SUGGEST_6: Starter[] = [["গ্রাফিতি কাকে বলে?", "bangla-1st"], ["আঞ্চলিক ভাষা কাকে বলে?", "bangla-2nd"], ["কোষ কাকে বলে?", "science"], ["What are countable nouns?", "english-2nd"], ["সমাজ কাকে বলে?", "bgs"]];
// Classes 9-10: each answer is in the owner-supplied books (checked against their OCR text: Physics p. 34, ICT p. 23, Bangla grammar p. 9, English For Today p. 199).
const SUGGEST_910: Starter[] = [["স্থিতি ও গতি কাকে বলে?", "physics"], ["সাইবার জগৎ কাকে বলে?", "ict"], ["বাগ্‌যন্ত্রের প্রত্যঙ্গ কোনগুলো?", "bangla-2nd"], ["What is graffiti?", "english-1st"]];
const SUGGEST_8: Starter[] = [["মিয়োসিস কোষ বিভাজন কাকে বলে?", "science"], ["বংশগতির জনক কাকে বলা হয়?", "science"], ["গ্রন্থাগার কাকে বলে?", "bangla-1st"], ["What is an intransitive verb?", "english-2nd"], ["সমাস কাকে বলে?", "bangla-2nd"]];

export const Route = createFileRoute("/tutor/")({
  validateSearch: (s: Record<string, unknown>): { subject?: SubjectId; book?: string; chapter?: string; q?: string; settings?: 1 } => ({
    settings: s.settings === 1 || s.settings === "1" ? 1 : undefined,
    q: typeof s.q === "string" ? s.q.slice(0, 300) : undefined,
    subject: isSubjectId(s.subject) ? s.subject : undefined,
    book: typeof s.book === "string" ? s.book : undefined,
    chapter: typeof s.chapter === "string" ? s.chapter : undefined,
  }),
  head: () => ({ meta: [{ title: "Tutor | IntelliHorizon" }] }),
  component: TutorHome,
});

function TutorHome() {
  const { account, tx, t, lang } = useLearner();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [ctx, setCtx] = useState<TutorContext>({ subject: search.subject ?? null, book: search.book ?? null, chapter: search.chapter ?? null });
  const [filter, setFilter] = useState<SubjectId | null>(null);
  useEffect(() => { setCtx({ subject: search.subject ?? null, book: search.book ?? null, chapter: search.chapter ?? null }); }, [search.subject, search.book, search.chapter]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  const [q, setQ] = useState("");
  const [persona, setPersona] = usePersona();
  const [tutorLang, setTutorLang] = useTutorLang();

  useEffect(() => {
    if (!account) return;
    const timer = setTimeout(async () => {
      const r = await call(listThreads({ data: { search: q, subjectId: filter } }));
      setThreads(r.ok ? r.threads : []);
    }, q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [account, q, filter]);

  if (!account) {
    return (
      <PaperPage>
        <main className="mx-auto w-full max-w-3xl space-y-6 px-4 pt-6 md:px-6">
          <PageHeader title={tx("Tutor", "টিউটর")} subtitle={tx("Ask about your NCTB textbook and get answers quoted from the book itself, with the page they come from.", "তোমার এনসিটিবি পাঠ্যবই নিয়ে প্রশ্ন করো, উত্তর পাবে বই থেকেই, পৃষ্ঠা নম্বরসহ।")} />
          <SignInPrompt next="/tutor" why={{ en: "Your questions are private and saved to your account, so the tutor needs you to sign in.", bn: "তোমার প্রশ্ন গোপন থাকে এবং অ্যাকাউন্টে সংরক্ষিত হয়, তাই টিউটর ব্যবহারে সাইন ইন লাগবে।" }} />
        </main>
      </PaperPage>
    );
  }

  const send = async (text: string) => {
    setBusy(true);
    setErr(null);
    const r = await call(ask({ data: { threadId: null, question: text, subjectId: ctx.subject, textbookId: ctx.book, chapterId: ctx.chapter, scopeExplicit: true, persona, style: null, langMode: tutorLang } }), 58000);
    setBusy(false);
    if (!r.ok) { setErr(r.code); return false; }
    void navigate({ to: "/tutor/$threadId", params: { threadId: r.threadId } });
    return true;
  };

  return (
    <PaperPage>
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-4 md:px-8 md:pt-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0 space-y-6" aria-labelledby="ask-h">
            <div className="ih-tutor-hero">
              <div className="flex items-start gap-4 md:gap-5">
                <HeroPic id="tutor" size={60} />
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold text-brand" data-testid="tutor-hello">{tx(`Hello, ${account.fullName.split(" ")[0]}`, `হ্যালো, ${account.fullName.split(" ")[0]}`)}</p>
                  <h1 id="ask-h" className="ih-hello mt-1 text-[28px] text-ink md:text-[38px]">{lang === "bn" ? <>আজ কী <em className="ih-gradient-word">বুঝতে</em> চাও?</> : <>What do you want to <em className="ih-gradient-word">understand</em> today?</>}</h1>
                  <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-mid">{tx("Explained step by step from your own NCTB textbook, with the page it comes from. When the book is silent, it still teaches, and says so.", "তোমার নিজের এনসিটিবি পাঠ্যবই থেকে ধাপে ধাপে ব্যাখ্যা, পৃষ্ঠাসহ। বইয়ে না থাকলেও শেখায়, এবং তা জানিয়ে দেয়।")}</p>
                </div>
              </div>
              <div className="mt-5"><Composer key={search.q ?? ""} onSend={send} busy={busy} autoFocus initial={search.q ?? ""} /></div>
            </div>
            {err && <p className="text-sm font-medium text-again" role="alert">{err === "rate_limited" ? tx("You've asked a lot in a short time. Take a short break and try again.", "অল্প সময়ে অনেক প্রশ্ন হয়েছে। একটু বিরতি নিয়ে আবার চেষ্টা করো।") : t(msg(err) ?? msg("unknown")!)}</p>}
            {/* Suggested questions: only topics the student's own class's imported passages actually cover
                (checked with scripts/content/retrieval-check.ts). */}
            <div data-testid="tutor-suggestions">
              <p className="font-display text-[15px] font-bold text-ink">{account.grade === 9 || account.grade === 10 ? tx("Try one from your Class 9-10 books", "তোমার ৯ম-১০ম শ্রেণির বই থেকে একটি চেষ্টা করো") : account.grade === 8 ? tx("Try one from your Class 8 books", "তোমার ৮ম শ্রেণির বই থেকে একটি চেষ্টা করো") : account.grade === 6 ? tx("Try one from your Class 6 books", "তোমার ৬ষ্ঠ শ্রেণির বই থেকে একটি চেষ্টা করো") : tx("Try one from Class 7 Mathematics", "৭ম শ্রেণির গণিত থেকে একটি চেষ্টা করো")}</p>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {(account.grade === 9 || account.grade === 10 ? SUGGEST_910 : account.grade === 8 ? SUGGEST_8 : account.grade === 6 ? SUGGEST_6 : SUGGEST_7).map(([q, sid]) => (
                  <li key={q}>
                    <Link to="/tutor" search={{ q }} className="ih-starter" lang={/[a-z]/i.test(q) ? "en" : "bn"}>
                      <span className="ih-pic-tile !h-10 !w-10 !rounded-[13px]"><SubjectPic id={sid} size={28} /></span>
                      <span className="min-w-0 flex-1">{q}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <details className="ih-tutor-panel group" data-testid="tutor-settings" open={search.settings === 1 || undefined}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 text-[14px] [&::-webkit-details-marker]:hidden">
                <span className="ih-pic-tile !h-9 !w-9 !rounded-[12px]"><ModulePic id="persona" size={24} /></span>
                <span className="font-semibold text-ink">{tx("Tutor settings", "টিউটর সেটিংস")}</span>
                <span className="min-w-0 flex-1 truncate text-ink-low">
                  {(ctx.subject ? t(subjectById(ctx.subject)!.short) : tx("All subjects", "সব বিষয়")) + " · " + t(PERSONAS[persona].name) + " · " + (tutorLang === "auto" ? tx("Same language as my question", "প্রশ্নের ভাষায়") : tutorLang === "bn" ? "বাংলা" : tutorLang === "en" ? "English" : tx("Bangla + English terms", "বাংলা + ইংরেজি শব্দ"))}
                </span>
                <span aria-hidden className="text-ink-low transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="space-y-5 border-t border-line px-4 pb-5 pt-4">
                <ContextPicker value={ctx} onChange={setCtx} />
                <PersonaPicker value={persona} onChange={setPersona} />
                <LangPicker value={tutorLang} onChange={setTutorLang} />
              </div>
            </details>
            <details className="ih-tutor-panel group text-sm leading-relaxed text-ink-mid">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 font-semibold text-ink [&::-webkit-details-marker]:hidden"><span className="ih-pic-tile !h-9 !w-9 !rounded-[12px]"><ModulePic id="help" size={24} /></span><span className="flex-1">{tx("How the tutor works", "টিউটর কীভাবে কাজ করে")}</span><span aria-hidden className="text-ink-low transition-transform group-open:rotate-90">›</span></summary>
              <ul className="list-disc space-y-1 border-t border-line px-4 pb-4 pl-9 pt-3">
                <li>{tx("It searches only your own class and textbook version (today: Classes 6 to 10, Bangla Medium; Classes 9 and 10 share one book set), and only inside the subject or book you choose. Name a book (like Anandapath) and it searches that book.", "শুধু তোমার নিজের শ্রেণি ও পাঠ্যবইয়ের ভার্সনে খোঁজে (আজ: ৬ষ্ঠ থেকে ১০ম শ্রেণি, বাংলা মাধ্যম; ৯ম ও ১০ম শ্রেণি একই বই পড়ে), আর তুমি যে বিষয় বা বই বাছবে শুধু তার ভেতরে। বইয়ের নাম লিখলে (যেমন আনন্দপাঠ) সেই বইয়েই খোঁজে।")}</li>
                <li>{tx("It shows short passages from your book, each with its chapter and page. When an AI model is switched on, it explains only from those passages, and every part is labelled: from your textbook, worked out from it, general knowledge, or couldn't be checked.", "তোমার বই থেকে ছোট অংশ দেখায়, প্রতিটির অধ্যায় ও পৃষ্ঠাসহ। এআই মডেল চালু থাকলে শুধু ওই অংশ থেকেই ব্যাখ্যা করে, আর প্রতিটি অংশে লেবেল থাকে: পাঠ্যবই থেকে, তা থেকে বের করা, সাধারণ জ্ঞান, বা যাচাই করা যায়নি।")}</li>
                <li>{tx("It searches words, not meaning, so using your textbook's own words works best.", "এটি অর্থ নয়, শব্দ খোঁজে, তাই বইয়ের শব্দ ব্যবহার করলে ভালো কাজ করে।")}</li>
                <li>{tx("Sums typed like 3/4 + 1/6 are worked out exactly by a calculator.", "৩/৪ + ১/৬ এর মতো হিসাব ক্যালকুলেটরে নির্ভুলভাবে করা হয়।")}</li>
              </ul>
            </details>
          </section>
          <aside aria-labelledby="hist-h" className="ih-tutor-history self-start">
            <h2 id="hist-h" className="flex items-center gap-2.5 font-display text-[17px] font-bold text-ink"><ModulePic id="history" size={28} />{tx("Your conversations", "তোমার কথোপকথন")}</h2>
            <div className="mt-3 flex gap-2">
              <label className="sr-only" htmlFor="conv-subject">{tx("Filter by subject", "বিষয় দিয়ে ছাঁকো")}</label>
              <select id="conv-subject" value={filter ?? ""} onChange={(e) => setFilter((e.target.value || null) as SubjectId | null)} className="h-10 w-full rounded-[12px] border border-line bg-sheet px-3 text-[14px] text-ink outline-none focus:border-brand">
                <option value="">{tx("All subjects", "সব বিষয়")}</option>
                {subjectsForGrade(account?.grade ?? null).map((s) => <option key={s.id} value={s.id}>{t(s.short)}</option>)}
              </select>
            </div>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search your questions", "তোমার প্রশ্ন খোঁজো")} aria-label={tx("Search your questions", "তোমার প্রশ্ন খোঁজো")} className="mt-3 h-10 w-full rounded-[12px] border border-line bg-sheet px-3 text-[14px] text-ink outline-none focus:border-brand" />
            <ul className="mt-3 space-y-1">
              {threads === null && <li className="py-3"><div className="h-4 w-2/3 animate-pulse rounded bg-ink-low/20 motion-reduce:animate-none" /></li>}
              {threads?.length === 0 && <li className="rounded-[14px] bg-sheet px-3 py-4 text-center text-sm text-ink-mid">{q ? tx("Nothing matches that.", "এমন কিছু নেই।") : tx("Your questions will appear here.", "তোমার প্রশ্নগুলো এখানে দেখা যাবে।")}</li>}
              {threads?.map((th) => (
                <li key={th.id} className="ih-thread-row group flex items-center gap-2">
                  <span className="shrink-0" aria-hidden="true">{th.subjectKey ? <SubjectPic id={th.subjectKey} size={26} /> : <ModulePic id="tutor" size={26} />}</span>
                  <Link to="/tutor/$threadId" params={{ threadId: th.id }} className="min-w-0 flex-1 py-1">
                    <span className="block truncate text-[14px] font-semibold text-ink group-hover:underline">{th.title}</span>
                    <span className="block truncate text-xs text-ink-low">{th.contextLabel ?? (th.subjectKey && subjectById(th.subjectKey) ? t(subjectById(th.subjectKey)!.label) : tx("All subjects", "সব বিষয়"))} · {new Date(th.updatedAt).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" })}</span>
                  </Link>
                  <button type="button" aria-label={tx(`Delete "${th.title}"`, `"${th.title}" মুছে ফেলো`)} onClick={async () => { if (!confirm(tx("Delete this conversation?", "এই কথোপকথন মুছে ফেলবে?"))) return; const r = await call(deleteThread({ data: { id: th.id } })); if (r.ok) setThreads((x) => x?.filter((y) => y.id !== th.id) ?? null); }} className="rounded-full px-2 text-sm text-ink-low hover:text-again">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
    </PaperPage>
  );
}
