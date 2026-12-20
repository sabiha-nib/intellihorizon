import type { L } from "../../content/types";
import type { AiBlock, AiExplanation as Ai, OrchestrationInfo } from "../../lib/ai/grounding";
import type { Excerpt } from "../../lib/tutor/types";
import { useLearner } from "../../lib/store";
import { RichText } from "./RichText";
import { ModulePic } from "../universe/ModulePics";
import { SITUATION_LABEL, type SituationId } from "../../lib/tutor/situation";
import { SpeakButton } from "./Speak";
import { StudyAids } from "./StudyAids";
import { isReviewed, sourceQuality } from "../../lib/tutor/evidence";

/** What each part of an AI explanation rests on. Shown on every block so generated wording is never mistaken for the book. */
const BASIS: Record<AiBlock["basis"], { label: L; cls: string }> = {
  textbook: { label: { en: "From your textbook", bn: "তোমার পাঠ্যবই থেকে" }, cls: "bg-mint-soft text-mint" },
  derived: { label: { en: "Explained from your textbook", bn: "পাঠ্যবই থেকে ব্যাখ্যা" }, cls: "bg-brand-soft text-brand-deep" },
  general: { label: { en: "General explanation, not from your book", bn: "সাধারণ ব্যাখ্যা, বই থেকে নয়" }, cls: "bg-paper text-ink-mid" },
  practice: { label: { en: "Practice question written by AI", bn: "এআই-এর লেখা অনুশীলন প্রশ্ন" }, cls: "bg-amber-soft text-amber" },
  unverified: { label: { en: "Couldn't be checked against your book", bn: "বইয়ের সঙ্গে মেলানো যায়নি" }, cls: "bg-pink-soft text-pink" },
};
const ROLE: Record<AiBlock["role"], L> = {
  direct: { en: "Answer", bn: "উত্তর" },
  explanation: { en: "Explanation", bn: "ব্যাখ্যা" },
  step: { en: "Step", bn: "ধাপ" },
  example: { en: "Example", bn: "উদাহরণ" },
  connection: { en: "In your textbook", bn: "পাঠ্যবইয়ে" },
  check: { en: "Check yourself", bn: "নিজেকে যাচাই করো" },
  part: { en: "Answer", bn: "উত্তর" },
};
const STATUS: Partial<Record<Ai["status"], L>> = {
  not_configured: { en: "AI explanations aren't switched on for IntelliHorizon yet, so you're seeing the textbook text on its own.", bn: "ইন্টেলিহরাইজনে এআই ব্যাখ্যা এখনো চালু হয়নি, তাই শুধু পাঠ্যবইয়ের লেখা দেখছ।" },
  unavailable: { en: "The AI explanation couldn't be made just now. Here is the textbook text; nothing has been made up.", bn: "এই মুহূর্তে এআই ব্যাখ্যা তৈরি করা যায়নি। এখানে পাঠ্যবইয়ের লেখা আছে; কিছু বানানো হয়নি।" },
  rejected: { en: "The AI's explanation didn't match your textbook closely enough, so I'm not showing it. Read the textbook text below.", bn: "এআই-এর ব্যাখ্যা তোমার বইয়ের সঙ্গে যথেষ্ট মেলেনি, তাই দেখাচ্ছি না। নিচের লেখাটি পড়ো।" },
  insufficient: { en: "The textbook text I found doesn't explain this fully, so there's no AI explanation. Read the passage below, or ask a narrower question.", bn: "পাঠ্যবইয়ের যে লেখা পেয়েছি তা এটি পুরোপুরি ব্যাখ্যা করে না, তাই এআই ব্যাখ্যা নেই। নিচের অংশটি পড়ো, বা আরও নির্দিষ্ট প্রশ্ন করো।" },
  disputed: { en: "Independent checks disagreed about this explanation and your textbook text couldn't settle it, so I'm not showing it. A teacher will look at it. Read the textbook text below.", bn: "এই ব্যাখ্যা নিয়ে স্বাধীন যাচাইগুলো একমত হয়নি, আর তোমার বইয়ের লেখা দিয়েও মীমাংসা হয়নি, তাই দেখাচ্ছি না। একজন শিক্ষক এটি দেখবেন। নিচের পাঠ্যবইয়ের লেখাটি পড়ো।" },
  limit: { en: "You've used today's AI explanations. The textbook text still works, and more explanations are available tomorrow.", bn: "আজকের এআই ব্যাখ্যা শেষ। পাঠ্যবইয়ের লেখা দেখা যাবে, কাল আবার ব্যাখ্যা পাবে।" },
};

