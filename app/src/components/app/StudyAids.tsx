// Study aids inside an AI explanation: table, flashcards, memory trick, chart and process flow. Each shows what it rests
// on and which sources it cites, like every other part of an AI answer. Validation has already dropped anything the
// sources don't support, and a chart only ever plots numbers printed in the cited text.
import { useState } from "react";

import type { L } from "../../content/types";
import type { AiAid, AiBlock } from "../../lib/ai/grounding";
import { useLearner } from "../../lib/store";
import { MathText } from "./MathText";

const BASIS: Record<AiBlock["basis"], { label: L; cls: string }> = {
  textbook: { label: { en: "From your textbook", bn: "তোমার পাঠ্যবই থেকে" }, cls: "bg-mint-soft text-mint" },
  derived: { label: { en: "Organised from your textbook", bn: "পাঠ্যবই থেকে সাজানো" }, cls: "bg-brand-soft text-brand-deep" },
  general: { label: { en: "Memory trick (not from your book); the items are", bn: "মনে রাখার কৌশল (বই থেকে নয়); বিষয়গুলো বইয়ের" }, cls: "bg-paper text-ink-mid" },
  practice: { label: { en: "Practice", bn: "অনুশীলন" }, cls: "bg-amber-soft text-amber" },
  unverified: { label: { en: "Couldn't be checked", bn: "যাচাই করা যায়নি" }, cls: "bg-pink-soft text-pink" },
};
const KIND: Record<AiAid["kind"], L> = {
  table: { en: "Table", bn: "ছক" },
  flashcards: { en: "Flashcards", bn: "ফ্ল্যাশকার্ড" },
  mnemonic: { en: "Memory trick", bn: "মনে রাখার কৌশল" },
  chart: { en: "Chart", bn: "চার্ট" },
  flow: { en: "Step by step", bn: "ধাপে ধাপে" },
};
// Series colours: the palette only, in an order that keeps neighbours distinguishable on charcoal.
const HUES = ["#f9a8d4", "#7b919c", "#c5bac4", "#fce7f3", "#dedcdc", "#989daa", "#57707a"];

export function StudyAids({ aids, sourceNo }: { aids: AiAid[]; sourceNo: (id: number) => number }) {
  return (
    <div className="space-y-3" data-testid="study-aids">
      {aids.map((a, i) => <Aid key={i} a={a} sourceNo={sourceNo} />)}
    </div>
  );
}

