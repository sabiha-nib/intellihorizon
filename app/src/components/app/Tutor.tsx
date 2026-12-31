import { bnDigits } from "../universe/learning";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { L } from "../../content/types";
import { explainBack, saveExcerpt, setFeedback, tutorScope } from "../../lib/api/tutor.functions";
import type { TutorMessage, TutorPayload } from "../../lib/tutor/types";
import { useLearner } from "../../lib/store";
import { AskInputs } from "./AskInputs";
import { call } from "../auth/messages";
import { SourceCard } from "./kit";
import { AiExplanation } from "./AiExplanation";
import { SpeakButton } from "./Speak";
import { ModulePic } from "../universe/ModulePics";
import { SUBJECTS, gradesText, subjectById, subjectsForGrade, type SubjectId } from "../../lib/curriculum/registry";
import { PERSONAS, PERSONA_IDS, STYLES, STYLE_IDS, type PersonaId, type StyleId } from "../../lib/tutor/teach";

const LANG_KEY = "edu_tutor_lang_v1";
export type TutorLang = "auto" | "bn" | "en" | "mixed";
/** The explanation language the student chose for the tutor (separate from the interface language). */
export function useTutorLang(): [TutorLang, (l: TutorLang) => void] {
  const [v, setV] = useState<TutorLang>("auto");
  useEffect(() => { try { const x = window.localStorage.getItem(LANG_KEY); if (x === "bn" || x === "en" || x === "mixed" || x === "auto") setV(x); } catch { /* storage unavailable */ } }, []);
  return [v, (l) => { setV(l); try { window.localStorage.setItem(LANG_KEY, l); } catch { /* applies for this visit */ } }];
}
export function LangPicker({ value, onChange }: { value: TutorLang; onChange: (l: TutorLang) => void }) {
  const { tx } = useLearner();
  const opts: [TutorLang, string][] = [["auto", tx("Same as my question", "প্রশ্নের ভাষায়")], ["bn", "বাংলা"], ["en", "English"], ["mixed", tx("Bangla + English terms", "বাংলা + ইংরেজি শব্দ")]];
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink-mid">{tx("Explanation language", "ব্যাখ্যার ভাষা")}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup">
        {opts.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`inline-flex h-9 items-center rounded-full border px-3 text-sm font-semibold ${value === id ? "border-brand bg-brand text-sheet" : "border-ink-low/30 bg-sheet hover:border-ink"}`}>{label}</button>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-mid">{tx("Textbook text is always shown in the book's own language; only explanations change language.", "পাঠ্যবইয়ের লেখা সবসময় বইয়ের নিজের ভাষায় থাকে; শুধু ব্যাখ্যার ভাষা বদলায়।")}</p>
    </fieldset>
  );
}

const PERSONA_KEY = "edu_tutor_persona_v1";
/** The student's chosen teaching approach, remembered on this device. */
export function usePersona(): [PersonaId, (p: PersonaId) => void] {
  const [persona, setPersona] = useState<PersonaId>("mentor");
  useEffect(() => {
    try { const v = window.localStorage.getItem(PERSONA_KEY); if (v && (PERSONA_IDS as readonly string[]).includes(v)) setPersona(v as PersonaId); } catch { /* storage unavailable */ }
  }, []);
  return [persona, (p) => { setPersona(p); try { window.localStorage.setItem(PERSONA_KEY, p); } catch { /* applies for this visit */ } }];
}

export function PersonaPicker({ value, onChange }: { value: PersonaId; onChange: (p: PersonaId) => void }) {
  const { t, tx } = useLearner();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink-mid"><span lang="en">PersonaShift</span> · {tx("teaching approach", "শেখানোর ধরন")}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup">
        {PERSONA_IDS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`inline-flex h-9 items-center rounded-full border px-3 text-sm font-semibold transition-colors ${value === id ? "border-brand bg-brand text-sheet" : "border-ink-low/30 bg-sheet hover:border-ink"}`}>{t(PERSONAS[id].name)}</button>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-mid">{t(PERSONAS[value].how)} {tx("Every approach uses the same textbook passages; each one says whether a person has checked its text.", "সব ধরনেই একই পাঠ্যবইয়ের অংশ ব্যবহার হয়; প্রতিটিতে লেখা থাকে কেউ তা যাচাই করেছেন কি না।")}</p>
    </fieldset>
  );
}

export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const usable = terms.filter((x) => [...x].length >= 2).sort((a, b) => b.length - a.length);
  if (!usable.length) return <>{text}</>;
  // Extend each match to the end of its word so stemmed terms ("photosynthesi") highlight whole words.
  const re = new RegExp(`((?:${usable.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})[\\p{L}\\p{M}\\p{N}]*)`, "giu");
  const parts = text.split(re);
  return <>{parts.map((p, i) => (i % 2 === 1 ? <mark key={i} className="rounded-[3px] bg-thread/40 text-ink">{p}</mark> : <span key={i}>{p}</span>))}</>;
}

const LEAD: Record<string, L> = {
  grounded: { en: "Here's what your textbook says.", bn: "তোমার পাঠ্যবই যা বলে।" },
  partial: { en: "I couldn't find a passage that answers this directly. These are the closest parts of your textbook, so read them carefully.", bn: "সরাসরি উত্তর দেয় এমন অংশ পাইনি। এগুলো তোমার বইয়ের সবচেয়ে কাছাকাছি অংশ, মনোযোগ দিয়ে পড়ো।" },
  not_found: { en: "I couldn't find this in the NCTB textbooks available to me for your class, so I won't guess.", bn: "তোমার শ্রেণির যে এনসিটিবি বইগুলো আমার কাছে আছে, সেখানে এটি পাইনি। তাই আমি অনুমান করব না।" },
  no_books: { en: "The textbooks for this search aren't ready for the tutor yet, so I have nothing to check this against.", bn: "এই খোঁজার পাঠ্যবইগুলো এখনো টিউটরের জন্য প্রস্তুত নয়, তাই মেলানোর মতো কিছু নেই।" },
  unsupported_subject: { en: "That subject isn't one IntelliHorizon covers.", bn: "এই বিষয়টি ইন্টেলিহরাইজনে নেই।" },
  subject_conflict: { en: "Your question is about a different book or subject from the one you chose.", bn: "তোমার প্রশ্নটি তোমার বাছাই করা বিষয় বা বইয়ের বাইরের।" },
  working_check: { en: "I checked your working line by line with exact arithmetic.", bn: "তোমার কাজ লাইন ধরে ধরে নির্ভুল হিসাবে মিলিয়েছি।" },
  ambiguous: { en: "This idea appears in more than one subject. Which one are you studying?", bn: "এই ধারণাটি একাধিক বিষয়ে আছে। তুমি কোনটি পড়ছ?" },
  needs_context: { en: "Tell me a little more. Use a word or two from your textbook, like the name of the idea you're stuck on.", bn: "আরেকটু বলো। পাঠ্যবইয়ের একটি-দুটি শব্দ লেখো, যেমন যে ধারণায় আটকে আছ তার নাম।" },
};

