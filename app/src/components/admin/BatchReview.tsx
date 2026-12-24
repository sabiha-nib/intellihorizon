// Batch review: a chapter's multiple-choice drafts 25 at a time. The reviewer reads each card and chooses publish,
// reject, move to another chapter, or leave for later. Pre-screen warnings start a card on "leave"; nothing changes
// until "Apply" is pressed, and the server re-checks every question before publishing it.
import { useEffect, useMemo, useState } from "react";

import { batchChapters, batchDecide, batchQueue } from "../../lib/api/admin.functions";
import { PRESCREEN_TEXT, type PrescreenFlag } from "../../lib/content/prescreen";
import { SUBJECTS } from "../../lib/curriculum/registry";
import { call } from "../auth/messages";

type Chapters = Extract<Awaited<ReturnType<typeof batchChapters>>, { ok: true }>["chapters"];
type Queue = Extract<Awaited<ReturnType<typeof batchQueue>>, { ok: true }>;
type Choice = "publish" | "reject" | "move" | "leave";

const CHECK_TEXT: Record<string, string> = {
  explanation_missing: "needs an explanation",
  answer_source_missing: "no record of where the answer comes from",
  mcq_answer_not_an_option: "the answer isn't one of the options",
  duplicate: "the same question is already in this chapter",
  not_a_draft: "someone already reviewed it",
  bad_chapter: "pick a different chapter",
};
const LETTER: Record<string, string> = { a: "ক", b: "খ", c: "গ", d: "ঘ" };

