import type { L } from "../../content/types";
import type { ChapterState } from "../../lib/learning/chapter-path";
import { useLearner } from "../../lib/store";

export const STATE_LABEL: Record<ChapterState, L> = {
  not_started: { en: "Not started", bn: "শুরু হয়নি" },
  learning: { en: "Learning", bn: "শিখছ" },
  practising: { en: "Practising", bn: "অনুশীলন চলছে" },
  ready: { en: "Ready to complete", bn: "সম্পন্ন করার জন্য প্রস্তুত" },
  done: { en: "Complete", bn: "সম্পন্ন" },
};

/** What to do next in a chapter, in one line, for a "continue" card or a chapter row. */
export const STATE_NEXT: Record<ChapterState, L> = {
  not_started: { en: "Start with IntelliTutor", bn: "ইন্টেলিটিউটরের সঙ্গে শুরু করো" },
  learning: { en: "Next: practise it", bn: "এবার অনুশীলন করো" },
  practising: { en: "Keep practising", bn: "অনুশীলন চালিয়ে যাও" },
  ready: { en: "Mark it complete", bn: "সম্পন্ন চিহ্নিত করো" },
  done: { en: "Revise any time", bn: "যেকোনো সময় ঝালিয়ে নাও" },
};

export function StateChip({ state, className = "" }: { state: ChapterState; className?: string }) {
  const { t } = useLearner();
  return <span className={`ih-state ih-state--${state} ${className}`} data-state={state}>{t(STATE_LABEL[state])}</span>;
}

/** The three steps of a chapter as a small meter: learn, practise, complete. */
export function StepMeter({ state }: { state: ChapterState }) {
  const { tx } = useLearner();
  const lit = state === "done" ? 3 : state === "ready" ? 2 : state === "practising" ? 2 : state === "learning" ? 1 : 0;
  const half = state === "practising";
  const names = [tx("Learn", "শেখো"), tx("Practise", "অনুশীলন"), tx("Complete", "সম্পন্ন")];
  return (
    <span className="ih-steps" role="img" aria-label={tx(`${lit} of 3 steps`, `৩ ধাপের ${lit}টি`)}>
      {names.map((n, i) => <i key={n} className={i < lit ? (half && i === 1 ? "is-half" : "is-on") : ""} title={n} />)}
    </span>
  );
}