const INTENT_HINT: Record<string, L> = {
  define: { en: "Read the definition, then try explaining it in your own words below.", bn: "সংজ্ঞাটি পড়ো, তারপর নিচে নিজের ভাষায় ব্যাখ্যা করে দেখো।" },
  why: { en: "Look for the reason the textbook gives. Can you say it as a 'because' sentence?", bn: "বই কী কারণ দিয়েছে খোঁজো। 'কারণ' দিয়ে একটি বাক্যে বলতে পারো?" },
  how: { en: "Notice the steps in order. Try listing them yourself before reading again.", bn: "ধাপগুলো ক্রমানুসারে লক্ষ করো। আবার পড়ার আগে নিজে তালিকা করে দেখো।" },
  compare: { en: "Pick out one thing that is the same and one that is different.", bn: "একটি মিল আর একটি অমিল খুঁজে বের করো।" },
  example: { en: "Can you think of one more example from your own life?", bn: "নিজের জীবন থেকে আরেকটি উদাহরণ ভাবতে পারো?" },
  general: { en: "Read it once, then explain it back to check you've understood.", bn: "একবার পড়ো, তারপর বুঝেছ কিনা দেখতে নিজের ভাষায় বলো।" },
};

function Chip({ children, onClick, to, params, search }: { children: ReactNode; onClick?: () => void; to?: string; params?: Record<string, string>; search?: Record<string, unknown> }) {
  const cls = "ih-tchip";
  if (to) return <Link to={to as "/"} params={params as never} search={search as never} className={cls}>{children}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{children}</button>;
}

/** One line saying exactly which subject and book were searched, and why. */
/** What the tutor did before answering: read the student's book (by meaning) and, when useful, researched the web. */
function ResearchLine({ p }: { p: TutorPayload }) {
  const { t, tx } = useLearner();
  const sid = p.subject?.subjectId ?? p.scope.subjectKey ?? p.excerpts[0]?.source.subjectKey ?? null;
  const subj = sid ? subjectById(sid) : null;
  const chapter = p.excerpts[0]?.source.chapter?.title ?? null;
  const web = p.ai?.web?.length ?? 0;
  const read = p.excerpts.length > 0 && !p.ai?.general;
  return (
    <p className="ih-research-line" data-testid="research-line">
      <span className="ih-research-dot" aria-hidden="true" />
      {read
        ? tx(`Read your ${subj ? t(subj.label) : "textbook"}${chapter ? ` (${chapter})` : ""}`, `তোমার ${subj ? t(subj.label) : "পাঠ্যবই"}${chapter ? ` (${chapter})` : ""} পড়ে`)
        : tx("Thought it through", "ভেবে দেখে")}
      {web > 0 ? tx(` and researched ${web} web source${web > 1 ? "s" : ""}`, ` এবং ওয়েবে ${web}টি উৎস খুঁজে`) : ""}
      {tx("", " বুঝিয়ে দিচ্ছি")}
    </p>
  );
}

function ScopeLine({ p }: { p: TutorPayload }) {
  const { t, tx } = useLearner();
  const sid = p.subject?.subjectId ?? p.scope.subjectKey ?? null;
  const subj = sid ? subjectById(sid) : null;
  const why = p.subject?.from === "question" ? tx(" (named in your question)", " (তোমার প্রশ্নে উল্লেখ আছে)") : p.subject?.from === "book" ? tx(" (book named in your question)", " (প্রশ্নে বইয়ের নাম আছে)") : "";
  return (
    <p className="text-xs font-semibold uppercase tracking-wide text-ink-low">
      {tx("Searched: ", "খোঁজা হয়েছে: ")}
      <span className="normal-case text-ink-mid">{subj ? t(subj.label) : tx("all your subjects", "তোমার সব বিষয়ে")}{p.subject?.book ? ` · ${p.subject.book.title}` : ""}{why}</span>
    </p>
  );
}

function SubjectList() {
  const { t, account } = useLearner();
  return <ul className="flex flex-wrap gap-1.5">{subjectsForGrade(account?.grade ?? null).map((s) => <li key={s.id}><Link to="/subjects/$subjectId" params={{ subjectId: s.id }} className="inline-flex rounded-full border border-ink-low/25 bg-sheet px-2.5 py-1 text-xs font-semibold hover:border-ink">{t(s.label)}</Link></li>)}</ul>;
}