const ROLE_PIC: Record<AiBlock["role"], string> = { direct: "explain", explanation: "learn", step: "path", example: "sessions", connection: "library", check: "quiz", part: "cq" };

/** A picture for each part of the answer; a creative-question part shows its own letter (ক, খ, গ, ঘ). Decorative. */
function BlockBadge({ role, title }: { role: AiBlock["role"]; title?: string | null }) {
  const letter = role === "part" ? (title ?? "").trim().match(/^\(?([কখগঘ]|[a-d])[).]/i)?.[1] : undefined;
  return (
    <span className={`ih-blk-badge${letter ? " ih-blk-badge--letter" : ""}`} aria-hidden="true">
      {letter ? letter : <ModulePic id={ROLE_PIC[role]} size={24} />}
    </span>
  );
}

export function AiExplanation({ ai, excerpts, lang = null }: { ai: Ai; excerpts: Excerpt[]; lang?: "bn" | "en" | "mixed" | null }) {
  const { t, tx } = useLearner();
  const sourceNo = (id: number) => excerpts.findIndex((e) => e.source.passageId === id) + 1;
  if (ai.status !== "ok") {
    const msg = STATUS[ai.status];
    return msg ? <p className="rounded-[12px] bg-paper px-3 py-2 text-sm text-ink-mid" data-ai-status={ai.status}>{t(msg)}</p> : null;
  }
  return (
    <section className="ih-ai-card space-y-3" aria-label={tx("AI explanation", "এআই ব্যাখ্যা")} data-ai-status="ok">
      {ai.situation && ai.situation in SITUATION_LABEL && (
        <p className="ih-tutor-kind" data-testid="tutor-situation" data-situation={ai.situation}>IntelliTutor · {t(SITUATION_LABEL[ai.situation as SituationId])}</p>
      )}
      <p className="ih-ai-note text-xs font-semibold text-ink-mid">{ai.general ? tx("AI explanation from general knowledge, not from your textbook", "এআই ব্যাখ্যা, সাধারণ জ্ঞান থেকে, তোমার পাঠ্যবই থেকে নয়") : tx("AI explanation, built from the textbook text below", "এআই ব্যাখ্যা, নিচের পাঠ্যবইয়ের লেখা থেকে তৈরি")}</p>
      <ol className="ih-blk-list space-y-3">
        {ai.blocks.map((b, i) => (
          <li key={i} className={`ih-blk ih-blk--${b.role}`} data-role={b.role}>
            <BlockBadge role={b.role} title={b.title} />
            <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {b.title
                ? <span className={b.role === "direct" && /^(উত্তর|answer)\s*[:：]/i.test(b.title) ? "ih-blk-answer" : "ih-blk-title"}><RichText text={b.title} /></span>
                : <span className="text-sm font-semibold">{t(ROLE[b.role])}</span>}
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BASIS[b.basis].cls}`}>{t(BASIS[b.basis].label)}{(b.basis === "textbook" || b.basis === "derived") && b.cites.some((c) => { const e = excerpts.find((x) => x.source.passageId === c); return e && !isReviewed(e.source.extraction); }) ? tx(" · unreviewed scanned text", " · যাচাই-না-করা স্ক্যান করা লেখা") : ""}</span>
              {b.cites.filter((c) => sourceNo(c) > 0).map((c) => <span key={c} className="text-[11px] font-semibold text-ink-mid">{tx(`Source ${sourceNo(c)}`, `উৎস ${sourceNo(c)}`)}</span>)}
            </div>
            {b.role === "part" && <p className="ih-blk-uttor">{/[\u0980-\u09FF]/.test(b.title ?? b.text) ? "উত্তর:" : "Answer:"}</p>}
            <RichText className="text-[15px] leading-relaxed" text={b.text} />
            </div>
          </li>
        ))}
      </ol>
      {ai.aids && ai.aids.length > 0 && <StudyAids aids={ai.aids} sourceNo={sourceNo} />}
      {ai.quotes.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{tx("Exact words from your book", "তোমার বইয়ের হুবহু কথা")}</p>
          {ai.quotes.map((q, i) => {
            const e = excerpts.find((x) => x.source.passageId === q.passageId);
            return (
              <blockquote key={i} lang={e?.source.language} className="border-l-[3px] border-thread pl-3 text-[15px] leading-relaxed">
                “{q.text}”
                {e && <span className="mt-0.5 block text-xs text-ink-mid">{tx(`Source ${sourceNo(q.passageId)}: ${e.source.title}${e.source.printedPage ? `, printed page ${e.source.printedPage}` : ""}`, `উৎস ${sourceNo(q.passageId)}: ${e.source.title}${e.source.printedPage ? `, ছাপা পৃষ্ঠা ${e.source.printedPage}` : ""}`)}</span>}
              </blockquote>
            );
          })}
        </div>
      )}
      <SpeakButton lang={lang === "en" ? "en" : "bn"} parts={ai.blocks.map((b) => `${t(BASIS[b.basis].label)}. ${b.title ?? t(ROLE[b.role])}: ${b.text.replace(/\$|\*\*/g, "")}`)} />
      {!ai.general && <SourceQualityNote excerpts={excerpts} />}
      {ai.orchestration && <HowChecked o={ai.orchestration} />}
      {ai.general && <p className="text-xs text-ink-low">{tx("No textbook passage was used. A second AI model checked it for mistakes where one was available; check with your teacher too.", "কোনো পাঠ্যবইয়ের অংশ ব্যবহার হয়নি। সম্ভব হলে আরেকটি এআই মডেল ভুল আছে কি না দেখেছে; শিক্ষকের কাছেও মিলিয়ে নিয়ো।")}</p>}
      {!ai.general && <p className="text-xs text-ink-low">{tx("Written by an AI model from the sources listed below. Labels show what comes from your book and what doesn't. Check with your teacher if something seems wrong.", "নিচের উৎসগুলো থেকে একটি এআই মডেল লিখেছে। কোনটি বই থেকে আর কোনটি নয়, লেবেলে দেখানো আছে। কিছু ভুল মনে হলে শিক্ষককে জিজ্ঞেস করো।")}</p>}
    </section>
  );
}

const LEVEL: Record<OrchestrationInfo["assurance"]["level"], { label: L; cls: string }> = {
  checked_twice: { label: { en: "Checked against the textbook text shown below and by a second, independent AI model", bn: "নিচে দেখানো পাঠ্যবইয়ের লেখার সঙ্গে এবং আরেকটি স্বাধীন এআই মডেল দিয়ে যাচাই করা" }, cls: "text-mint" },
  checked: { label: { en: "Checked against the textbook text shown below", bn: "নিচে দেখানো পাঠ্যবইয়ের লেখার সঙ্গে যাচাই করা" }, cls: "text-brand-deep" },
  limited: { label: { en: "Checked against the textbook text shown below, with limits (see below)", bn: "নিচে দেখানো পাঠ্যবইয়ের লেখার সঙ্গে যাচাই করা, কিছু সীমাবদ্ধতাসহ (নিচে দেখো)" }, cls: "text-amber" },
};
const ROLE_LINE: Record<OrchestrationInfo["calls"][number]["role"], (n: string, ok: boolean) => L> = {
  author: (n) => ({ en: `Written by ${n}`, bn: `লিখেছে ${n}` }),
  reviewer: (n, ok) => (ok ? { en: `Checked independently by ${n}`, bn: `স্বাধীনভাবে যাচাই করেছে ${n}` } : { en: `${n} couldn't do the second check this time`, bn: `${n} এবার দ্বিতীয় যাচাই করতে পারেনি` }),
  independent: (n, ok) => (ok ? { en: `Answered separately by ${n}, for comparison`, bn: `তুলনার জন্য আলাদাভাবে উত্তর দিয়েছে ${n}` } : { en: `${n} couldn't give a separate answer this time`, bn: `${n} এবার আলাদা উত্তর দিতে পারেনি` }),
  fallback: (n) => ({ en: `${n} didn't respond, so another model answered`, bn: `${n} সাড়া দেয়নি, তাই অন্য মডেল উত্তর দিয়েছে` }),
};

/** "How this was checked": which models took part and which checks ran. Never a confidence score from a model. */
function HowChecked({ o }: { o: OrchestrationInfo }) {
  const { t, tx } = useLearner();
  const lv = LEVEL[o.assurance.level];
  return (
    <details className="rounded-[12px] bg-paper px-3 py-2 text-sm" data-assurance={o.assurance.level} data-strategy={o.strategy}>
      <summary className={`cursor-pointer font-semibold ${lv.cls}`}>{t(lv.label)}</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-mid">
        {o.calls.map((c, i) => <li key={i} data-role={c.role} data-provider={c.provider}>{t(ROLE_LINE[c.role](c.label, c.ok))}</li>)}
        {o.assurance.reasons.includes("no_textbook_passage")
          ? <li>{tx("No textbook passage covered this question, so nothing here is labelled as from your book.", "কোনো পাঠ্যবইয়ের অংশ এই প্রশ্ন ধরে না, তাই এখানে কিছুই বই থেকে বলে দেখানো হয়নি।")}</li>
          : <li>{tx("Every citation and quotation was matched against the retrieved textbook text.", "প্রতিটি উৎসনির্দেশ ও উদ্ধৃতি খুঁজে পাওয়া পাঠ্যবইয়ের লেখার সঙ্গে মেলানো হয়েছে।")}</li>}
        {o.assurance.reasons.includes("corrected") && <li>{tx("The first draft was found to contain a factual mistake, so it was rewritten by the checking model and checked again.", "প্রথম খসড়ায় তথ্যগত ভুল পাওয়া গিয়েছিল, তাই যাচাইকারী মডেল এটি আবার লিখেছে এবং আবার যাচাই করা হয়েছে।")}</li>}
        {o.assurance.reasons.includes("fact_checked") && <li>{tx("A second, independent AI model checked it for factual mistakes; anything it found wrong was removed.", "আরেকটি স্বাধীন এআই মডেল তথ্যগত ভুল আছে কি না দেখেছে; ভুল পাওয়া অংশ বাদ দেওয়া হয়েছে।")}</li>}
        {o.arithmeticChecked && <li>{tx("Every calculation was recalculated exactly by the app, not by a model.", "প্রতিটি হিসাব অ্যাপ নিজে হুবহু আবার কষেছে, কোনো মডেল নয়।")}</li>}
        {o.removed > 0 && <li>{tx(`${o.removed} part(s) were removed because they failed a check.`, `যাচাইয়ে টেকেনি বলে ${o.removed}টি অংশ বাদ দেওয়া হয়েছে।`)}</li>}
        {o.downgraded > 0 && <li>{tx(`${o.downgraded} part(s) are no longer labelled as from your book.`, `${o.downgraded}টি অংশকে আর বই থেকে বলে দেখানো হচ্ছে না।`)}</li>}
        {o.assurance.reasons.includes("partial_evidence") && <li>{tx("Your textbook text only partly covers this question.", "তোমার বইয়ের লেখা এই প্রশ্নের শুধু একাংশ জুড়ে আছে।")}</li>}
        {o.economy && <li>{tx("The second check was skipped to stay within today's AI budget.", "আজকের এআই বাজেটের মধ্যে থাকতে দ্বিতীয় যাচাই বাদ দেওয়া হয়েছে।")}</li>}
        <li>{tx("Agreement between AI models is never treated as proof; only your textbook is.", "এআই মডেলগুলো একমত হলেই তা প্রমাণ ধরা হয় না; প্রমাণ শুধু তোমার পাঠ্যবই।")}</li>
      </ul>
    </details>
  );
}

/** What the textbook text behind this answer is: reviewed against the printed page, or machine-read and unreviewed. */
function SourceQualityNote({ excerpts }: { excerpts: Excerpt[] }) {
  const { tx } = useLearner();
  const q = sourceQuality(excerpts.map((e) => ({ extraction: e.source.extraction })));
  if (q.kind === "none") return null;
  const text = q.kind === "all_reviewed"
    ? tx(`Textbook text: all ${q.total} passage(s) were checked against the printed page by a person.`, `পাঠ্যবইয়ের লেখা: ${q.total}টি অংশই একজন মানুষ ছাপা পৃষ্ঠার সঙ্গে মিলিয়েছেন।`)
    : q.kind === "all_unreviewed"
      ? tx(`Textbook text: ${q.total === 1 ? "this passage was" : `all ${q.total} passages were`} read from scanned pages by OCR and haven't been reviewed by a person yet. A letter or word may be misread; check your printed book.`, `পাঠ্যবইয়ের লেখা: ${q.total === 1 ? "অংশটি" : `${q.total}টি অংশই`} স্ক্যান করা পৃষ্ঠা থেকে ওসিআর দিয়ে পড়া, এখনো কোনো মানুষ যাচাই করেননি। কোনো অক্ষর বা শব্দ ভুল পড়া হতে পারে; ছাপা বই দেখে নাও।`)
      : tx(`Textbook text: ${q.reviewed} of ${q.total} passages were checked against the printed page; ${q.unreviewed} ${q.unreviewed === 1 ? "is" : "are"} unreviewed OCR text. Check your printed book.`, `পাঠ্যবইয়ের লেখা: ${q.total}টির মধ্যে ${q.reviewed}টি ছাপা পৃষ্ঠার সঙ্গে মেলানো; ${q.unreviewed}টি যাচাই-না-করা ওসিআর লেখা। ছাপা বই দেখে নাও।`);
  return <p className={`rounded-[12px] px-3 py-2 text-xs ${q.kind === "all_reviewed" ? "bg-mint-soft" : "bg-amber-soft"}`} data-testid="source-quality" data-quality={q.kind}>{text}</p>;
}