export function BatchReview() {
  const [grade, setGrade] = useState<number | null>(9);
  const [subject, setSubject] = useState<string | null>(null);
  const [chapters, setChapters] = useState<Chapters | null>(null);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [choice, setChoice] = useState<Record<string, Choice>>({});
  const [expl, setExpl] = useState<Record<string, string>>({});
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const loadChapters = async () => {
    const r = await call(batchChapters({ data: { grade, subjectKey: subject } }));
    setChapters(r.ok ? (r as { chapters: Chapters }).chapters : []);
  };
  useEffect(() => { void loadChapters(); }, [grade, subject]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadQueue = async (id: string) => {
    setQueue(null);
    const r = await call(batchQueue({ data: { chapterId: id, offset: 0 } }));
    if (!r.ok) return setMsg(`Couldn't load the chapter: ${r.code}`);
    const q = r as Queue;
    setQueue(q);
    setChoice(Object.fromEntries(q.questions.map((x) => [x.id, x.duplicate || x.flags.length ? "leave" : "publish"])));
    setExpl(Object.fromEntries(q.questions.map((x) => [x.id, x.explanation?.trim() || x.hint?.trim() || ""])));
    setMoveTo({});
    setErrors({});
  };
  useEffect(() => { if (chapterId) void loadQueue(chapterId); }, [chapterId]); // eslint-disable-line react-hooks/exhaustive-deps

  const tally = useMemo(() => {
    const t = { publish: 0, reject: 0, move: 0, leave: 0 };
    for (const c of Object.values(choice)) t[c]++;
    return t;
  }, [choice]);

  const apply = async () => {
    if (!queue || !chapterId) return;
    const decisions = queue.questions
      .filter((q) => choice[q.id] !== "leave")
      .map((q) => ({ id: q.id, decision: choice[q.id] as "publish" | "reject" | "move", explanation: choice[q.id] === "publish" ? expl[q.id] ?? null : null, toChapterId: choice[q.id] === "move" ? moveTo[q.id] ?? null : null }));
    if (!decisions.length) return setMsg("Nothing to apply: every card is set to leave for later.");
    setBusy(true);
    setMsg(null);
    const r = await call(batchDecide({ data: { chapterId, decisions } }));
    setBusy(false);
    if (!r.ok) return setMsg(`Not applied: ${r.code}`);
    const res = (r as { results: { id: string; ok: boolean; code?: string; detail?: string }[] }).results;
    const bad = res.filter((x) => !x.ok);
    setMsg(`Applied ${res.length - bad.length} of ${res.length}. ${bad.length ? `${bad.length} need attention, shown on their cards.` : "All recorded in the audit log."}`);
    await loadQueue(chapterId);
    setErrors(Object.fromEntries(bad.map((x) => [x.id, (x.detail ?? x.code ?? "").split(",").map((c) => CHECK_TEXT[c] ?? c).join("; ")])));
    void loadChapters();
  };

  const subjectName = (k: string) => SUBJECTS.find((s) => s.id === k)?.label.en ?? k;
  return (
    <div className="space-y-4" data-testid="batch-review">
      <div>
        <h2 className="font-display text-[20px] font-bold">Batch review</h2>
        <p className="text-[14px] text-ink-mid">Read each multiple-choice draft and decide. Cards with a warning start on "Leave for later". Students only ever see published questions.</p>
      </div>
      <div className="flex flex-wrap items-end gap-2 text-[14px]">
        <label className="font-semibold">Class
          <select aria-label="Class" className="ml-1 h-9 rounded-[10px] border border-line bg-sheet px-2" value={grade ?? ""} onChange={(e) => { setGrade(e.target.value ? Number(e.target.value) : null); setChapterId(null); }}>
            <option value="">All</option>{[6, 7, 8, 9].map((g) => <option key={g} value={g}>{g === 9 ? "9-10" : g}</option>)}
          </select></label>
        <label className="font-semibold">Subject
          <select aria-label="Subject" className="ml-1 h-9 rounded-[10px] border border-line bg-sheet px-2" value={subject ?? ""} onChange={(e) => { setSubject(e.target.value || null); setChapterId(null); }}>
            <option value="">All</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.label.en}</option>)}
          </select></label>
      </div>
      {!chapters ? <p>Loading…</p> : chapters.length === 0 ? <p data-testid="batch-empty">No multiple-choice questions here yet.</p> : (
        <table className="w-full text-left text-[14px]" data-testid="batch-chapters">
          <thead><tr className="text-ink-mid"><th className="py-1">Chapter</th><th>Waiting</th><th>Published</th><th>Rejected</th><th /></tr></thead>
          <tbody>
            {chapters.map((c) => (
              <tr key={c.id} className={`border-t border-line ${c.id === chapterId ? "bg-brand-soft" : ""}`} data-chapter={c.id} data-drafts={c.drafts}>
                <td className="py-1.5">Class {c.grade === 9 ? "9-10" : c.grade} · {subjectName(c.subject_key)} · {c.position}. {c.title}</td>
                <td className="tabular-nums">{c.drafts}</td><td className="tabular-nums">{c.published}</td><td className="tabular-nums">{c.rejected}</td>
                <td>{c.drafts > 0 && <button type="button" className="h-8 rounded-[10px] border border-line px-3 font-semibold" onClick={() => setChapterId(c.id)} data-testid="batch-open">Review</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {msg && <p role="status" className="rounded-[12px] bg-brand-soft p-3 text-[14px] font-semibold" data-testid="batch-msg">{msg}</p>}
      {chapterId && (!queue ? <p>Loading the chapter…</p> : (
        <section className="space-y-3" aria-label="Questions to review" data-testid="batch-queue" data-total={queue.total}>
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-sheet p-3">
            <b className="min-w-0 flex-1">{queue.chapter.position}. {queue.chapter.title}: {queue.questions.length} of {queue.total} waiting</b>
            <span className="text-[13px] tabular-nums" data-testid="batch-tally">Publish {tally.publish} · Reject {tally.reject} · Move {tally.move} · Leave {tally.leave}</span>
            <button type="button" className="h-9 rounded-[10px] border border-line px-3 text-[13px] font-semibold" onClick={() => setChoice((c) => Object.fromEntries(Object.keys(c).map((k) => [k, "leave"])))}>Set all to leave</button>
            <button type="button" disabled={busy} className="h-10 rounded-[12px] bg-brand px-4 font-semibold text-[#ffffff] disabled:opacity-50" onClick={() => void apply()} data-testid="batch-apply">{busy ? "Applying…" : "Apply decisions"}</button>
          </div>
          {queue.questions.length === 0 && <p data-testid="batch-done">This chapter has no drafts left.</p>}
          <ol className="space-y-3">
            {queue.questions.map((q, i) => (
              <li key={q.id} className={`rounded-[16px] border-2 p-4 ${choice[q.id] === "publish" ? "border-[#4fb985]" : choice[q.id] === "reject" ? "border-[#e0619c]" : "border-line"}`} data-testid="batch-card" data-id={q.id} data-flags={q.flags.join(" ")} data-choice={choice[q.id]}>
                <p className="text-[15px] font-semibold"><span className="mr-2 text-ink-low">{i + 1}.</span>{q.prompt}</p>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {q.options.map((o) => (
                    <li key={o.id} className={`rounded-[10px] px-2 py-1 text-[14px] ${o.id === q.answer ? "bg-[#d7f7e8] font-semibold" : "bg-[#f6f7f9]"}`}>
                      {LETTER[o.id] ?? o.id}. {o.text}{o.id === q.answer && " ✓"}
                    </li>
                  ))}
                </ul>
                {(q.duplicate || q.flags.length > 0) && (
                  <ul className="mt-2 space-y-0.5 text-[13px] font-semibold text-[#a8326e]">
                    {q.duplicate && <li>Exact duplicate already in this chapter: reject it.</li>}
                    {q.flags.map((f) => <li key={f}>{PRESCREEN_TEXT[f as PrescreenFlag]?.en ?? f}</li>)}
                  </ul>
                )}
                <label className="mt-2 block text-[13px] font-semibold">Explanation students see after answering
                  <textarea rows={2} className="mt-1 block w-full rounded-[10px] border border-line bg-sheet p-2 text-[14px] font-normal" value={expl[q.id] ?? ""} onChange={(e) => setExpl((x) => ({ ...x, [q.id]: e.target.value }))} data-testid="batch-expl" />
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={`Decision for question ${i + 1}`}>
                  {(["publish", "reject", "move", "leave"] as const).map((c) => (
                    <button key={c} type="button" role="radio" aria-checked={choice[q.id] === c} onClick={() => setChoice((x) => ({ ...x, [q.id]: c }))} data-testid={`batch-${c}`}
                      className={`h-8 rounded-full border-2 px-3 text-[13px] font-semibold ${choice[q.id] === c ? "border-brand bg-brand-soft text-brand-deep" : "border-line"}`}>
                      {c === "publish" ? "Publish" : c === "reject" ? "Reject" : c === "move" ? "Wrong chapter" : "Leave for later"}
                    </button>
                  ))}
                  {choice[q.id] === "move" && (
                    <select aria-label="Move to chapter" className="h-8 rounded-[10px] border border-line bg-sheet px-2 text-[13px]" value={moveTo[q.id] ?? ""} onChange={(e) => setMoveTo((x) => ({ ...x, [q.id]: e.target.value }))} data-testid="batch-move-to">
                      <option value="">Choose chapter</option>
                      {queue.chapters.filter((c) => c.id !== queue.chapter.id).map((c) => <option key={c.id} value={c.id}>{c.position}. {c.title}</option>)}
                    </select>
                  )}
                </div>
                {errors[q.id] && <p role="alert" className="mt-2 text-[13px] font-semibold text-[#b23a1a]" data-testid="batch-error">Not published: {errors[q.id]}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
