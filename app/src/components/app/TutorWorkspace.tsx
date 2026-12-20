import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { call } from "../auth/messages";
import { deleteThread, listThreads } from "../../lib/api/tutor.functions";
import { subjectById, subjectsForGrade, type SubjectId } from "../../lib/curriculum/registry";
import type { ThreadSummary } from "../../lib/tutor/types";
import { useLearner } from "../../lib/store";
import { ModulePic, SubjectPic } from "../universe/ModulePics";

/**
 * IntelliTutor's full-screen workspace: the conversation fills the space between the top bar and the bottom
 * (the question box is pinned there), with the student's conversations in a panel on the right. On phones the
 * panel opens over the conversation from the "Chats" button.
 */
export function TutorWorkspace({ header, children, foot, activeId = null, testId }: { header: ReactNode; children: ReactNode; foot: ReactNode; activeId?: string | null; testId?: string }) {
  const { tx } = useLearner();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [activeId]);
  return (
    <div className="ih-tutor-ws" data-testid={testId}>
      <section className="ih-tutor-stage">
        <div className="ih-tutor-head">
          <div className="min-w-0 flex-1">{header}</div>
          <button type="button" onClick={() => setOpen(true)} className="ih-tutor-chats-btn lg:hidden" aria-label={tx("Your conversations", "তোমার কথোপকথন")}>
            <ModulePic id="history" size={22} />
            <span className="hidden sm:inline">{tx("Chats", "কথোপকথন")}</span>
          </button>
        </div>
        <div className="ih-tutor-scroll">{children}</div>
        <div className="ih-tutor-foot">{foot}</div>
      </section>
      {open && <button type="button" className="ih-tutor-scrim lg:hidden" aria-label={tx("Close conversations", "কথোপকথন বন্ধ করো")} onClick={() => setOpen(false)} />}
      <aside className={`ih-tutor-side${open ? " is-open" : ""}`} aria-labelledby="hist-h">
        <ConversationList activeId={activeId} onClose={() => setOpen(false)} />
      </aside>
    </div>
  );
}

function ConversationList({ activeId, onClose }: { activeId: string | null; onClose: () => void }) {
  const { account, tx, t, lang } = useLearner();
  const [filter, setFilter] = useState<SubjectId | null>(null);
  const [q, setQ] = useState("");
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  useEffect(() => {
    if (!account) return;
    const timer = setTimeout(async () => {
      const r = await call(listThreads({ data: { search: q, subjectId: filter } }));
      setThreads(r.ok ? r.threads : []);
    }, q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [account, q, filter, activeId]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2">
        <h2 id="hist-h" className="flex min-w-0 flex-1 items-center gap-2 font-display text-[16px] font-bold text-ink"><ModulePic id="history" size={24} />{tx("Your conversations", "তোমার কথোপকথন")}</h2>
        <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-mid hover:bg-lilac lg:hidden" aria-label={tx("Close", "বন্ধ করো")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <Link to="/tutor" className="ih-tutor-new mt-3">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        {tx("New conversation", "নতুন কথোপকথন")}
      </Link>
      <label className="sr-only" htmlFor="conv-subject">{tx("Filter by subject", "বিষয় দিয়ে ছাঁকো")}</label>
      <select id="conv-subject" value={filter ?? ""} onChange={(e) => setFilter((e.target.value || null) as SubjectId | null)} className="mt-3 h-10 w-full rounded-[12px] border border-line bg-sheet px-3 text-[14px] text-ink outline-none focus:border-brand">
        <option value="">{tx("All subjects", "সব বিষয়")}</option>
        {subjectsForGrade(account?.grade ?? null).map((s) => <option key={s.id} value={s.id}>{t(s.short)}</option>)}
      </select>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search your questions", "তোমার প্রশ্ন খোঁজো")} aria-label={tx("Search your questions", "তোমার প্রশ্ন খোঁজো")} className="mt-2 h-10 w-full rounded-[12px] border border-line bg-sheet px-3 text-[14px] text-ink outline-none focus:border-brand" />
      <ul className="-mx-1 mt-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1 pb-2">
        {threads === null && <li className="py-3"><div className="h-4 w-2/3 animate-pulse rounded bg-ink-low/20 motion-reduce:animate-none" /></li>}
        {threads?.length === 0 && (
          <li className="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-ink-mid">
            <ModulePic id="tutor" size={40} />
            {q ? tx("Nothing matches that.", "এমন কিছু নেই।") : tx("Your questions will appear here.", "তোমার প্রশ্নগুলো এখানে দেখা যাবে।")}
          </li>
        )}
        {threads?.map((th) => (
          <li key={th.id} className={`ih-thread-row group flex items-center gap-2${th.id === activeId ? " is-active" : ""}`}>
            <span className="shrink-0" aria-hidden="true">{th.subjectKey ? <SubjectPic id={th.subjectKey} size={24} /> : <ModulePic id="tutor" size={24} />}</span>
            <Link to="/tutor/$threadId" params={{ threadId: th.id }} className="min-w-0 flex-1 py-1" aria-current={th.id === activeId ? "page" : undefined}>
              <span className="block truncate text-[14px] font-semibold text-ink">{th.title}</span>
              <span className="block truncate text-xs text-ink-low">{th.contextLabel ?? (th.subjectKey && subjectById(th.subjectKey) ? t(subjectById(th.subjectKey)!.label) : tx("All subjects", "সব বিষয়"))} · {new Date(th.updatedAt).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" })}</span>
            </Link>
            <button type="button" aria-label={tx(`Delete "${th.title}"`, `"${th.title}" মুছে ফেলো`)} onClick={async () => { if (!confirm(tx("Delete this conversation?", "এই কথোপকথন মুছে ফেলবে?"))) return; const r = await call(deleteThread({ data: { id: th.id } })); if (r.ok) setThreads((x) => x?.filter((y) => y.id !== th.id) ?? null); }} className="rounded-full px-2 text-sm text-ink-low opacity-60 hover:text-again group-hover:opacity-100">
              ✕
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