function Head({ a, sourceNo, cites }: { a: AiAid; sourceNo: (id: number) => number; cites: number[] }) {
  const { t, tx } = useLearner();
  const basis = a.kind === "flashcards" ? null : a.basis;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{t(KIND[a.kind])}{a.title ? `: ${a.title}` : ""}</span>
      {basis && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BASIS[basis].cls}`}>{t(BASIS[basis].label)}{basis === "general" ? tx(" from your book", "") : ""}</span>}
      {cites.filter((c) => sourceNo(c) > 0).map((c) => <span key={c} className="text-[11px] font-semibold text-ink-mid">{tx(`Source ${sourceNo(c)}`, `উৎস ${sourceNo(c)}`)}</span>)}
    </div>
  );
}

function Aid({ a, sourceNo }: { a: AiAid; sourceNo: (id: number) => number }) {
  const cites = a.kind === "flashcards" ? [...new Set(a.cards.flatMap((c) => c.cites))] : a.cites;
  return (
    <section className="space-y-2 rounded-[14px] border border-line bg-paper/40 p-3" data-aid={a.kind}>
      <Head a={a} sourceNo={sourceNo} cites={cites} />
      {a.kind === "table" && <AidTable a={a} />}
      {a.kind === "flashcards" && <Flashcards a={a} />}
      {a.kind === "mnemonic" && <Mnemonic a={a} />}
      {a.kind === "chart" && <Chart a={a} />}
      {a.kind === "flow" && <Flow a={a} />}
    </section>
  );
}

function AidTable({ a }: { a: Extract<AiAid, { kind: "table" }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[280px] border-collapse text-left text-[14px]">
        <thead><tr>{a.columns.map((c, i) => <th key={i} scope="col" className="border-b border-line px-2 py-1.5 font-semibold text-ink">{c}</th>)}</tr></thead>
        <tbody>{a.rows.map((r, i) => <tr key={i} className="align-top">{r.map((c, j) => <td key={j} className="border-b border-line/60 px-2 py-1.5 text-ink-mid"><MathText commands text={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Flashcards({ a }: { a: Extract<AiAid, { kind: "flashcards" }> }) {
  const { tx } = useLearner();
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const c = a.cards[i];
  const go = (d: number) => { setFlip(false); setI((i + d + a.cards.length) % a.cards.length); };
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setFlip(!flip)} aria-pressed={flip} data-testid="flashcard"
        className="flex min-h-[120px] w-full flex-col items-center justify-center rounded-[14px] border border-brand/30 bg-sheet px-4 py-5 text-center transition-colors hover:border-brand">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-low">{flip ? tx("Answer", "উত্তর") : tx("Question", "প্রশ্ন")}</span>
        <span className="mt-2 text-[16px] leading-relaxed text-ink"><MathText commands text={flip ? c.back : c.front} /></span>
        <span className="mt-3 text-xs text-ink-low">{flip ? tx("Tap to see the question", "প্রশ্ন দেখতে চাপো") : tx("Tap to see the answer", "উত্তর দেখতে চাপো")}</span>
      </button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={() => go(-1)} className="rounded-full border border-line px-3 py-1 font-semibold text-ink-mid hover:text-ink" aria-label={tx("Previous card", "আগের কার্ড")}>‹</button>
        <span className="text-ink-low" aria-live="polite">{tx(`Card ${i + 1} of ${a.cards.length}`, `কার্ড ${i + 1}/${a.cards.length}`)}</span>
        <button type="button" onClick={() => go(1)} className="rounded-full border border-line px-3 py-1 font-semibold text-ink-mid hover:text-ink" aria-label={tx("Next card", "পরের কার্ড")}>›</button>
      </div>
    </div>
  );
}

function Mnemonic({ a }: { a: Extract<AiAid, { kind: "mnemonic" }> }) {
  return (
    <div className="space-y-2">
      <p className="rounded-[12px] bg-sheet px-3 py-2 text-[16px] font-semibold text-ink">{a.text}</p>
      <ul className="flex flex-wrap gap-1.5">{a.items.map((x, i) => <li key={i} className="rounded-full border border-line px-2.5 py-0.5 text-sm text-ink-mid">{x}</li>)}</ul>
    </div>
  );
}

function Flow({ a }: { a: Extract<AiAid, { kind: "flow" }> }) {
  return (
    <ol className="space-y-1.5">
      {a.steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-[#191d23]">{i + 1}</span>
          <span className="text-[15px] leading-relaxed text-ink"><MathText commands text={s} /></span>
        </li>
      ))}
    </ol>
  );
}

function Chart({ a }: { a: Extract<AiAid, { kind: "chart" }> }) {
  const { tx } = useLearner();
  const max = Math.max(...a.values, 1);
  const W = 320, H = 180, P = 28;
  const desc = a.labels.map((l, i) => `${l}: ${a.values[i]}${a.unit ? ` ${a.unit}` : ""}`).join("; ");
  if (a.chart === "pie") {
    const total = a.values.reduce((s, v) => s + v, 0) || 1;
    let ang = -Math.PI / 2;
    return (
      <figure className="space-y-2">
        <svg viewBox="0 0 200 200" className="mx-auto h-44 w-44" role="img" aria-label={desc}>
          {a.values.map((v, i) => {
            const a0 = ang; const a1 = ang + (v / total) * Math.PI * 2; ang = a1;
            const large = a1 - a0 > Math.PI ? 1 : 0;
            const p = (t: number) => `${100 + 90 * Math.cos(t)} ${100 + 90 * Math.sin(t)}`;
            return a.values.length === 1 ? <circle key={i} cx="100" cy="100" r="90" fill={HUES[0]} /> : <path key={i} d={`M100 100 L${p(a0)} A90 90 0 ${large} 1 ${p(a1)} Z`} fill={HUES[i % HUES.length]} stroke="#191d23" strokeWidth="1.5" />;
          })}
        </svg>
        <Legend a={a} />
      </figure>
    );
  }
  const x = (i: number) => P + (a.chart === "line" ? (i * (W - 2 * P)) / Math.max(a.values.length - 1, 1) : (i + 0.5) * ((W - 2 * P) / a.values.length));
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const bw = ((W - 2 * P) / a.values.length) * 0.6;
  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[460px]" role="img" aria-label={desc}>
        <line x1={P} y1={H - P} x2={W - P / 2} y2={H - P} stroke="#989daa" strokeWidth="1" />
        {a.chart === "bar"
          ? a.values.map((v, i) => <g key={i}><rect x={x(i) - bw / 2} y={y(v)} width={bw} height={H - P - y(v)} rx="3" fill={HUES[i % HUES.length]} /><text x={x(i)} y={y(v) - 4} textAnchor="middle" fontSize="10" fill="#dedcdc">{v}</text></g>)
          : <><polyline points={a.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={HUES[0]} strokeWidth="2.5" />{a.values.map((v, i) => <g key={i}><circle cx={x(i)} cy={y(v)} r="3.5" fill={HUES[0]} /><text x={x(i)} y={y(v) - 7} textAnchor="middle" fontSize="10" fill="#dedcdc">{v}</text></g>)}</>}
        {a.labels.map((l, i) => <text key={i} x={x(i)} y={H - P + 13} textAnchor="middle" fontSize="9.5" fill="#c5bac4">{l.length > 10 ? l.slice(0, 9) + "…" : l}</text>)}
      </svg>
      <Legend a={a} />
      <figcaption className="text-xs text-ink-low">{tx("Every number in this chart is printed in your textbook.", "এই চার্টের প্রতিটি সংখ্যা তোমার পাঠ্যবইয়ে ছাপা আছে।")}</figcaption>
    </figure>
  );
}

function Legend({ a }: { a: Extract<AiAid, { kind: "chart" }> }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-mid">
      {a.labels.map((l, i) => <li key={i} className="flex items-center gap-1.5"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: HUES[i % HUES.length] }} />{l}: {a.values[i]}{a.unit ? ` ${a.unit}` : ""}</li>)}
    </ul>
  );
}
