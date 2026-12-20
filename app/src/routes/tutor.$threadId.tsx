import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Composer, ContextPicker, MessageList, PersonaPicker, usePersona, type TutorContext, useTutorLang, LangPicker } from "../components/app/Tutor";
import { PERSONAS, type StyleId } from "../lib/tutor/teach";
import { isSubjectId, subjectById, type SubjectId } from "../lib/curriculum/registry";
import { SignInPrompt, EmptyState } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { ask, deleteThread, getThread, renameThread } from "../lib/api/tutor.functions";
import type { TutorMessage } from "../lib/tutor/types";
import { useLearner } from "../lib/store";
import { ModulePic, SubjectPic } from "../components/universe/ModulePics";
import { gradeLabel } from "../lib/curriculum/scope";

export const Route = createFileRoute("/tutor/$threadId")({
  loader: ({ params }) => getThread({ data: { id: params.threadId } }),
  head: () => ({ meta: [{ title: "Tutor | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Thread,
});

function Thread() {
  const data = Route.useLoaderData();
  const { threadId } = Route.useParams();
  const { tx, t, account } = useLearner();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<TutorMessage[]>(data.ok ? data.messages : []);
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const initial: TutorContext = { subject: data.ok && isSubjectId(data.thread.subject_key) ? data.thread.subject_key : null, book: data.ok ? data.thread.textbook_id : null, chapter: data.ok ? data.thread.chapter_id : null };
  const [ctx, setCtx] = useState<TutorContext>(initial);
  const [showCtx, setShowCtx] = useState(false);
  const [title, setTitle] = useState(data.ok ? data.thread.title : "");
  const [editing, setEditing] = useState(false);
  const [persona, setPersona] = usePersona();
  const [tutorLang, setTutorLang] = useTutorLang();
  const [failed, setFailed] = useState<{ text: string; style: StyleId | null } | null>(null);
  const [menu, setMenu] = useState(false);

  if (!account) return <PaperPage><main className="mx-auto max-w-3xl px-4 pt-6"><SignInPrompt next={`/tutor/${threadId}`} why={{ en: "Sign in to see your conversation.", bn: "তোমার কথোপকথন দেখতে সাইন ইন করো।" }} /></main></PaperPage>;
  if (!data.ok) {
    return (
      <PaperPage>
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <EmptyState title={tx("Conversation not found", "কথোপকথন পাওয়া যায়নি")} body={tx("It may have been deleted, or it belongs to a different account.", "হয়তো মুছে ফেলা হয়েছে, অথবা এটি অন্য অ্যাকাউন্টের।")} action={<Link to="/tutor" className="font-semibold underline decoration-dashed underline-offset-4">{tx("Back to the tutor", "টিউটরে ফিরে যাও")}</Link>} />
        </main>
      </PaperPage>
    );
  }
  const th = data.thread;
  const changed = ctx.subject !== initial.subject || ctx.book !== initial.book || ctx.chapter !== initial.chapter;
  const subj = ctx.subject ? subjectById(ctx.subject) : null;
  // The learner's own class and textbook edition, so it is always visible which books the tutor may use.
  const learnerScope = [account.grade ? t(gradeLabel(account.grade)) : null, account.curriculum === "nctb-bangla" ? tx("Bangla Medium", "বাংলা মাধ্যম") : null].filter(Boolean).join(" · ");
  const ctxLabel = changed ? (subj ? t(subj.label) : tx("All subjects", "সব বিষয়")) : [subj ? t(subj.label) : tx("All subjects", "সব বিষয়"), th.book_title, th.chapter_title ? `${tx("Chapter", "অধ্যায়")} ${th.chapter_position}: ${th.chapter_title}` : null].filter(Boolean).join(" · ");

  const send = async (text: string, style: StyleId | null = null, subjectOverride: SubjectId | null = null) => {
    setPending(text);
    setErr(null);
    setFailed(null);
    const scope = subjectOverride ? { subjectId: subjectOverride, textbookId: null, chapterId: null } : { subjectId: ctx.subject, textbookId: ctx.book, chapterId: ctx.chapter };
    if (subjectOverride) setCtx({ subject: subjectOverride, book: null, chapter: null });
    const r = await call(ask({ data: { threadId, question: text, ...scope, scopeExplicit: true, persona, style, langMode: tutorLang } }), 58000);
    setPending(null);
    if (!r.ok) { setErr(r.code); setFailed({ text, style }); return false; }
    setMessages((m) => [...m, ...r.messages]);
    return true;
  };

  return (
    <PaperPage>
      <main className="mx-auto flex w-full max-w-[820px] flex-col px-4 md:px-6" data-testid="tutor-thread">
        {/* Conversation bar: back, title, context, actions. Sticky so the context is always visible. */}
        <div className="ih-chatbar sticky top-14 z-20 -mx-4 px-4 py-3 md:-mx-6 md:px-6 lg:top-16">
          <div className="flex items-center gap-2">
            <Link to="/tutor" aria-label={tx("All conversations", "সব কথোপকথন")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-mid hover:bg-lilac hover:text-ink">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </Link>
            {editing ? (
              <form className="flex min-w-0 flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await call(renameThread({ data: { id: threadId, title } })); if (r.ok) setEditing(false); }}>
                <label htmlFor="title" className="sr-only">{tx("Conversation name", "কথোপকথনের নাম")}</label>
                <input id="title" autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="h-10 min-w-0 flex-1 rounded-[12px] border border-line bg-sheet px-3 text-[16px] font-semibold text-ink outline-none focus:border-line-strong" />
                <button type="submit" className="ih-cta !min-h-10 !px-4 !text-[14px]">{tx("Save", "সংরক্ষণ")}</button>
                <button type="button" onClick={() => { setTitle(th.title); setEditing(false); }} className="ih-btn-quiet !min-h-10 !px-3 !text-[14px]">{tx("Cancel", "বাতিল")}</button>
              </form>
            ) : (
              <><span className="ih-pic-tile hidden !h-10 !w-10 !rounded-[13px] sm:flex" aria-hidden="true">{subj ? <SubjectPic id={subj.id} size={28} /> : <ModulePic id="tutor" size={28} />}</span>
              <h1 className="min-w-0 flex-1 truncate font-display text-[17px] font-bold text-ink md:text-[19px]" title={title}>{title}</h1></>
            )}
            {!editing && (
              <div className="relative flex shrink-0 items-center gap-1">
                <Link to="/tutor" className="inline-flex h-10 items-center gap-1.5 ih-on-brand rounded-xl bg-brand px-3.5 text-[14px] font-semibold" data-testid="new-conversation">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  <span className="hidden sm:inline">{tx("New conversation", "নতুন কথোপকথন")}</span><span className="sm:hidden">{tx("New", "নতুন")}</span>
                </Link>
                <button type="button" aria-label={tx("Conversation options", "কথোপকথনের অপশন")} aria-expanded={menu} onClick={() => setMenu((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-mid hover:bg-lilac hover:text-ink">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
                </button>
                {menu && (
                  <div role="menu" className="ih-panel absolute right-0 top-12 z-30 w-48 p-1.5 shadow-[var(--shadow-lift)]">
                    <button role="menuitem" type="button" onClick={() => { setMenu(false); setEditing(true); }} className="block w-full rounded-[10px] px-3 py-2 text-left text-[14px] font-semibold text-ink hover:bg-lilac">{tx("Rename", "নাম বদলাও")}</button>
                    <button role="menuitem" type="button" onClick={async () => { setMenu(false); if (!confirm(tx("Delete this conversation?", "এই কথোপকথন মুছে ফেলবে?"))) return; const r = await call(deleteThread({ data: { id: threadId } })); if (r.ok) void navigate({ to: "/tutor" }); }} className="block w-full rounded-[10px] px-3 py-2 text-left text-[14px] font-semibold text-again hover:bg-lilac">{tx("Delete", "মুছে ফেলো")}</button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 pl-12 text-[13px] sm:pl-[100px]">
            <button type="button" onClick={() => setShowCtx((v) => !v)} aria-expanded={showCtx} className="ih-scope-pill">
              <span className="truncate">{tx("Searching in: ", "খোঁজা হচ্ছে: ")}<span className="font-semibold text-ink" data-testid="tutor-scope">{learnerScope ? `${learnerScope} · ` : ""}{ctxLabel}</span></span>
              <span aria-hidden className="text-ink-low">{showCtx ? "▴" : "▾"}</span>
            </button>
            <span className="ih-persona-pill"><ModulePic id="persona" size={18} />{t(PERSONAS[persona].name)}</span>
          </div>
          {showCtx && (
            <div className="ih-tutor-panel edu-rise mt-3 space-y-4 p-4">
              <ContextPicker value={ctx} onChange={setCtx} />
              <PersonaPicker value={persona} onChange={setPersona} />
              <LangPicker value={tutorLang} onChange={setTutorLang} />
              <button type="button" onClick={() => setShowCtx(false)} className="ih-btn-quiet !min-h-10">{tx("Done", "ঠিক আছে")}</button>
            </div>
          )}
        </div>
        <div className="flex-1 pb-56 pt-6">
          <MessageList messages={messages} pending={pending} onAppend={(ms) => setMessages((m) => [...m, ...ms])} onAskDifferently={(q, style) => void send(q, style)} onAskInSubject={(q, sid) => { if (isSubjectId(sid)) void send(q, null, sid); }} />
        </div>
        <div className="ih-dock fixed inset-x-0 bottom-[68px] z-20 px-4 pb-3 pt-8 lg:bottom-0 lg:left-[248px] lg:pb-5">
          <div className="mx-auto max-w-[780px] space-y-2">
            {err && (
              <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-sheet px-3.5 py-2.5 text-[14px] shadow-[var(--shadow-lift)]" role="alert" data-testid="tutor-error">
                <span className="min-w-0 flex-1 font-medium text-again">{err === "rate_limited" ? tx("You've asked a lot in a short time. Take a short break and try again.", "অল্প সময়ে অনেক প্রশ্ন হয়েছে। একটু বিরতি নিয়ে আবার চেষ্টা করো।") : t(msg(err) ?? msg("unknown")!)}</span>
                {failed && err !== "rate_limited" && <button type="button" onClick={() => void send(failed.text, failed.style)} className="ih-btn-quiet !min-h-9 !px-3 !text-[13px]" data-testid="tutor-retry">{tx("Retry", "আবার চেষ্টা")}</button>}
              </div>
            )}
            <Composer onSend={(text) => send(text)} busy={pending !== null} placeholder={tx("Ask a follow-up…", "পরের প্রশ্ন করো…")} />
            <p className="text-center text-[11.5px] text-ink-low">{tx("Answers say what comes from your textbook and what is general knowledge. Check important facts with your book or teacher.", "উত্তরে কোনটি পাঠ্যবই থেকে আর কোনটি সাধারণ জ্ঞান তা বলা থাকে। গুরুত্বপূর্ণ তথ্য বই বা শিক্ষকের সঙ্গে মিলিয়ে নাও।")}</p>
          </div>
        </div>
      </main>
    </PaperPage>
  );
}
