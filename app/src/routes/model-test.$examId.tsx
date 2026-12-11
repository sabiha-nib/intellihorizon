import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Badge, Button, LinkButton, Loading, PageTitle, Panel } from "../components/universe/ui";
import { finishCqMarking, getCqExam, markCqPart, saveCqAnswer, submitCqExam } from "../lib/api/cq.functions";
import { LABEL_BN, type CqLabel } from "../lib/learning/cq";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/model-test/$examId")({
  beforeLoad: ({ params }) => requireAccount(`/model-test/${params.examId}`),
  head: () => ({ meta: [{ title: "Model test | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Paper,
});

type Data = Extract<Awaited<ReturnType<typeof getCqExam>>, { ok: true }>;
type Part = Data["items"][number]["parts"][number];
const LEVEL = { knowledge: { en: "Knowledge", bn: "জ্ঞান" }, comprehension: { en: "Comprehension", bn: "অনুধাবন" }, application: { en: "Application", bn: "প্রয়োগ" }, higher_ability: { en: "Higher ability", bn: "উচ্চতর দক্ষতা" } } as const;
const SOURCE = { textbook_exercise: { en: "From the textbook's exercises", bn: "পাঠ্যবইয়ের অনুশীলনী থেকে" }, teacher_authored: { en: "Written by a teacher for practice (not a board question)", bn: "অনুশীলনের জন্য শিক্ষকের লেখা (বোর্ডের প্রশ্ন নয়)" }, ai_draft: { en: "Drafted with AI from the textbook, then reviewed by a teacher (not a board question)", bn: "পাঠ্যবই থেকে এআই-এর খসড়া, শিক্ষকের যাচাই করা (বোর্ডের প্রশ্ন নয়)" } } as const;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Paper() {
  const { examId } = Route.useParams();
  const { tx, t } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [saving, setSaving] = useState<Record<string, "saving" | "saved" | "failed">>({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const draft = useRef<Record<string, string>>({});
  const load = useCallback(async () => {
    const r = await call(getCqExam({ data: { id: examId } }));
    if (!r.ok) return setErr(r.code);
    setD(r as Data);
    setLeft((r as Data).exam.secondsLeft);
  }, [examId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (left === null || d?.exam.status !== "active") return;
    const id = setInterval(() => setLeft((x) => (x === null ? x : Math.max(0, x - 1))), 1000);
    return () => clearInterval(id);
  }, [left === null, d?.exam.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (p: Part) => {
    const v = draft.current[p.id];
    if (v === undefined || v === (p.answer ?? "")) return;
    setSaving((s) => ({ ...s, [p.id]: "saving" }));
    const r = await call(saveCqAnswer({ data: { examId, partId: p.id, answer: v } }));
    if (r.ok) { p.answer = v; setSaving((s) => ({ ...s, [p.id]: "saved" })); }
    else { setSaving((s) => ({ ...s, [p.id]: "failed" })); setErr(r.code); }
  };
  const submit = async () => {
    setBusy(true);
    for (const it of d?.items ?? []) for (const p of it.parts) await save(p);
    const r = await call(submitCqExam({ data: { id: examId } }));
    setBusy(false); setConfirm(false);
    if (!r.ok) return setErr(r.code);
    await load();
  };
  if (err && !d) return <Frame><p role="alert" className="text-again">{t(msg(err)!)}</p></Frame>;
  if (!d) return <Frame><Loading label={tx("Loading the paper", "প্রশ্নপত্র লোড হচ্ছে")} /></Frame>;
  const active = d.exam.status === "active";
  const timeUp = active && left === 0;
  const answered = d.items.filter((it) => it.parts.some((p) => (draft.current[p.id] ?? p.answer ?? "").trim())).length;
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageTitle title={tx("Creative-question model test", "সৃজনশীল প্রশ্নের মডেল টেস্ট")}
          sub={tx(`${d.items.length} question${d.items.length === 1 ? "" : "s"}; answer any ${d.exam.answerCount}. Practice in board format, not an official board paper.`, `${d.items.length}টি প্রশ্ন; যেকোনো ${d.exam.answerCount}টির উত্তর দাও। বোর্ডের ধাঁচে অনুশীলন, বোর্ডের আসল প্রশ্নপত্র নয়।`)}>
          {active && left !== null && <Badge tone={left < 300 ? "again" : "neutral"} icon="history"><span role="timer" aria-live="off">{timeUp ? tx("Time's up: submit your paper", "সময় শেষ: জমা দাও") : `${tx("Time left", "বাকি সময়")} ${mmss(left)}`}</span></Badge>}
        </PageTitle>
        {err && <p role="alert" className="text-again">{err === "time_up" ? tx("Time is up. Answers can no longer be saved; submit the paper.", "সময় শেষ। আর উত্তর রাখা যাবে না; জমা দাও।") : t(msg(err)!)}</p>}
        {d.exam.status === "marked" && d.exam.result && <Result r={d.exam.result} />}
        {d.exam.status === "submitted" && <p className="rounded-[14px] bg-lilac p-3 text-[15px]" data-testid="marking-intro">{tx("Paper submitted. Now mark each part: read the model answer, then tick every point of the marking scheme your answer really meets. Be honest; this mark is for you.", "জমা হয়েছে। এবার প্রতিটি অংশে নম্বর দাও: নমুনা উত্তর পড়ো, তারপর নম্বর-নির্দেশনার যে যে পয়েন্ট তোমার উত্তরে সত্যিই আছে সেগুলোতে টিক দাও। সৎ থেকো; এই নম্বর তোমার নিজের জন্য।")}</p>}
        <ol className="space-y-5">{d.items.map((it, i) => (
          <li key={it.id}><Panel as="article" className="space-y-4 p-5" data-testid="cq-item">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-low"><span className="font-semibold text-ink">{tx(`Question ${i + 1}`, `প্রশ্ন ${i + 1}`)}</span><span lang="bn">{it.chapter}</span><span>· {t(SOURCE[it.source as keyof typeof SOURCE] ?? SOURCE.teacher_authored)}</span></div>
            <p className="whitespace-pre-line text-[17px] leading-relaxed" lang={it.language}>{it.stem}</p>
            <ol className="space-y-4">{it.parts.map((p) => (
              <li key={p.id} className="space-y-2">
                <p className="text-[16px] font-semibold" lang={it.language}>{LABEL_BN[p.label as CqLabel]}. {p.prompt} <span className="text-[13px] font-normal text-ink-low">({tx(`${p.marks} mark${p.marks === 1 ? "" : "s"}`, `${p.marks} নম্বর`)} · {t(LEVEL[p.level as keyof typeof LEVEL])})</span></p>
                {active ? (
                  <>
                    <textarea aria-label={tx(`Answer to question ${i + 1}, part ${p.label}`, `প্রশ্ন ${i + 1}, ${LABEL_BN[p.label as CqLabel]} অংশের উত্তর`)} lang={it.language} rows={p.marks >= 3 ? 6 : 3} maxLength={8000} disabled={timeUp}
                      defaultValue={p.answer ?? ""} onChange={(e) => { draft.current[p.id] = e.target.value; }} onBlur={() => void save(p)}
                      className="w-full rounded-[12px] border-2 border-line bg-sheet p-3 text-[16px] leading-relaxed outline-none focus:border-brand" />
                    <p className="text-[12px] text-ink-low" aria-live="polite">{saving[p.id] === "saving" ? tx("Saving…", "রাখা হচ্ছে…") : saving[p.id] === "saved" ? tx("Saved", "রাখা হয়েছে") : saving[p.id] === "failed" ? tx("Not saved: check your connection, then click outside the box again.", "রাখা হয়নি: সংযোগ দেখে আবার বাক্সের বাইরে ক্লিক করো।") : tx("Saved when you leave the box.", "বাক্স ছাড়লে রাখা হয়।")}</p>
                  </>
                ) : (
                  <>
                    <div className="rounded-[12px] bg-paper p-3 text-[15px]"><p className="text-[13px] font-semibold text-ink-mid">{tx("Your answer", "তোমার উত্তর")}</p><p className="whitespace-pre-line" lang={it.language}>{p.answer || tx("(not answered)", "(উত্তর নেই)")}</p></div>
                    {"modelAnswer" in p && <div className="rounded-[12px] bg-mint-soft p-3 text-[15px]"><p className="text-[13px] font-semibold text-ink-mid">{tx("Model answer (reviewed)", "নমুনা উত্তর (যাচাই করা)")}</p><p className="whitespace-pre-line" lang={it.language}>{p.modelAnswer}</p></div>}
                    {"rubric" in p && p.rubric && <Rubric examId={examId} part={p} editable={d.exam.status === "submitted" && !!p.answer} onMarked={load} />}
                  </>
                )}
              </li>
            ))}</ol>
          </Panel></li>
        ))}</ol>
        {active && (
          <div className="space-y-3">
            {!confirm ? <Button onClick={() => setConfirm(true)}>{tx("Finish and submit", "শেষ করে জমা দাও")}</Button> : (
              <Panel tone="lift" className="space-y-3 p-5" aria-labelledby="sub-h">
                <h2 id="sub-h" className="font-display text-[20px] font-bold">{tx("Submit this paper?", "প্রশ্নপত্র জমা দেবে?")}</h2>
                <p className="text-[15px] text-ink-mid">{tx(`You've written answers for ${answered} of ${d.items.length} questions; ${d.exam.answerCount} will be marked. You can't change answers after submitting.`, `${d.items.length}টির মধ্যে ${answered}টির উত্তর লিখেছ; ${d.exam.answerCount}টি নম্বর পাবে। জমার পর উত্তর বদলানো যাবে না।`)}</p>
                <div className="flex gap-2"><Button onClick={() => void submit()} disabled={busy}>{busy ? tx("Submitting…", "জমা হচ্ছে…") : tx("Submit", "জমা দাও")}</Button><Button variant="secondary" onClick={() => setConfirm(false)}>{tx("Keep writing", "লিখতে থাকো")}</Button></div>
              </Panel>
            )}
          </div>
        )}
        {d.exam.status === "submitted" && <FinishMarking examId={examId} onDone={load} />}
        <LinkButton to="/model-test" variant="secondary" size="sm">{tx("All model tests", "সব মডেল টেস্ট")}</LinkButton>
      </div>
    </Frame>
  );
}

function Rubric({ examId, part, editable, onMarked }: { examId: string; part: Part; editable: boolean; onMarked: () => Promise<void> }) {
  const { tx } = useLearner();
  const [met, setMet] = useState<string[]>(("criteriaMet" in part && part.criteriaMet) || []);
  const [busy, setBusy] = useState(false);
  const rubric = ("rubric" in part && part.rubric) || [];
  const marked = "awarded" in part && part.awarded !== null && part.awarded !== undefined;
  return (
    <fieldset className="rounded-[12px] border border-line p-3" data-testid="rubric">
      <legend className="px-1 text-[13px] font-semibold text-ink-mid">{tx("Marking scheme (reviewed)", "নম্বর-নির্দেশনা (যাচাই করা)")}{marked ? tx(` · you gave ${part.awarded} of ${part.marks}`, ` · তুমি দিয়েছ ${part.marks}-এর মধ্যে ${part.awarded}`) : ""}</legend>
      <ul className="space-y-1.5">{rubric.map((r) => (
        <li key={r.id}><label className="flex items-start gap-2 text-[15px]"><input type="checkbox" className="mt-1 h-4 w-4" disabled={!editable || busy} checked={met.includes(r.id)} onChange={() => setMet(met.includes(r.id) ? met.filter((x) => x !== r.id) : [...met, r.id])} />
          <span>{r.criterion} <span className="text-ink-low">({tx(`${r.points} mark${r.points === 1 ? "" : "s"}`, `${r.points} নম্বর`)})</span></span></label></li>
      ))}</ul>
      {!part.answer && <p className="mt-1 text-[13px] text-ink-low">{tx("Not answered: 0 marks.", "উত্তর নেই: ০ নম্বর।")}</p>}
      {editable && <Button size="sm" disabled={busy} onClick={async () => { setBusy(true); const r = await call(markCqPart({ data: { examId, partId: part.id, criteriaMet: met } })); setBusy(false); if (r.ok) await onMarked(); }}>{marked ? tx("Update my mark", "নম্বর বদলাও") : tx("Save my mark", "নম্বর রাখো")}</Button>}
    </fieldset>
  );
}

function FinishMarking({ examId, onDone }: { examId: string; onDone: () => Promise<void> }) {
  const { tx, t } = useLearner();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button onClick={async () => { setErr(null); const r = await call(finishCqMarking({ data: { id: examId } })); if (r.ok) await onDone(); else setErr(r.code === "parts_unmarked" ? "parts_unmarked" : r.code); }}>{tx("Finish marking and see my result", "নম্বর দেওয়া শেষ, ফল দেখাও")}</Button>
      {err && <p role="alert" className="text-again">{err === "parts_unmarked" ? tx("Mark every part you answered first.", "আগে উত্তর দেওয়া প্রতিটি অংশে নম্বর দাও।") : t(msg(err)!)}</p>}
    </div>
  );
}

function Result({ r }: { r: NonNullable<Data["exam"]["result"]> }) {
  const { tx, t } = useLearner();
  const levels = Object.entries(r.levels as Record<string, { awarded: number; possible: number }>).filter(([, v]) => v.possible > 0);
  return (
    <Panel tone="lilac" className="space-y-3 p-5" data-testid="cq-result">
      <h2 className="font-display text-[24px] font-bold">{tx(`${r.awarded} of ${r.possible} marks`, `${r.possible}-এর মধ্যে ${r.awarded} নম্বর`)}</h2>
      <p className="text-[14px] text-ink-mid">{tx("Self-marked against the reviewed marking scheme. A practice result, not an official board mark.", "যাচাই করা নম্বর-নির্দেশনা দেখে নিজে দেওয়া নম্বর। অনুশীলনের ফল, বোর্ডের আসল নম্বর নয়।")}</p>
      {levels.length > 0 && <ul className="grid gap-1 text-[15px] sm:grid-cols-2">{levels.map(([k, v]) => <li key={k}>{t(LEVEL[k as keyof typeof LEVEL])}: {v.awarded} / {v.possible}</li>)}</ul>}
      <p className="text-[15px]">{tx(`Answered ${r.answered} question${r.answered === 1 ? "" : "s"}; ${r.required} required.`, `${r.answered}টির উত্তর দিয়েছ; দরকার ছিল ${r.required}টি।`)} {r.notMarkedBecauseExtra.length > 0 && tx(`${r.notMarkedBecauseExtra.length} extra answer(s) weren't marked, as in a board exam.`, `অতিরিক্ত ${r.notMarkedBecauseExtra.length}টি উত্তর নম্বর পায়নি, বোর্ড পরীক্ষার মতো।`)}</p>
      <p className="text-[15px]">{tx(`Time used: ${Math.round(r.seconds / 60)} of ${Math.round(r.durationSec / 60)} minutes.`, `ব্যবহৃত সময়: ${Math.round(r.durationSec / 60)}-এর মধ্যে ${Math.round(r.seconds / 60)} মিনিট।`)}</p>
    </Panel>
  );
}