function TutorBubble({ m, onAppend, readOnly, onAskDifferently, onAskInSubject }: { m: TutorMessage; onAppend: (ms: TutorMessage[]) => void; readOnly?: boolean; onAskDifferently?: (style: StyleId) => void; onAskInSubject?: (subjectId: string) => void }) {
  const { t, tx, lang: uiLang } = useLearner();
  const [open, setOpen] = useState(false);
  const p = m.payload as TutorPayload;
  const [fb, setFb] = useState<number | null>(m.feedback);
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const [explaining, setExplaining] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (p.status === "calculation" && p.calc) {
    return (
      <div className="space-y-2">
        {"error" in p.calc ? (
          <p>{tx("I couldn't read that as a calculation. Check the brackets and symbols.", "এটিকে হিসাব হিসেবে পড়তে পারিনি। বন্ধনী আর চিহ্নগুলো দেখে নাও।")}</p>
        ) : (
          <>
            <p className="font-display text-2xl font-bold tabular-nums">{p.calc.expression} = {p.calc.decimal}{p.calc.fraction ? ` (${p.calc.fraction})` : ""}</p>
            <p className="text-sm text-ink-mid">{tx("Calculated exactly by IntelliHorizon's calculator, not taken from your textbook. Check your own working against it.", "ইন্টেলিহরাইজনের ক্যালকুলেটরে নির্ভুলভাবে হিসাব করা, পাঠ্যবই থেকে নয়। নিজের হিসাবের সাথে মিলিয়ে দেখো।")}</p>
          </>
        )}
      </div>
    );
  }
  if (p.status === "explain_check" && p.check) {
    const all = p.check.covered.length + p.check.missing.length;
    return (
      <div className="space-y-2">
        <p className="font-semibold">{p.check.missing.length === 0 ? tx("You used all the key words from the passage. Nicely done.", "অংশটির সব মূল শব্দ তুমি ব্যবহার করেছ। চমৎকার।") : tx(`You used ${p.check.covered.length} of ${all} key words from the passage.`, `অংশটির ${all}টি মূল শব্দের মধ্যে ${p.check.covered.length}টি ব্যবহার করেছ।`)}</p>
        {p.check.missing.length > 0 && <p className="text-ink-mid">{tx("Look again for: ", "আবার খোঁজো: ")}<span className="font-semibold text-ink">{p.check.missing.join(", ")}</span></p>}
        <p className="text-sm text-ink-low">{tx("This checks for the textbook's key words, not whether your meaning is right. Ask your teacher if you're unsure.", "এটি শুধু পাঠ্যবইয়ের মূল শব্দ খোঁজে, অর্থ ঠিক কিনা নয়। নিশ্চিত না হলে শিক্ষককে জিজ্ঞেস করো।")}</p>
      </div>
    );
  }

  if (p.status === "unsupported_subject") {
    return (
      <div className="space-y-3">
        <p className="text-[16px] leading-relaxed">{p.unsupported ? tx(`${p.unsupported.en} isn't one of the subjects IntelliHorizon covers, so I can't answer from a textbook.`, `${p.unsupported.bn} ইন্টেলিহরাইজনের বিষয়ের মধ্যে নেই, তাই পাঠ্যবই থেকে উত্তর দিতে পারছি না।`) : t(LEAD.unsupported_subject)}</p>
        <p className="text-sm text-ink-mid">{tx("For your class, IntelliHorizon covers exactly these subjects:", "তোমার শ্রেণির জন্য ইন্টেলিহরাইজন ঠিক এই বিষয়গুলো কভার করে:")}</p>
        <SubjectList />
        <p className="text-sm text-ink-mid">{tx("For other subjects, please ask your teacher.", "অন্য বিষয়ের জন্য শিক্ষককে জিজ্ঞেস করো।")}</p>
      </div>
    );
  }
  if (p.status === "subject_conflict" && p.conflict) {
    const sel = subjectById(p.conflict.selected);
    const named = subjectById(p.conflict.named);
    return (
      <div className="space-y-3">
        <p className="text-[16px] leading-relaxed">{tx(`You're searching ${sel ? sel.label.en : "one subject"}, but your question names a book from ${named ? named.label.en : "another subject"}. I didn't search outside what you chose.`, `তুমি ${sel ? sel.label.bn : "একটি বিষয়ে"} খুঁজছ, কিন্তু প্রশ্নে ${named ? named.label.bn : "অন্য বিষয়ের"} একটি বইয়ের নাম আছে। তোমার বাছাইয়ের বাইরে খুঁজিনি।`)}</p>
        {!readOnly && named && <div className="flex flex-wrap gap-2"><Chip to="/tutor" search={{ subject: named.id, book: p.conflict.bookId ?? undefined }}>{tx(`Ask in ${named.label.en}`, `${named.label.bn}-এ জিজ্ঞেস করো`)}</Chip></div>}
      </div>
    );
  }

  const generalAi = !!p.ai && p.ai.status === "ok" && !!p.ai.general;
  const lead = generalAi
    ? p.status === "no_books"
      ? { en: "There are no textbooks here for this yet, so here is a general explanation. It isn't from any textbook.", bn: "এর জন্য এখানে এখনো পাঠ্যবই নেই, তাই সাধারণ জ্ঞান থেকে বুঝিয়ে দিচ্ছি। এটি কোনো পাঠ্যবই থেকে নয়।" }
      : p.status === "not_found"
      ? { en: "Your textbooks here don't have a passage on this, so here is a general explanation. It isn't from your book.", bn: "এখানকার পাঠ্যবইয়ে এ নিয়ে কোনো অংশ নেই, তাই সাধারণ জ্ঞান থেকে বুঝিয়ে দিচ্ছি। এটি তোমার বই থেকে নয়।" }
      : { en: "Your textbook mentions this but doesn't explain it fully, so here is a general explanation as well. It isn't from your book.", bn: "তোমার পাঠ্যবইয়ে বিষয়টির উল্লেখ আছে, কিন্তু পুরো ব্যাখ্যা নেই, তাই সাধারণ জ্ঞান থেকেও বুঝিয়ে দিচ্ছি। এটি তোমার বই থেকে নয়।" }
    : LEAD[p.status] ?? LEAD.needs_context;
  const teach = p.teach;
  const found = p.status === "grounded" || p.status === "partial";
  // When the tutor has written its answer, it speaks as a teacher: the book was read, not pasted.
  const answered = p.ai?.status === "ok" && p.ai.blocks.length > 0;
  const say = (l: L) => (teach?.lang ? l[teach.lang] : t(l));
  const folded = !!teach?.guide && found && !open;
  const bookLang = p.excerpts[0]?.source.language;
  const mentioned = p.conflict && p.status !== "subject_conflict" ? subjectById(p.conflict.named) : null;
  const noBooksWhy = p.status === "no_books"
    ? !p.offering
      ? tx(`IntelliHorizon is built for Classes 6–10, but only Classes ${gradesText("en")} have textbooks so far. Your profile is set to a different class, so I won't answer from another class's books; you can still browse the Class ${gradesText("en")} books.`, `ইন্টেলিহরাইজন ৬ষ্ঠ–১০ম শ্রেণির জন্য তৈরি, তবে এখন পর্যন্ত শুধু ${gradesText("bn")} শ্রেণির পাঠ্যবই আছে। তোমার প্রোফাইলে অন্য শ্রেণি দেওয়া আছে, তাই অন্য শ্রেণির বই থেকে উত্তর দেব না; তবু ${gradesText("bn")} শ্রেণির বই দেখতে পারো।`)
      : p.offering.status === "books_not_supplied"
        ? tx("The textbooks for this class haven't been added yet. Nothing has been made up to fill the gap.", "এই শ্রেণির পাঠ্যবই এখনো যোগ হয়নি। ফাঁক পূরণে কিছু বানানো হয়নি।")
        : tx("These books are registered but their text hasn't been imported and checked yet.", "বইগুলো নিবন্ধিত, কিন্তু লেখা এখনো আমদানি ও যাচাই হয়নি।")
    : null;
  return (
    <div className="space-y-4">
      {p.status !== "needs_context" && (answered ? <ResearchLine p={p} /> : <ScopeLine p={p} />)}
      {teach && found && PERSONAS[teach.persona as PersonaId] && (
        <p className="text-xs font-semibold text-ink-mid">{say(PERSONAS[teach.persona as PersonaId].name)}{teach.style && STYLES[teach.style as StyleId] ? `: ${say(STYLES[teach.style as StyleId])}` : ""}</p>
      )}
      {!answered && <p className="text-[16px] leading-relaxed">{say(lead)}</p>}
      {!answered && teach?.lang && found && bookLang && bookLang !== teach.lang && (
        <p className="text-sm text-ink-mid">{teach.lang === "en" ? "The passage below stays in the book's own language. IntelliHorizon doesn't translate textbook text, because a translation is not the official book." : "নিচের অংশটি বইয়ের নিজের ভাষাতেই আছে। ইন্টেলিহরাইজন পাঠ্যবইয়ের লেখা অনুবাদ করে না, কারণ অনুবাদ মূল বই নয়।"}</p>
      )}
      {teach?.guide && found && (
        <div className="rounded-[14px] bg-thread/10 p-3.5">
          <p className="text-sm font-semibold">{say({ en: "Think first", bn: "আগে ভাবো" })}</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[15px]">{teach.guide.map((q, i) => <li key={i}>{say(q)}</li>)}</ol>
          {!open && <button type="button" onClick={() => setOpen(true)} className="mt-3 h-10 rounded-full bg-brand px-4 text-sm font-semibold text-sheet">{say(answered ? { en: "I've thought about it. Show the answer", bn: "ভেবেছি। উত্তরটি দেখাও" } : { en: "I've thought about it. Show the passage", bn: "ভেবেছি। অংশটি দেখাও" })}</button>}
        </div>
      )}
      {teach?.steps && !answered && (
        <div className="rounded-[14px] border border-ink-low/15 bg-sheet p-3.5">
          <p className="text-sm font-semibold">{say({ en: "Step by step", bn: "ধাপে ধাপে" })}</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed">{teach.steps.steps.map((x, i) => <li key={i}>{say(x)}</li>)}</ol>
          <p className="mt-2 text-xs text-ink-low">{say({ en: `IntelliHorizon's explanation, checked against pages ${teach.steps.pages} of your book. It is not the textbook's wording.`, bn: `ইন্টেলিহরাইজনের ব্যাখ্যা, তোমার বইয়ের ${teach.steps.pages} পৃষ্ঠার সঙ্গে মেলানো। এটি পাঠ্যবইয়ের ভাষা নয়।` })}</p>
        </div>
      )}
      {teach && teach.steps === null && found && !answered && (
        <p className="text-sm text-ink-mid">{say({ en: "A checked step-by-step walkthrough hasn't been written for this chapter yet, so I'm showing the passage only.", bn: "এই অধ্যায়ের জন্য যাচাই করা ধাপে ধাপে ব্যাখ্যা এখনো লেখা হয়নি, তাই শুধু অংশটি দেখাচ্ছি।" })}</p>
      )}
      {noBooksWhy && <p className="text-sm text-ink-mid">{noBooksWhy}</p>}
      {p.status === "ambiguous" && p.choices && !readOnly && (
        <div className="flex flex-wrap gap-2">
          {p.choices.map((c) => <Chip key={c.subjectId} onClick={onAskInSubject ? () => onAskInSubject(c.subjectId) : undefined} to={onAskInSubject ? undefined : "/tutor"} search={onAskInSubject ? undefined : { subject: c.subjectId }}>{t(subjectById(c.subjectId)?.label ?? { en: c.name, bn: c.name })}</Chip>)}
        </div>
      )}
      {p.rewrite && !answered && (
        <p className="rounded-[12px] bg-lilac px-3 py-2 text-sm" data-testid="rewrite">{p.rewrite.from === "banglish" || p.rewrite.from === "understood" ? tx(`Searched your books for: ${p.rewrite.searched.join(", ")}.`, `বইয়ে খুঁজেছি: ${p.rewrite.searched.join(", ")}।`) : p.rewrite.from === "en" ? tx(`You asked in English and your book is in Bangla, so I searched it for: ${p.rewrite.searched.join(", ")} (from "${p.rewrite.matched.join(", ")}").`, `তুমি ইংরেজিতে জিজ্ঞেস করেছ আর তোমার বই বাংলায়, তাই বইয়ে খুঁজেছি: ${p.rewrite.searched.join(", ")}।`) : tx(`I searched the English book for: ${p.rewrite.searched.join(", ")}.`, `ইংরেজি বইয়ে খুঁজেছি: ${p.rewrite.searched.join(", ")}।`)}</p>
      )}
      {p.followUp && <p className="text-xs text-ink-mid">{tx("Continuing from your previous question.", "তোমার আগের প্রশ্নের ধারাবাহিকতায়।")}</p>}
      {p.working && <WorkingView w={p.working} />}
      {p.doubt && !readOnly && (
        <div className="rounded-[14px] border border-brand/25 bg-sheet p-3.5 text-[15px]" role="note">
          <p>{tx("You've asked for this to be explained again a few times. Would a different way help?", "তুমি কয়েকবার আবার বুঝিয়ে বলতে বলেছ। অন্যভাবে দেখলে কি সুবিধা হবে?")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {onAskDifferently && <Chip onClick={() => onAskDifferently("steps")}>{tx("Step by step", "ধাপে ধাপে")}</Chip>}
            {onAskDifferently && <Chip onClick={() => onAskDifferently("analogy")}>{tx("With an analogy", "তুলনা দিয়ে")}</Chip>}
            {onAskDifferently && <Chip onClick={() => onAskDifferently("testme")}>{tx("Check what I know", "আমি কী জানি যাচাই করো")}</Chip>}
            <Chip to="/quiz">{tx("Practise a chapter", "একটি অধ্যায় অনুশীলন করো")}</Chip>
          </div>
        </div>
      )}
      {p.ai && (found || generalAi) && !folded && <AiExplanation ai={p.ai} excerpts={p.excerpts} lang={p.language?.explanation ?? null} />}
      {/* An AI answer is written in the tutor's own words; the passages it rests on stay one tap away, with book and page. */}
      {answered && !folded && !p.ai?.general && p.excerpts.length > 0 && (
        <details className="ih-answer-sources rounded-[16px] border border-line bg-sheet px-4 py-3" data-testid="answer-sources">
          <summary className="cursor-pointer text-sm font-semibold text-ink-mid">{tx(`Where this is in your book (${p.excerpts.length})`, `বইয়ের কোথায় আছে (${bnDigits(p.excerpts.length)})`)}</summary>
          <ol className="mt-3 space-y-3">
            {p.excerpts.map((e, i) => (
              <li key={e.source.passageId}>
                <p className="text-xs font-semibold text-ink-mid">{tx(`Source ${i + 1}`, `উৎস ${bnDigits(i + 1)}`)}</p>
                <SourceCard source={e.source} />
                {!readOnly && (
                  <button type="button" disabled={saved[i]} onClick={async () => { const r = await call(saveExcerpt({ data: { messageId: m.id, index: i } })); if (r.ok) setSaved((s) => ({ ...s, [i]: true })); }} className="mt-1 text-sm font-semibold text-brand underline decoration-dashed underline-offset-4 disabled:no-underline disabled:opacity-70">
                    {saved[i] ? tx("Saved", "সংরক্ষিত") : tx("Save to my notes", "নোটে রাখো")}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
      {p.broadened && <p className="text-xs text-ink-mid">{tx("The chapter you chose doesn't cover this, so I looked in the rest of the subject.", "তোমার বাছাই করা অধ্যায়ে এটি নেই, তাই বিষয়ের অন্য অধ্যায়েও খুঁজেছি।")}</p>}
      {found && !folded && !answered && (
        <TrustLine p={p} />
      )}
      {found && !folded && !p.ai?.blocks.length && p.excerpts.length > 0 && !readOnly && (
        <SpeakButton lang={p.excerpts[0].source.language} parts={p.excerpts.map((e) => `${tx("From your textbook", "তোমার পাঠ্যবই থেকে")}: ${e.text}`)} />
      )}
      {mentioned && !readOnly && (
        <p className="rounded-[12px] bg-thread/15 px-3 py-2 text-sm">
          {tx(`Your question mentions ${mentioned.label.en}, but I only searched the subject you chose. `, `তোমার প্রশ্নে ${mentioned.label.bn}-এর কথা আছে, কিন্তু আমি শুধু তোমার বাছাই করা বিষয়ে খুঁজেছি। `)}
          <Link to="/tutor" search={{ subject: mentioned.id }} className="font-semibold underline decoration-dashed underline-offset-4">{tx(`Ask in ${mentioned.label.en}`, `${mentioned.label.bn}-এ জিজ্ঞেস করো`)}</Link>
        </p>
      )}
      {!folded && !answered && p.excerpts.map((e, i) => (
        <figure key={e.source.passageId} className="rounded-[18px] border border-ink-low/15 bg-sheet p-4">
          <blockquote lang={e.source.language} className="border-l-[3px] border-thread pl-3.5 text-[16px] leading-[1.75] text-ink">
            <Highlight text={e.text} terms={p.terms} />
          </blockquote>
          {p.ai?.status === "ok" && <p className="mt-2 text-xs font-semibold text-ink-mid">{tx(`Source ${i + 1}`, `উৎস ${i + 1}`)}</p>}
          <SourceCard source={e.source} />
          {!readOnly && <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={saved[i]} onClick={async () => { const r = await call(saveExcerpt({ data: { messageId: m.id, index: i } })); if (r.ok) setSaved((s) => ({ ...s, [i]: true })); }} className="text-sm font-semibold text-ink-mid underline decoration-dashed underline-offset-4 hover:text-ink disabled:no-underline disabled:text-right">
              {saved[i] ? tx("Saved", "সংরক্ষিত") : tx("Save to my notes", "নোটে রাখো")}
            </button>
          </div>}
        </figure>
      ))}
      {found && !folded && !answered ? <p className="text-sm text-ink-mid">{say(INTENT_HINT[p.intent] ?? INTENT_HINT.general)}</p> : null}
      {teach?.exam && found && (
        <div className="rounded-[14px] border border-ink-low/15 bg-sheet p-3.5">
          <p className="text-sm font-semibold">{say({ en: "For your exam preparation", bn: "পরীক্ষার প্রস্তুতির জন্য" })}</p>
          {teach.exam.objectives.length > 0 ? (
            <>
              <p className="mt-1 text-sm text-ink-mid">{say({ en: "This chapter's learning outcomes, as printed in your book:", bn: "তোমার বইয়ে ছাপা এই অধ্যায়ের শিখনফল:" })}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15px]" lang={bookLang}>{teach.exam.objectives.map((o, i) => <li key={i}>{o.text}</li>)}</ul>
            </>
          ) : null}
          <p className="mt-2 text-sm text-ink-mid">{teach.exam.exercises > 0 ? say({ en: `${teach.exam.exercises} questions from the textbook's own exercises are ready to practise. These are textbook exercises, not past exam papers.`, bn: `পাঠ্যবইয়ের অনুশীলনী থেকে ${teach.exam.exercises}টি প্রশ্ন অনুশীলনের জন্য প্রস্তুত। এগুলো বইয়ের অনুশীলনী, বিগত পরীক্ষার প্রশ্ন নয়।` }) : say({ en: "Ask me for practice questions on this chapter and I'll set some for you.", bn: "এই অধ্যায়ের অনুশীলনী প্রশ্ন চাইলে আমাকে বলো, আমি দিয়ে দেব।" })}</p>
        </div>
      )}
      {teach && "challenge" in teach && found && (
        <p className="rounded-[14px] bg-thread/10 p-3.5 text-[15px]">
          {teach.challenge
            ? say({ en: `Challenge: ${teach.challenge.count} harder checked question${teach.challenge.count > 1 ? "s" : ""} in this chapter that you haven't solved yet.`, bn: `চ্যালেঞ্জ: এই অধ্যায়ে ${teach.challenge.count}টি কঠিন যাচাই করা প্রশ্ন আছে যা তুমি এখনো সমাধান করোনি।` })
            : say({ en: "There are no harder checked questions left for you in this chapter right now. I won't invent one.", bn: "এই অধ্যায়ে তোমার জন্য আর কঠিন যাচাই করা প্রশ্ন নেই। আমি বানিয়ে দেব না।" })}
          {teach.challenge && !readOnly && <> <Link to="/practice/$chapterId" params={{ chapterId: teach.challenge.chapterId }} className="font-semibold underline decoration-dashed underline-offset-4">{say({ en: "Take the challenge", bn: "চ্যালেঞ্জ নাও" })}</Link></>}
        </p>
      )}
      {(p.status === "not_found" || p.status === "partial") && !generalAi && !(p.ai?.status === "ok") && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-mid">
          <li>{tx("Choose the chapter you're studying so I search the right pages.", "যে অধ্যায় পড়ছ সেটি বেছে নাও, যাতে ঠিক পৃষ্ঠাগুলোতে খুঁজি।")}</li>
          <li>{tx("Ask a narrower question, for example about one word or one step.", "আরও নির্দিষ্ট প্রশ্ন করো, যেমন একটি শব্দ বা একটি ধাপ নিয়ে।")}</li>
          <li>{tx("Ask your teacher: the textbook text available here doesn't cover this yet.", "শিক্ষককে জিজ্ঞেস করো: এখানে থাকা পাঠ্যবইয়ের লেখা এখনো এটি ধরে না।")}</li>
        </ul>
      )}
      {!readOnly && <div className="flex flex-wrap gap-2">
        {p.keyTerms.length > 0 && !explaining && <Chip onClick={() => setExplaining(true)}>{tx("Explain it back", "নিজের ভাষায় বলো")}</Chip>}
        {p.practice && <Chip to="/practice/$chapterId" params={{ chapterId: p.practice.chapterId }}>{tx(`Practise this chapter (${p.practice.count})`, `এই অধ্যায় অনুশীলন (${p.practice.count})`)}</Chip>}
        {p.excerpts[0]?.source.chapter && <Chip to="/chapters/$chapterId" params={{ chapterId: p.excerpts[0].source.chapter.id }}>{tx("Open the chapter", "অধ্যায়টি খোলো")}</Chip>}
        {p.status === "no_books" && <Chip to="/learn">{tx("See what's available", "কী আছে দেখো")}</Chip>}
      </div>}
      {explaining && (
        <form
          className="edu-rise space-y-3 rounded-[18px] bg-paper p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.trim() || busy) return;
            setBusy(true);
            setErr(null);
            const r = await call(explainBack({ data: { messageId: m.id, text: draft } }));
            setBusy(false);
            if (!r.ok) return setErr(r.code);
            setExplaining(false);
            setDraft("");
            onAppend(r.messages);
          }}
        >
          <label htmlFor={`eb-${m.id}`} className="block text-sm font-semibold">{tx("In your own words, without looking:", "না দেখে, নিজের ভাষায়:")}</label>
          <textarea id={`eb-${m.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={1500} className="w-full rounded-[14px] border border-ink-low/35 bg-sheet p-3 text-[16px] outline-none focus:border-ink" />
          {err && <p className="text-sm text-again" role="alert">{tx("That didn't send. Please try again.", "পাঠানো যায়নি। আবার চেষ্টা করো।")}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !draft.trim()} className="h-10 rounded-full bg-brand px-4 text-sm font-semibold text-sheet disabled:opacity-50">{busy ? tx("Checking…", "দেখছি…") : tx("Check my explanation", "আমার ব্যাখ্যা দেখো")}</button>
            <button type="button" onClick={() => setExplaining(false)} className="h-10 rounded-full px-3 text-sm font-semibold text-ink-mid">{tx("Cancel", "বাতিল")}</button>
          </div>
        </form>
      )}
      {!readOnly && onAskDifferently && found && (
        <div className="border-t border-ink-low/15 pt-3">
          <p className="mb-2 text-sm font-semibold text-ink-mid">{tx("Ask differently", "অন্যভাবে জিজ্ঞেস করো")}</p>
          {(() => {
            const ids = STYLE_IDS.filter((id) => id !== teach?.style && !(id === "bangla" && (teach?.lang ?? uiLang) === "bn") && !(id === "english" && (teach?.lang ?? uiLang) === "en"));
            const first: readonly string[] = ["beginner", "example", "steps", "bangla", "english", "questions"];
            const btn = (id: (typeof ids)[number]) => (
              <button key={id} type="button" onClick={() => onAskDifferently(id)} className="ih-tchip ih-tchip--sm">{t(STYLES[id])}</button>
            );
            const aidIds: readonly string[] = ["flashcards", "table", "mnemonic", "chart", "flow"];
            const rest = ids.filter((id) => !first.includes(id) && !aidIds.includes(id));
            return (
              <>
                <div className="flex flex-wrap gap-1.5">{ids.filter((id) => first.includes(id)).map(btn)}</div>
                <p className="mb-2 mt-3 text-sm font-semibold text-ink-mid">{tx("Study aids", "পড়ার সহায়ক")}</p>
                <div className="flex flex-wrap gap-1.5" data-testid="aid-buttons">{ids.filter((id) => aidIds.includes(id)).map(btn)}</div>
                {rest.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm font-semibold text-ink-mid hover:text-ink">{tx("More ways to explain", "আরও উপায়ে ব্যাখ্যা")}</summary>
                    <div className="mt-2 flex flex-wrap gap-1.5">{rest.map(btn)}</div>
                  </details>
                )}
              </>
            );
          })()}
        </div>
      )}
      {!readOnly && (p.status === "grounded" || p.status === "partial") && (
        <div className="flex flex-wrap items-center gap-3 border-t border-ink-low/15 pt-3 text-sm text-ink-mid">
          <span>{tx("Was this useful?", "এটি কি কাজে লেগেছে?")}</span>
          {([1, -1] as const).map((v) => (
            <button key={v} type="button" aria-pressed={fb === v} onClick={async () => { const nv = fb === v ? 0 : v; setFb(nv || null); await call(setFeedback({ data: { messageId: m.id, value: nv } })); }} className={`rounded-full border px-3 py-1 font-semibold ${fb === v ? "border-brand bg-brand text-sheet" : "border-ink-low/30 hover:border-ink"}`}>
              {v === 1 ? tx("Yes", "হ্যাঁ") : tx("No", "না")}
            </button>
          ))}
          <button
            type="button"
            onClick={async () => {
              const text = p.excerpts.map((e) => `${e.text}\n(${e.source.title}, ${e.source.printedPage ?? "PDF p. " + e.source.pdfPage})`).join("\n\n");
              try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ }
            }}
            className="ml-auto font-semibold underline decoration-dashed underline-offset-4 hover:text-ink"
          >
            {copied ? tx("Copied", "কপি হয়েছে") : tx("Copy", "কপি")}
          </button>
        </div>
      )}
    </div>
  );
}

export function MessageList({ messages, onAppend, pending, readOnly, onAskDifferently, onAskInSubject }: { messages: TutorMessage[]; onAppend: (ms: TutorMessage[]) => void; pending: string | null; readOnly?: boolean; onAskDifferently?: (question: string, style: StyleId) => void; onAskInSubject?: (question: string, subjectId: string) => void }) {
  const questionFor = (i: number) => { for (let k = i - 1; k >= 0; k--) if (messages[k].role === "student") return messages[k].text; return null; };
  const { tx } = useLearner();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!readOnly) end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, pending, readOnly]);
  return (
    <ol className="space-y-8" aria-live="polite" data-testid="messages">
      {messages.map((m, i) =>
        m.role === "student" ? (
          <li key={m.id} className="ih-turn-student flex justify-end" data-role="student">
            <p className="ih-student-bubble max-w-[85%] whitespace-pre-wrap px-4 py-2.5 text-[16px] leading-relaxed">{m.text}</p>
          </li>
        ) : (
          <li key={m.id} className="ih-turn-tutor edu-rise flex gap-3 md:gap-4" data-role="tutor">
            <TutorMark />
            <div className="ih-answer min-w-0 flex-1 pt-0.5">{m.payload ? <TutorBubble m={m} onAppend={onAppend} readOnly={readOnly} onAskDifferently={onAskDifferently && !pending && questionFor(i) ? (style) => onAskDifferently(questionFor(i)!, style) : undefined} onAskInSubject={onAskInSubject && !pending && questionFor(i) ? (sid) => onAskInSubject(questionFor(i)!, sid) : undefined} /> : null}</div>
          </li>
        ),
      )}
      {pending && (
        <>
          <li className="flex justify-end"><p className="ih-student-bubble max-w-[85%] whitespace-pre-wrap px-4 py-2.5 text-[16px] leading-relaxed opacity-80">{pending}</p></li>
          <li className="ih-turn-tutor flex gap-3 md:gap-4" role="status" data-testid="tutor-thinking">
            <TutorMark thinking />
            <div className="ih-thinking flex-1 space-y-2.5">
              <ThinkingSteps />
              <div className="h-3 w-3/4 animate-pulse rounded bg-lilac motion-reduce:animate-none" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-lilac motion-reduce:animate-none" />
            </div>
          </li>
        </>
      )}
      <div ref={end} />
    </ol>
  );
}

type ScopeData = Awaited<ReturnType<typeof tutorScope>>;
export type TutorContext = { subject: SubjectId | null; book: string | null; chapter: string | null };

/** Subject first (always the subjects of the student's class), then a book within that subject, then a chapter. */
export function ContextPicker({ value, onChange }: { value: TutorContext; onChange: (v: TutorContext) => void }) {
  const { tx, t, account } = useLearner();
  const [scope, setScope] = useState<ScopeData | null>(null);
  useEffect(() => {
    void call(tutorScope()).then((r) => setScope(r as ScopeData));
  }, []);
  const ok = scope && scope.ok ? scope : null;
  const subjectBooks = ok && value.subject ? ok.subjects.find((s) => s.id === value.subject)?.books ?? [] : [];
  const chapters = ok ? ok.chapters.filter((c) => c.textbook_id === value.book) : [];
  const ready = (id: string) => !!ok?.books.some((b) => b.id === id);
  const sel = "h-11 w-full rounded-[12px] border border-ink-low/30 bg-sheet px-3 text-[15px] text-ink outline-none focus:border-ink";
  const pill = (on: boolean) => `inline-flex h-9 items-center rounded-full border px-3 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand text-sheet" : "border-ink-low/30 bg-sheet hover:border-ink"}`;
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink-mid">{tx("Subject", "বিষয়")}</legend>
        <div className="flex flex-wrap gap-1.5" role="radiogroup">
          <button type="button" role="radio" aria-checked={value.subject === null} className={pill(value.subject === null)} onClick={() => onChange({ subject: null, book: null, chapter: null })}>{tx("All subjects", "সব বিষয়")}</button>
          {subjectsForGrade(account?.grade ?? null).map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={value.subject === s.id} className={pill(value.subject === s.id)} onClick={() => onChange({ subject: s.id, book: null, chapter: null })}>
              <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: s.hue }} />{t(s.short)}
            </button>
          ))}
        </div>
      </fieldset>
      {value.subject && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm font-semibold text-ink-mid">
            {tx("Book", "বই")}
            <select className={`${sel} mt-1`} value={value.book ?? ""} onChange={(e) => onChange({ ...value, book: e.target.value || null, chapter: null })}>
              <option value="">{subjectBooks.length > 1 ? tx(`Both ${t(subjectById(value.subject)!.short)} books`, `${t(subjectById(value.subject)!.short)}-এর সব বই`) : tx("This subject's book", "এই বিষয়ের বই")}</option>
              {subjectBooks.map((b) => <option key={b.id} value={b.id} disabled={!ready(b.id)}>{b.title}{ready(b.id) ? "" : tx(" (not ready yet)", " (এখনো প্রস্তুত নয়)")}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-ink-mid">
            {tx("Chapter", "অধ্যায়")}
            <select className={`${sel} mt-1`} value={value.chapter ?? ""} disabled={!value.book || !chapters.length} onChange={(e) => onChange({ ...value, chapter: e.target.value || null })}>
              <option value="">{tx("Any chapter", "যেকোনো অধ্যায়")}</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{(c.label ? c.label + ": " : c.position + ". ") + c.title}</option>)}
            </select>
          </label>
        </div>
      )}
      {ok && !ok.offering && <p className="text-sm text-ink-mid">{tx("IntelliHorizon is built for Classes 6–10, but your class's textbooks haven't been imported yet, so the tutor has no book of yours to quote. It will say so rather than use another class's books.", "ইন্টেলিহরাইজন ৬ষ্ঠ–১০ম শ্রেণির জন্য তৈরি, তবে তোমার শ্রেণির পাঠ্যবই এখনো আমদানি হয়নি, তাই টিউটরের কাছে তোমার বই থেকে উদ্ধৃতি নেই। অন্য শ্রেণির বই ব্যবহার না করে সেটিই জানাবে।")}</p>}
      {ok && ok.offering?.status === "books_not_supplied" && <p className="text-sm text-ink-mid">{tx("The textbooks for this class haven't been added yet, so the tutor has no book to quote for you. It will say so rather than guess.", "এই শ্রেণির বই এখনো যোগ হয়নি, তাই টিউটরের কাছে উদ্ধৃত করার মতো বই নেই। অনুমান না করে সেটিই জানাবে।")}</p>}
      {ok && ok.offering?.status === "books_supplied" && ok.books.length === 0 && <p className="text-sm text-ink-mid">{tx("Your subjects are set up, but no book text has been imported and approved yet. You can ask; I'll say honestly that I can't check it.", "তোমার বিষয়গুলো প্রস্তুত, তবে কোনো বইয়ের লেখা এখনো আমদানি ও অনুমোদিত হয়নি। প্রশ্ন করতে পারো; মেলাতে না পারলে সরাসরি জানাব।")}</p>}
    </div>
  );
}

export function Composer({ onSend, busy, autoFocus, initial = "", placeholder }: { onSend: (text: string) => Promise<boolean>; busy: boolean; autoFocus?: boolean; initial?: string; placeholder?: string }) {
  const { tx } = useLearner();
  const [text, setText] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const grow = (el: HTMLTextAreaElement) => { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 360) + "px"; };
  useEffect(() => { if (autoFocus) ref.current?.focus(); if (ref.current && initial) grow(ref.current); }, [autoFocus, initial]);
  const submit = async () => {
    const v = text.trim();
    if (!v || busy) return;
    const ok = await onSend(v);
    if (ok) { setText(""); if (ref.current) ref.current.style.height = "auto"; }
  };
  return (
    <div className="ih-composer" data-testid="composer">
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex items-end gap-2">
        {/* Always mounted (outside the button), so screen readers announce the change when an answer is being prepared. */}
        <span role="status" aria-live="polite" className="sr-only" data-testid="ask-status">{busy ? tx("Preparing an answer…", "উত্তর তৈরি হচ্ছে…") : ""}</span>
        <label htmlFor="ask" className="sr-only">{tx("Your question", "তোমার প্রশ্ন")}</label>
        <textarea
          id="ask"
          ref={ref}
          value={text}
          rows={1}
          maxLength={1000}
          enterKeyHint="send"
          onChange={(e) => { setText(e.target.value); grow(e.target); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
          placeholder={placeholder ?? tx("Ask in Bangla, English or Banglish — or try 3/4 + 1/6", "বাংলা, ইংরেজি বা বাংলিশে প্রশ্ন করো — বা লেখো ৩/৪ + ১/৬")}
          className="max-h-[360px] min-h-[64px] flex-1 resize-none bg-transparent px-2 py-3 text-[17px] leading-relaxed text-ink outline-none"
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label={tx("Send", "পাঠাও")} className="ih-send mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-[transform,opacity] active:scale-95 disabled:opacity-35">
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>}
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-1.5">
        <AskInputs disabled={busy} onText={(t) => { setText((cur) => (cur.trim() ? `${cur.trim()} ${t}` : t).slice(0, 1000)); ref.current?.focus(); }} />
        <span className="hidden pr-1 text-[11.5px] text-ink-low sm:block">{tx("Enter to send · Shift+Enter for a new line", "Enter চাপলে পাঠাবে · নতুন লাইনে Shift+Enter")}</span>
      </div>
    </div>
  );
}

const THINKING: L[] = [
  { en: "Searching your textbooks…", bn: "তোমার পাঠ্যবইয়ে খুঁজছি…" },
  { en: "Reading the pages it found…", bn: "পাওয়া পৃষ্ঠাগুলো পড়ছি…" },
  { en: "Checking it against your book…", bn: "বইয়ের সঙ্গে মিলিয়ে দেখছি…" },
  { en: "Writing your explanation…", bn: "তোমার জন্য ব্যাখ্যা লিখছি…" },
];

/** What the tutor is doing while an answer is prepared, one step at a time; earlier steps stay ticked. */
function ThinkingSteps() {
  const { t } = useLearner();
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((x) => Math.min(x + 1, THINKING.length - 1)), 2200); return () => clearInterval(id); }, []);
  return (
    <ol className="ih-thinking-steps space-y-1.5 text-[14px]">
      {THINKING.slice(0, n + 1).map((s, i) => (
        <li key={i} className={`flex items-center gap-2 ${i === n ? "font-semibold text-ink" : "text-ink-low"}`}>
          {i === n ? <span className="ih-dots" aria-hidden="true"><i /><i /><i /></span> : <span className="ih-step-tick" aria-hidden="true">✓</span>}
          {t(s)}
        </li>
      ))}
    </ol>
  );
}

