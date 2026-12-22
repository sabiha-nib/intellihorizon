import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { call } from "../auth/messages";
import { Icon } from "../universe/icons";
import { bnDigits } from "../universe/learning";
import type { L } from "../../content/types";
import { revealAnswer, toggleBookmark } from "../../lib/api/quiz.functions";
import { useLearner } from "../../lib/store";

/** Where a question comes from. Shown on every question so nothing passes as an official board question. */
export const ORIGIN_LABEL: Record<string, L> = {
  textbook_exercise: { en: "Textbook exercise", bn: "পাঠ্যবইয়ের অনুশীলনী" },
  intellihorizon_reviewed: {
    en: "IntelliHorizon question, reviewed (not an NCTB question)",
    bn: "ইন্টেলিহরাইজনের প্রশ্ন, পর্যালোচিত (এনসিটিবির প্রশ্ন নয়)",
  },
  open_dataset: {
    en: "From an open dataset, reviewed before publishing (not an NCTB question)",
    bn: "উন্মুক্ত ডেটাসেট থেকে, প্রকাশের আগে পর্যালোচিত (এনসিটিবির প্রশ্ন নয়)",
  },
  ai_generated: {
    en: "AI-drafted, reviewed before publishing (not an official question)",
    bn: "এআই-খসড়া, প্রকাশের আগে পর্যালোচিত (আনুষ্ঠানিক প্রশ্ন নয়)",
  },
};
export const DIFF_LABEL: Record<number, L> = {
  1: { en: "Foundation", bn: "ভিত্তি" },
  2: { en: "Developing", bn: "উন্নয়নশীল" },
  3: { en: "Applied", bn: "প্রয়োগ" },
};

export type CardQuestion = {
  id: string;
  type: string;
  prompt: string;
  options: { id: string; text: string }[] | null;
  language: string | null;
  origin: string;
  difficulty: number | null;
  exercise: string | null;
  printedPage: number | null;
  bookmarked: boolean;
  credit?: { dataset: string; licence: string; url: string | null } | null;
};

/** Sends the question, and what the student knows about it, to IntelliTutor as a ready question. */
export function AskTutor({
  prompt,
  mine,
  correct,
}: {
  prompt: string;
  mine?: string | null;
  correct?: string | null;
}) {
  const { tx } = useLearner();
  const q = [
    `${tx("Explain this question", "এই প্রশ্নটি বুঝিয়ে দাও")}: ${prompt.replace(/\s+/g, " ").slice(0, 170)}`,
    mine ? `${tx("My answer", "আমার উত্তর")}: ${mine.slice(0, 50)}` : null,
    correct ? `${tx("Correct answer", "সঠিক উত্তর")}: ${correct.slice(0, 50)}` : null,
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 300);
  return (
    <Link
      to="/tutor"
      search={{ q }}
      className="inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-line px-3.5 text-[14px] font-semibold hover:border-line-strong hover:bg-brand-soft"
      data-testid="explain-in-tutor"
    >
      <Icon name="tutor" size={16} />
      {tx("Explain in IntelliTutor", "ইন্টেলিটিউটরে বুঝে নাও")}
    </Link>
  );
}

