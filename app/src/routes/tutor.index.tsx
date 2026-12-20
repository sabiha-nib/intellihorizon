import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Composer, ContextPicker, PersonaPicker, usePersona, type TutorContext, useTutorLang, LangPicker } from "../components/app/Tutor";
import { SUBJECTS, isSubjectId, subjectById, subjectsForGrade, type SubjectId } from "../lib/curriculum/registry";
import { PERSONAS } from "../lib/tutor/teach";
import { PageHeader, SignInPrompt } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { ask } from "../lib/api/tutor.functions";
import { useLearner } from "../lib/store";
import { TutorWorkspace } from "../components/app/TutorWorkspace";
import { HeroPic } from "../components/universe/HeroPic";
import { ModulePic } from "../components/universe/ModulePics";

/** A suggested question and the subject picture shown beside it. */
// Classes 9-10: each answer is in the owner-supplied books (checked against their OCR text: Physics p. 34, ICT p. 23, Bangla grammar p. 9, English For Today p. 199).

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
  useEffect(() => { setCtx({ subject: search.subject ?? null, book: search.book ?? null, chapter: search.chapter ?? null }); }, [search.subject, search.book, search.chapter]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [persona, setPersona] = usePersona();
  const [tutorLang, setTutorLang] = useTutorLang();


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
      <TutorWorkspace
        testId="tutor-home"
        header={<p className="flex items-center gap-2.5 font-display text-[17px] font-bold text-ink"><ModulePic id="tutor" size={28} />IntelliTutor</p>}
        foot={
          <>
            {err && <p className="text-sm font-medium text-again" role="alert">{err === "rate_limited" ? tx("You've asked a lot in a short time. Take a short break and try again.", "অল্প সময়ে অনেক প্রশ্ন হয়েছে। একটু বিরতি নিয়ে আবার চেষ্টা করো।") : t(msg(err) ?? msg("unknown")!)}</p>}
            <Composer key={search.q ?? ""} onSend={send} busy={busy} autoFocus initial={search.q ?? ""} />
            <p className="ih-tutor-disclaimer">{tx("IntelliTutor can make mistakes. Check important things with your teacher.", "ইন্টেলিটিউটর ভুল করতে পারে। গুরুত্বপূর্ণ বিষয় শিক্ষকের কাছে মিলিয়ে নিয়ো।")}</p>
          </>
        }
      >
        <div className="ih-tutor-welcome" aria-labelledby="ask-h">
          <div className="flex flex-col items-center text-center">
            <HeroPic id="tutor" size={64} />
            <p className="mt-4 font-display text-[18px] font-bold text-brand" data-testid="tutor-hello">{tx(`Hello, ${account.fullName.split(" ")[0]}`, `হ্যালো, ${account.fullName.split(" ")[0]}`)}</p>
            <h1 id="ask-h" className="ih-hello mt-1 text-[26px] text-ink md:text-[34px]">{lang === "bn" ? <>আজ কী <em className="ih-gradient-word">বুঝতে</em> চাও?</> : <>What do you want to <em className="ih-gradient-word">understand</em> today?</>}</h1>
            <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-ink-mid">{tx("Ask anything from your NCTB lessons. I read your textbook, look things up when it helps, and explain it step by step.", "এনসিটিবি পাঠের যেকোনো কিছু জিজ্ঞেস করো। আমি তোমার পাঠ্যবই পড়ে, দরকার হলে আরও খুঁজে, ধাপে ধাপে বুঝিয়ে দেব।")}</p>
          </div>
          <div className="mt-7 space-y-4">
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
                <li>{tx("It reads your own class's NCTB textbooks (Classes 6 to 10, Bangla Medium), inside the subject or book you choose. Name a book (like Anandapath) and it reads that book.", "তোমার নিজের শ্রেণির এনসিটিবি পাঠ্যবই পড়ে (৬ষ্ঠ থেকে ১০ম শ্রেণি, বাংলা মাধ্যম), তুমি যে বিষয় বা বই বাছবে তার ভেতরে। বইয়ের নাম লিখলে (যেমন আনন্দপাঠ) সেই বইটিই পড়ে।")}</li>
                <li>{tx("It looks for what you mean, not just your exact words, so ask in your own way: Bangla, English or Banglish.", "তুমি কী বোঝাতে চাও সেটাই খোঁজে, শুধু হুবহু শব্দ নয়। তাই নিজের মতো করে জিজ্ঞেস করো: বাংলা, ইংরেজি বা বাংলিশে।")}</li>
                <li>{tx("It explains in its own words, like a teacher, and looks things up on the web when that helps. The web pages it read are listed under the answer.", "শিক্ষকের মতো নিজের ভাষায় বুঝিয়ে দেয়, আর দরকার হলে ওয়েবেও খোঁজে। যেসব ওয়েব পেজ পড়েছে, উত্তরের নিচে তার তালিকা থাকে।")}</li>
                <li>{tx("Sums typed like 3/4 + 1/6 are worked out exactly by a calculator.", "৩/৪ + ১/৬ এর মতো হিসাব ক্যালকুলেটরে নির্ভুলভাবে করা হয়।")}</li>
              </ul>
            </details>
          </div>
        </div>
      </TutorWorkspace>
    </PaperPage>
  );
}