/** The tutor's face: the IntelliTutor picture in a glossy bubble. It bobs while an answer is being prepared. */
export function TutorMark({ size = 40, thinking = false }: { size?: number; thinking?: boolean }) {
  return (
    <span className={`ih-tutor-mark${thinking ? " is-thinking" : ""}`} style={{ width: size, height: size }} aria-hidden="true">
      <ModulePic id="tutor" size={Math.round(size * 0.74)} />
    </span>
  );
}

function TrustLine({ p }: { p: TutorPayload }) {
  const { tx } = useLearner();
  const bookLang = p.excerpts[0]?.source.language;
  const exp = p.language?.explanation;
  const translated = p.ai?.status === "ok" && bookLang && exp && exp !== "mixed" && exp !== bookLang;
  return (
    <p className="text-xs text-ink-low" data-testid="trust-line">
      {p.retrieval?.mode === "hybrid"
        ? tx("Found by keyword and meaning search in approved textbook text.", "অনুমোদিত পাঠ্যবইয়ের লেখায় শব্দ ও অর্থ দুইভাবে খুঁজে পাওয়া।")
        : tx("Found by keyword search in approved textbook text (meaning-based search isn't switched on).", "অনুমোদিত পাঠ্যবইয়ের লেখায় শব্দ মিলিয়ে খুঁজে পাওয়া (অর্থভিত্তিক খোঁজ চালু নেই)।")}
      {translated ? tx(` The explanation is in ${exp === "en" ? "English" : "Bangla"}; the textbook text and quotations stay in the book's language, as printed.`, ` ব্যাখ্যা ${exp === "en" ? "ইংরেজিতে" : "বাংলায়"}; পাঠ্যবইয়ের লেখা ও উদ্ধৃতি বইয়ের ভাষাতেই, যেমন ছাপা।`) : ""}
    </p>
  );
}