/** One published question, read-only: options, origin, a reveal-answer control, save and ask-the-tutor. */
export function QuestionCard({
  q,
  meta,
  top,
  extra,
  onBookmarked,
}: {
  q: CardQuestion;
  meta?: string;
  top?: ReactNode;
  extra?: ReactNode;
  onBookmarked?: (on: boolean) => void;
}) {
  const { tx, t, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const [ans, setAns] = useState<{ correctAnswer: string; explanation: string | null } | null>(
    null,
  );
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(q.bookmarked);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const reveal = async () => {
    if (ans) return setOpen(!open);
    setBusy(true);
    const r = await call(revealAnswer({ data: { questionId: q.id } }));
    setBusy(false);
    if (r.ok) {
      setAns({ correctAnswer: String(r.correctAnswer), explanation: r.explanation ?? null });
      setOpen(true);
      setNote(null);
    } else
      setNote(
        r.code === "in_exam"
          ? tx(
              "This question is in a mock exam you haven't finished. Its answer opens after you submit.",
              "এই প্রশ্নটি তোমার একটি অসমাপ্ত মক পরীক্ষায় আছে। জমা দেওয়ার পর উত্তর দেখা যাবে।",
            )
          : tx("Couldn't load the answer. Try again.", "উত্তর আনা যায়নি। আবার চেষ্টা করো।"),
      );
  };
  const save = async () => {
    const on = !saved;
    setSaved(on);
    const r = await call(toggleBookmark({ data: { questionId: q.id, on } }));
    if (!r.ok) setSaved(!on);
    else onBookmarked?.(on);
  };
  const btn =
    "inline-flex h-10 items-center gap-1.5 rounded-[14px] border border-line px-3.5 text-[14px] font-semibold hover:border-line-strong hover:bg-brand-soft disabled:opacity-60";
  return (
    <article
      className="rounded-[20px] border border-line bg-sheet p-4 md:p-5"
      data-testid="question-card"
      data-question-id={q.id}
    >
      {top}
      <p className="text-[13px] text-ink-low">
        {t(ORIGIN_LABEL[q.origin] ?? ORIGIN_LABEL.intellihorizon_reviewed)}
        {q.exercise ? ` · ${q.exercise}` : ""}
        {q.printedPage ? tx(`, page ${q.printedPage}`, `, পৃষ্ঠা ${N(q.printedPage)}`) : ""}
        {q.difficulty && DIFF_LABEL[q.difficulty] ? ` · ${t(DIFF_LABEL[q.difficulty])}` : ""}
        {meta ? ` · ${meta}` : ""}
      </p>
      {q.credit && (
        <p className="text-[12px] text-ink-low" data-testid="question-credit">
          {tx("Source: ", "উৎস: ")}
          {q.credit.url ? <a href={q.credit.url} target="_blank" rel="noreferrer" className="underline">{q.credit.dataset}</a> : q.credit.dataset}
          {q.credit.licence ? ` (${q.credit.licence}${tx(", adapted", ", পরিমার্জিত")})` : ""}
        </p>
      )}
      <h3
        className="mt-2 whitespace-pre-line text-[17px] font-semibold leading-relaxed"
        lang={q.language ?? "bn"}
      >
        {q.prompt}
      </h3>
      {q.type === "mcq" && q.options && (
        <ol className="mt-3 grid gap-1.5 sm:grid-cols-2" lang={q.language ?? "bn"}>
          {q.options.map((o) => (
            <li
              key={o.id}
              className={`flex items-start gap-2 rounded-[12px] border px-3 py-2 text-[15px] ${open && ans?.correctAnswer === o.text ? "border-mint bg-mint-soft" : "border-line"}`}
            >
              <span className="font-bold text-ink-mid">{o.id}.</span>
              <span>{o.text}</span>
            </li>
          ))}
        </ol>
      )}
      {extra}
      {open && ans && (
        <div
          className="mt-3 rounded-[14px] bg-mint-soft p-3 text-[15px]"
          data-testid="revealed-answer"
        >
          <p>
            <span className="font-semibold">{tx("Answer", "উত্তর")}:</span>{" "}
            <span lang="bn">{ans.correctAnswer}</span>
          </p>
          {ans.explanation && (
            <p className="mt-1 whitespace-pre-line text-ink-mid" lang="bn">
              {ans.explanation}
            </p>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="mt-3 text-[14px] text-again">
          {note}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          onClick={() => void reveal()}
          disabled={busy}
          aria-expanded={open}
          data-testid="reveal"
        >
          {open ? tx("Hide answer", "উত্তর লুকাও") : tx("Show answer", "উত্তর দেখো")}
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => void save()}
          aria-pressed={saved}
          data-testid="bookmark"
        >
          <Icon name="saved" size={16} />
          {saved ? tx("Saved", "রাখা আছে") : tx("Save to Mistake Book", "ভুলের খাতায় রাখো")}
        </button>
        <AskTutor prompt={q.prompt} correct={open ? ans?.correctAnswer : null} />
      </div>
    </article>
  );
}
