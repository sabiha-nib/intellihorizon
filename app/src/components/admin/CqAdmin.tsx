// Creative questions (সৃজনশীল): write a stem with parts ক–ঘ, marks, model answers and a marking rubric; then review and
// publish as separate, audited steps. Students see only published items; the database refuses anything else.
import { useEffect, useState } from "react";

import { getBookStructure } from "../../lib/api/admin.functions";
import { listCqItems, reviewCqItem, saveCqItem } from "../../lib/api/cq.functions";
import { CQ_LABELS, CQ_LEVELS, LABEL_BN, type CqLabel, type CqLevel } from "../../lib/learning/cq";
import { call } from "../auth/messages";
import { Badge, Button } from "../universe/ui";

const f = "h-10 rounded-[10px] border border-ink-low/35 bg-sheet px-3 text-[15px] outline-none focus:border-ink";
const ta = "w-full rounded-[10px] border border-ink-low/35 bg-sheet p-2 text-[15px] outline-none focus:border-ink";
type T = Record<string, string | number | null>;
type PartForm = { level: CqLevel; marks: number; prompt: string; modelAnswer: string; rubric: string };
const DEFAULT_PARTS: PartForm[] = [
  { level: "knowledge", marks: 1, prompt: "", modelAnswer: "", rubric: "" },
  { level: "comprehension", marks: 2, prompt: "", modelAnswer: "", rubric: "" },
  { level: "application", marks: 3, prompt: "", modelAnswer: "", rubric: "" },
  { level: "higher_ability", marks: 4, prompt: "", modelAnswer: "", rubric: "" },
];
const CHECK = (c: string) => c.replace(/_/g, " ");
type Item = Extract<Awaited<ReturnType<typeof listCqItems>>, { ok: true }>["items"][number];

/** Rubric lines are written one per line as "points | criterion", e.g. "1 | Names the process correctly". */
export function parseRubric(s: string): { points: number; criterion: string }[] {
  return s.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [p, ...rest] = l.split("|"); return { points: Number(p.trim()), criterion: rest.join("|").trim() }; });
}