/** Line-by-line result of the working checker: what holds, the earliest step that doesn't, and what it equals. */
function WorkingView({ w }: { w: NonNullable<TutorPayload["working"]> }) {
  const { tx } = useLearner();
  return (
    <div className="space-y-2 rounded-[14px] border border-ink-low/15 bg-sheet p-3.5" data-testid="working">
      <ol className="space-y-1.5">
        {w.steps.map((st, i) => (
          <li key={i} className={`flex flex-wrap items-baseline gap-2 rounded-[10px] px-2 py-1 text-[15px] ${st.status === "wrong" && i === w.firstWrong ? "bg-again-soft" : st.status === "ok" ? "bg-mint-soft/60" : ""}`}>
            <span className="font-mono">{st.line}</span>
            <span className="text-xs font-semibold">
              {st.status === "ok" ? tx("holds", "ঠিক") : st.status === "wrong" ? tx(`doesn't hold: the left side is ${st.detail?.left}, the right side is ${st.detail?.right}`, `মেলে না: বাম দিক ${st.detail?.left}, ডান দিক ${st.detail?.right}`) : st.status === "unchecked" ? tx("couldn't read this line, not checked", "লাইনটি পড়া যায়নি, যাচাই হয়নি") : tx("no equation to check", "যাচাইয়ের মতো সমীকরণ নেই")}
            </span>
          </li>
        ))}
      </ol>
      {w.firstWrong !== null ? (
        <p className="text-[15px]">{tx(`The first step that doesn't hold is line ${w.firstWrong + 1}. Everything before it is right. Look again at what changed from the line above.`, `প্রথম যে ধাপ মেলে না তা ${w.firstWrong + 1} নম্বর লাইন। তার আগের সব ঠিক। আগের লাইন থেকে কী বদলেছে আবার দেখো।`)}</p>
      ) : w.checked > 0 ? (
        <p className="text-[15px]">{tx(`All ${w.checked} checkable steps hold. (This checks the arithmetic, not whether you chose the right method.)`, `যাচাইযোগ্য ${w.checked}টি ধাপই ঠিক। (এটি হিসাব যাচাই করে, পদ্ধতি ঠিক কি না নয়।)`)}</p>
      ) : (
        <p className="text-[15px]">{tx("I couldn't read any line as a calculation, so nothing was checked. Write one step per line, like 7 × 8 = 56.", "কোনো লাইন হিসাব হিসেবে পড়া যায়নি, তাই কিছু যাচাই হয়নি। প্রতি লাইনে একটি ধাপ লেখো, যেমন ৭ × ৮ = ৫৬।")}</p>
      )}
    </div>
  );
}