export function CqAdmin({ books }: { books: { id: string; title: string; subject_name: string }[] }) {
  const [bookId, setBookId] = useState("");
  const [chapters, setChapters] = useState<T[]>([]);
  const [chapterId, setChapterId] = useState("");
  const [language, setLanguage] = useState<"bn" | "en">("bn");
  const [stem, setStem] = useState("");
  const [source, setSource] = useState<"textbook_exercise" | "teacher_authored" | "ai_draft">("teacher_authored");
  const [page, setPage] = useState("");
  const [evidence, setEvidence] = useState("");
  const [parts, setParts] = useState<PartForm[]>(DEFAULT_PARTS);
  const [status, setStatus] = useState<"draft" | "reviewed" | "published">("draft");
  const [items, setItems] = useState<Item[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (bookId) void call(getBookStructure({ data: { textbookId: bookId } })).then((r) => { if (r.ok) { setChapters((r as { chapters: T[] }).chapters); setChapterId(""); } }); }, [bookId]);
  const load = async () => { const r = await call(listCqItems({ data: { status } })); if (r.ok) setItems((r as { items: Item[] }).items); else setMsg({ ok: false, text: r.code }); };
  useEffect(() => { void load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  const setPart = (i: number, p: Partial<PartForm>) => setParts(parts.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const save = async () => {
    setMsg(null);
    const used = parts.filter((p) => p.prompt.trim());
    const bad = used.map((p, i) => ({ i, rows: parseRubric(p.rubric) })).find((x) => !x.rows.length || x.rows.some((r) => !Number.isInteger(r.points) || r.points < 1 || !r.criterion));
    if (bad) return setMsg({ ok: false, text: `Part ${LABEL_BN[CQ_LABELS[bad.i]]}: write the rubric as one "points | criterion" line per point.` });
    const r = await call(saveCqItem({ data: { id: null, chapterId, language, stem, source, sourcePage: page ? Number(page) : null, evidence: evidence || null,
      parts: used.map((p, i) => ({ label: CQ_LABELS[i] as CqLabel, level: p.level, marks: p.marks, prompt: p.prompt, modelAnswer: p.modelAnswer, rubric: parseRubric(p.rubric) })) } }));
    if (!r.ok) return setMsg({ ok: false, text: (r as { detail?: string }).detail ?? r.code });
    setStem(""); setParts(DEFAULT_PARTS); setEvidence(""); setPage("");
    setMsg({ ok: true, text: "Saved as a draft. Students can't see it until it is reviewed and published." });
    if (status === "draft") void load();
  };
  const act = async (id: string, action: "mark_reviewed" | "publish" | "unpublish" | "return_to_draft") => {
    const r = await call(reviewCqItem({ data: { id, action } }));
    if (!r.ok) return setMsg({ ok: false, text: `Not done: ${((r as { detail?: string }).detail ?? r.code).split(",").map(CHECK).join("; ")}` });
    setMsg({ ok: true, text: "Done. Recorded in the audit log." });
    void load();
  };
  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-labelledby="cq-new">
        <h3 id="cq-new" className="font-display text-lg font-bold">Write a creative question</h3>
        <p className="text-sm text-ink-mid">Use the textbook's own exercises or a teacher's question. Never present a practice question as a board question. Every part needs a model answer and a rubric whose points add up to the part's marks.</p>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm font-semibold">Book <select aria-label="Book" className={`${f} ml-1 max-w-[18rem]`} value={bookId} onChange={(e) => setBookId(e.target.value)}><option value="">Choose</option>{books.map((b) => <option key={b.id} value={b.id}>{b.subject_name} · {b.title}</option>)}</select></label>
          {chapters.length > 0 && <label className="text-sm font-semibold">Chapter <select aria-label="Chapter" className={`${f} ml-1 max-w-[16rem]`} value={chapterId} onChange={(e) => setChapterId(e.target.value)}><option value="">Choose</option>{chapters.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.position)}. {String(c.title)}</option>)}</select></label>}
          <label className="text-sm font-semibold">Language <select aria-label="Language" className={`${f} ml-1`} value={language} onChange={(e) => setLanguage(e.target.value as "bn" | "en")}><option value="bn">Bangla</option><option value="en">English</option></select></label>
          <label className="text-sm font-semibold">Source <select aria-label="Source" className={`${f} ml-1`} value={source} onChange={(e) => setSource(e.target.value as typeof source)}><option value="teacher_authored">Teacher-written practice</option><option value="textbook_exercise">Textbook exercise</option><option value="ai_draft">AI draft (needs evidence)</option></select></label>
          {source === "textbook_exercise" && <label className="text-sm font-semibold">Printed page <input aria-label="Printed page" className={`${f} ml-1 w-20`} value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, ""))} /></label>}
        </div>
        {source === "ai_draft" && <label className="block text-sm font-semibold">Evidence: the textbook passage this relies on<textarea aria-label="Evidence" className={ta} rows={2} value={evidence} onChange={(e) => setEvidence(e.target.value)} /></label>}
        <label className="block text-sm font-semibold">Stem (উদ্দীপক)<textarea aria-label="Stem" className={ta} rows={4} value={stem} onChange={(e) => setStem(e.target.value)} lang={language} /></label>
        {parts.map((p, i) => (
          <fieldset key={i} className="space-y-2 rounded-[12px] border border-line p-3">
            <legend className="px-1 text-sm font-semibold">Part {LABEL_BN[CQ_LABELS[i]]} (leave the question empty to omit this and later parts)</legend>
            <div className="flex flex-wrap gap-3">
              <label className="text-sm">Level <select aria-label={`Part ${CQ_LABELS[i]} level`} className={`${f} ml-1`} value={p.level} onChange={(e) => setPart(i, { level: e.target.value as CqLevel })}>{CQ_LEVELS.map((l) => <option key={l} value={l}>{l.replace("_", " ")}</option>)}</select></label>
              <label className="text-sm">Marks <input aria-label={`Part ${CQ_LABELS[i]} marks`} type="number" min={1} max={10} className={`${f} ml-1 w-20`} value={p.marks} onChange={(e) => setPart(i, { marks: Number(e.target.value) })} /></label>
            </div>
            <label className="block text-sm">Question<textarea aria-label={`Part ${CQ_LABELS[i]} question`} className={ta} rows={2} value={p.prompt} onChange={(e) => setPart(i, { prompt: e.target.value })} lang={language} /></label>
            <label className="block text-sm">Model answer<textarea aria-label={`Part ${CQ_LABELS[i]} model answer`} className={ta} rows={3} value={p.modelAnswer} onChange={(e) => setPart(i, { modelAnswer: e.target.value })} lang={language} /></label>
            <label className="block text-sm">Rubric, one "points | criterion" per line<textarea aria-label={`Part ${CQ_LABELS[i]} rubric`} className={ta} rows={3} value={p.rubric} onChange={(e) => setPart(i, { rubric: e.target.value })} lang={language} /></label>
          </fieldset>
        ))}
        <Button disabled={!chapterId || stem.trim().length < 10 || !parts[0].prompt.trim()} onClick={() => void save()}>Save as draft</Button>
        {msg && <p role="status" className={`rounded-[12px] p-3 text-sm ${msg.ok ? "bg-mint-soft" : "bg-again-soft"}`}>{msg.text}</p>}
      </section>
      <section className="space-y-3" aria-labelledby="cq-list">
        <h3 id="cq-list" className="font-display text-lg font-bold">Review and publish</h3>
        <div role="tablist" className="flex gap-2">{(["draft", "reviewed", "published"] as const).map((s) => <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)} className={`h-10 rounded-[12px] border-2 px-4 text-[15px] font-semibold ${status === s ? "border-brand bg-brand-soft" : "border-line"}`}>{s === "draft" ? "Drafts" : s === "reviewed" ? "Reviewed" : "Published"}</button>)}</div>
        {!items ? <p>Loading…</p> : !items.length ? <p className="text-ink-mid">Nothing here.</p> : (
          <ul className="space-y-3">{items.map((it) => (
            <li key={it.id} className="space-y-2 rounded-[14px] border border-line p-4" data-testid="cq-admin-item">
              <div className="flex flex-wrap gap-2 text-[13px] text-ink-mid"><Badge>Class {it.grade} · {it.subject_key}</Badge><span lang="bn">{it.chapter_title}</span><Badge tone={it.source === "textbook_exercise" ? "mint" : "pink"}>{it.source.replace("_", " ")}</Badge></div>
              <p className="whitespace-pre-line text-[15px]" lang={it.language}>{it.stem}</p>
              <ul className="text-[14px]">{it.parts.map((p) => <li key={p.label}>{LABEL_BN[p.label]}. {p.prompt} ({p.marks}) · rubric {p.rubric.map((r) => r.points).join("+")}</li>)}</ul>
              {it.checks.length > 0 && <ul className="list-disc pl-5 text-[14px] text-again">{it.checks.map((c) => <li key={c}>{CHECK(c)}</li>)}</ul>}
              <div className="flex flex-wrap gap-2">
                {it.review_status === "draft" && <Button size="sm" disabled={it.checks.length > 0} onClick={() => void act(it.id, "mark_reviewed")}>Mark reviewed</Button>}
                {it.review_status === "reviewed" && <Button size="sm" disabled={it.checks.length > 0} onClick={() => void act(it.id, "publish")}>Publish to students</Button>}
                {it.review_status === "reviewed" && <Button size="sm" variant="secondary" onClick={() => void act(it.id, "return_to_draft")}>Send back to draft</Button>}
                {it.review_status === "published" && <Button size="sm" variant="secondary" onClick={() => void act(it.id, "unpublish")}>Unpublish</Button>}
              </div>
            </li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}
