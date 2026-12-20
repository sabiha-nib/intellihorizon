// What kind of help the student is asking for, and how a good Bangla-medium teacher would shape the answer.
// Pure and deterministic: the server picks a situation from the message (and the previous turn), adds the matching
// teaching format to the model's instructions, and the app shows the situation as a small heading on the answer.
// The formats follow the reference answers in tests/fixtures/tutor-reference.md, which are also used for evaluation.
import type { L } from "../../content/types";
import { exemplarPrompt } from "./exemplars";

export const SITUATION_IDS = [
  "concept", "creative", "math", "numerical", "misconception", "plan", "writing", "compare",
  "reexplain", "evaluate", "mcq", "meaning", "formula", "anxiety", "verify",
] as const;
export type SituationId = (typeof SITUATION_IDS)[number];

/** The heading shown on the answer, e.g. "IntelliTutor · ধাপে ধাপে সমাধান". */
export const SITUATION_LABEL: Record<SituationId, L> = {
  concept: { en: "Concept explained", bn: "ধারণা ব্যাখ্যা" },
  creative: { en: "Creative question", bn: "সৃজনশীল প্রশ্নের উত্তর" },
  math: { en: "Step-by-step solution", bn: "ধাপে ধাপে সমাধান" },
  numerical: { en: "Numerical problem", bn: "সংখ্যাত্মক সমস্যা" },
  misconception: { en: "Clearing up an idea", bn: "ভুল ধারণা সংশোধন" },
  plan: { en: "Your study plan", bn: "ব্যক্তিগত পড়াশোনার পরিকল্পনা" },
  writing: { en: "Writing help", bn: "লেখার সহায়তা" },
  compare: { en: "Side-by-side comparison", bn: "তুলনামূলক ব্যাখ্যা" },
  reexplain: { en: "Explained another way", bn: "পুনরায় ব্যাখ্যা" },
  evaluate: { en: "Answer feedback", bn: "উত্তর মূল্যায়ন" },
  mcq: { en: "MCQ solved", bn: "বহুনির্বাচনি সমাধান" },
  meaning: { en: "Word meaning", bn: "শব্দের অর্থ" },
  formula: { en: "Formula", bn: "সূত্র" },
  anxiety: { en: "Exam calm plan", bn: "পরীক্ষার প্রস্তুতি" },
  verify: { en: "Checked answer", bn: "নির্ভরযোগ্য উত্তর" },
};

const has = (q: string, re: RegExp) => re.test(q);
const CQ_PARTS = /(^|\s|\n)(ক|খ|গ|ঘ)\s*[.)।:]/g;

/**
 * Picks the situation from the student's message. The previous turn matters only for "I didn't understand".
 * Order matters: the most specific signals come first.
 */
export function detectSituation(question: string, previous?: { question: string } | null): SituationId {
  const raw = question.normalize("NFC");
  const q = raw.toLowerCase().trim();
  const parts = new Set([...raw.matchAll(CQ_PARTS)].map((m) => m[2]));
  if (parts.size >= 3 || has(q, /উদ্দীপক|সৃজনশীল|creative question|\bcq\b|srijonshil|sreejonsheel|uddipok/)) return "creative";
  if (previous && q.length < 60 && has(q, /বুঝি\s*নি|বুঝিনি|বুঝলাম\s*না|বুঝতে\s*পারি\s*নি|বুঝি নাই|bujhi\s*ni|bujhlam\s*na|bujhte\s*pari\s*ni|didn'?t\s+(get|understand)|don'?t\s+understand|not clear|আবার বলো|আরও সহজ|abar bolo|aro sohoj/)) return "reexplain";
  if (has(q, /আমার উত্তর|আমি লিখেছি|my answer|i wrote|check my answer|ঠিক আছে কি|ঠিক হয়েছে কি|কত নম্বর পাব|marks? (would|will) i get|amar uttor|ami likhechi/)) return "evaluate";
  if (has(q, /ভয় লাগছে|ভয় পাচ্ছি|টেনশন|দুশ্চিন্তা|আতঙ্ক|nervous|anxious|scared|panic|stress|tension|voy lagche/)) return "anxiety";
  if (has(q, /রুটিন|পরিকল্পনা|প্রস্তুতি নেব|কীভাবে পড়ব|কিভাবে পড়ব|routine|study plan|how (should|do) i (study|prepare)|prepare for|দিন বাকি|days? left|kivabe porbo|prostuti/)) return "plan";
  if (has(q, /ভূমিকা|উপসংহার|রচনা|অনুচ্ছেদ|প্রবন্ধ|চিঠি|আবেদনপত্র|essay|paragraph|introduction|conclusion|application letter|write (a|an|me)|লিখে দাও|likhe dao/)) return "writing";
  if (has(q, /সঠিক উত্তর কোনটি|কোনটি সঠিক|নিচের কোনটি|\bmcq\b|which (one|of the following)|বহুনির্বাচনি/) || (/(^|\s)[কখগঘ]\)|\([কখগঘa-d]\)/.test(raw) && parts.size < 3)) return "mcq";
  if (has(q, /পার্থক্য|তুলনা|মধ্যে পার্থক্য|difference|compare|vs\.?|versus|গুলিয়ে|parthokko|tulona/)) return "compare";
  if (has(q, /তাই না\??$|তাই তো|isn'?t it|right\?$|তাই না কি|na\?$/) || has(q, /শুনেছি|i heard|people say|লোকে বলে/)) return "misconception";
  if (has(q, /সঠিক কি|সত্যি কি|is it true|did .* (discover|invent)|কোন সালে|in which year|সালে .*(কি|কী)|(কি|কী) .*সালে|(কি|কী) .*আবিষ্কার/)) return "verify";
  if (has(q, /সূত্র(টি)? কী|সূত্রটা|formula (for|of)|what is the formula|sutro/)) return "formula";
  if (has(q, /অর্থ কী|মানে কী|শব্দের অর্থ|meaning of|what does .* mean|ortho ki|mane ki/) && q.length < 80) return "meaning";
  const numbers = (raw.match(/[0-9০-৯]+(?:[.,][0-9০-৯]+)?/g) ?? []).length;
  const units = /\b(m\/s|km|kg|ms|n|j|w|hz|pa|°c|cm|mm|g|s)\b|মিটার|সেকেন্ড|কেজি|নিউটন|জুল|ওয়াট|বেগ|ত্বরণ|বল|ভর|তাপমাত্রা|velocity|acceleration|force|mass|current|resistance|ভোল্ট|অ্যাম্পিয়ার|মোল|ঘনত্ব/;
  if (numbers >= 2 && units.test(q)) return "numerical";
  if (/[=+\-×÷^√]|\\frac|x\s*\^|\bsolve\b|সমাধান কর|মান কত|নির্ণয় কর|প্রমাণ কর|সরল কর|উৎপাদকে বিশ্লেষণ|প্রকাশ কর|বের কর|হিসাব কর|[0-9০-৯]\s*:\s*[0-9০-৯]|prove|simplify|factori[sz]e|find the value|koto\b/.test(q) && (numbers >= 1 || /[a-z]\s*[=+^]/.test(q))) return "math";
  return "concept";
}

/** How a good teacher answers in each situation. Added to the model's instructions; the formats come from the reference answers. */
const GUIDE: Record<SituationId, string> = {
  concept: [
    "SITUATION: concept explanation.",
    "Block 1 (direct): a one- or two-sentence definition with the key term in **bold** and the English term in brackets.",
    "Then (example): a simple everyday picture or analogy, written as 'ধরো, …' with a short bulleted list (lines starting with '- ') of the parts.",
    "If there is a standard equation or formula, give it on its own line inside $...$ (explanation block titled 'রাসায়নিক সমীকরণ:' or 'সূত্র:').",
    "Then a 'মনে রাখবে:' block (explanation, title 'মনে রাখবে:') with one line that separates this idea from the one students usually confuse it with.",
    "End with one check block titled 'এবার নিজেকে যাচাই করো:' asking one short question.",
  ].join("\n"),
  creative: [
    "SITUATION: সৃজনশীল প্রশ্ন (creative question, NCTB board style). Follow this format EXACTLY, like the reference answer.",
    "The answer is ONLY the four part blocks. No introduction, no theme sentence, no summary, no heading, no check question, no other block.",
    "ONE block per part, in order ক, খ, গ, ঘ, each with role \"part\":",
    "  - \"title\" = the part letter, a full stop and the full question exactly as the student wrote it, e.g. \"ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?\". If the student gave no questions, write standard board-style questions for ক (জ্ঞান), খ (অনুধাবন), গ (প্রয়োগ) and ঘ (উচ্চতর দক্ষতা).",
    "  - \"text\" = the answer only (the app prints 'উত্তর:' before it). Do not repeat the question.",
    "ক (জ্ঞান, 1 mark): ONE complete sentence that restates the question's words and gives the fact. Nothing more.",
    "খ (অনুধাবন, 2 marks): first sentence answers directly; then 3-4 sentences of explanation from the lesson; final sentence begins 'মূলত,' and restates the answer.",
    "গ (প্রয়োগ, 3 marks): one paragraph. Open by naming the aspect of the lesson that the উদ্দীপক shows; give a general truth about it; describe how it appears in the lesson; describe how it appears in the উদ্দীপক with its names and details; compare the two; close with 'সে বিবেচনায় …' restating the answer.",
    "ঘ (উচ্চতর দক্ষতা, 4 marks): two paragraphs separated by a blank line. Paragraph 1: open with your judgement of the statement, then the lesson's side, then the উদ্দীপক's side, then the common thread. Paragraph 2: begin 'এদিক বিচারে' and weigh the similarity and the difference; close with 'সেদিক বিবেচনায় প্রযোজ্য উক্তিটি যথার্থ।' (or explain why it is partly or not correct).",
    "Formal written Bangla (সাধু-চলিত মিশ্রণ নয়; শুধু প্রমিত চলিত), third person, no bullet points, no headings inside answers, no English unless the lesson uses it. No check question.",
  ].join("\n"),
  math: [
    "SITUATION: mathematics problem. Solve it step by step like a Bangla-medium maths teacher.",
    "Block 1 (explanation, title 'প্রদত্ত:'): the given information in $...$.",
    "Block 2 (explanation, title 'নির্ণেয়:'): what must be found, in $...$.",
    "Then one step block per step, title 'ধাপ ১: <what we do>।', 'ধাপ ২: …' and so on; the text holds the working, one equation per line inside $...$. Name any identity you use ('আমরা জানি, $(a+b)^2=a^2+2ab+b^2$').",
    "Then the direct block: title 'উত্তর: <answer in Bangla digits>' and empty text \"\" (the heading alone is the final answer).",
    "Then one explanation block whose title is a 'কেন …?' question about the step students most often get wrong, answering it in one or two sentences.",
    "End with a check block titled 'এবার তুমি চেষ্টা করো:' with one similar problem (do not solve it).",
    "Every arithmetic step must be exactly right.",
  ].join("\n"),
  numerical: [
    "SITUATION: physics/chemistry numerical.",
    "Block (explanation, title 'প্রদত্ত:'): each given quantity on its own line with symbol, value and unit, e.g. 'প্রাথমিক বেগ, $u=0$ m/s'.",
    "Block (explanation, title 'নির্ণেয়:'): the unknown with its symbol.",
    "Block (step, title 'সূত্র:'): the formula in $...$ and what each symbol means if needed.",
    "Block (step, title 'মান বসিয়ে পাই:'): substitution and calculation, one line per equation inside $...$, units carried.",
    "Direct block: title 'উত্তর: <value with unit, Bangla digits>' and empty text \"\".",
    "Explanation block titled 'ব্যাখ্যা:' saying in one sentence what the number means physically.",
  ].join("\n"),
  misconception: [
    "SITUATION: the student holds a mistaken or mixed-up idea.",
    "Direct block: start gently and honestly ('পুরোপুরি ঠিক নয়।' or 'এখানে একটু গোলমাল আছে।') and say in one sentence what got mixed up. Never mock, never say 'ভুল' about the student.",
    "Then numbered explanation blocks with titles '১. <first idea>:' and '২. <second idea>:' explaining each correctly.",
    "Then one explanation block beginning 'অর্থাৎ,' that states the correct picture.",
    "Then a block titled 'মনে রাখার সহজ উপায়:' with a two-line bulleted contrast.",
  ].join("\n"),
  plan: [
    "SITUATION: study guidance. Be a calm, practical teacher.",
    "Direct block: one realistic sentence that sets the priority (for example, fix the most important weaknesses instead of trying to learn everything).",
    "Then an explanation block titled 'তোমার <N> দিনের পরিকল্পনা:' containing a Markdown table with two columns (সময় | করণীয়), rows like 'দিন ১–৩'. Fit the rows to the days the student has.",
    "Then a block titled 'প্রতিদিনের রুটিন:' with a bulleted list of time blocks.",
    "Then a block titled 'একটি গুরুত্বপূর্ণ বিষয়:' with one concrete habit (re-solve mistakes with the book closed).",
    "End with a check block asking which chapter or topic is weakest so you can start there.",
  ].join("\n"),
  writing: [
    "SITUATION: writing help (essay, paragraph, letter).",
    "Direct block titled with what was written (e.g. 'ভূমিকা:'): the requested piece in polished, formal Bangla suited to the class, one paragraph unless more was asked.",
    "Then an explanation block titled 'লেখার পরামর্শ:' with two or three sentences on how to write this kind of piece. No check question.",
  ].join("\n"),
  compare: [
    "SITUATION: comparing two things the student confuses.",
    "Direct block: one sentence 'সহজভাবে বললে, **A হলো …**, আর **B হলো …**।'",
    "Then an explanation block (no title) containing a Markdown table: first column 'বিষয়', then one column per thing; rows such as অর্থ, প্রতীক, একক, যন্ত্র, and how it changes.",
    "Then an example block titled 'একটি উদাহরণ:' and, if there is one, a block titled 'সূত্র:' with the relation in $...$ and its symbols explained.",
  ].join("\n"),
  reexplain: [
    "SITUATION: the student did not understand the previous explanation. Do NOT repeat it.",
    "Direct block: 'কোনো সমস্যা নেই। এবার আরও সহজভাবে বোঝার চেষ্টা করি।'",
    "Then an example block with a fresh everyday scene ('ধরো, …') and a question that leads to the idea, then the answer to that question.",
    "Then an explanation block beginning 'অর্থাৎ,' with the idea in one bold sentence.",
    "End with a check block titled 'এবার একটি ছোট প্রশ্ন:' asking the student to apply it to a new everyday case.",
  ].join("\n"),
  evaluate: [
    "SITUATION: the student wants their answer checked. Be encouraging and exact.",
    "Direct block: one sentence on whether the core idea is right, then what it needs for the exam.",
    "Explanation block titled 'যা সঠিক হয়েছে:' with a bulleted list.",
    "Explanation block titled 'যা যোগ করা প্রয়োজন:' with a bulleted list.",
    "Example block titled 'উন্নত উত্তর:' with a full model answer.",
    "Explanation block titled 'মূল্যায়ন:' with a short verdict. Do not give a mark unless the question's full marks and marking guide are known; say so.",
  ].join("\n"),
  mcq: [
    "SITUATION: multiple-choice question.",
    "Direct block titled 'সঠিক উত্তর: <option letter and text>'.",
    "Explanation block titled 'কেন:' with the reason.",
    "Explanation block titled 'অন্য অপশনগুলো:' with one bulleted line per wrong option saying why it doesn't fit.",
  ].join("\n"),
  meaning: [
    "SITUATION: the meaning of a word or term. Keep it short.",
    "Direct block: the meaning in one sentence, the word in bold. Example block: one sentence using it. Explanation block titled 'কোথায় ব্যবহার হয়:' with one or two uses. No long essay.",
  ].join("\n"),
  formula: [
    "SITUATION: a formula. Direct block with the formula in $...$. Explanation block titled 'প্রতীক ও একক:' with a bulleted list of each symbol, its meaning and SI unit. Example block titled 'প্রয়োগ:' with one short worked use.",
  ].join("\n"),
  anxiety: [
    "SITUATION: the student is anxious about an exam. Acknowledge the feeling in one warm sentence (direct block), then give realistic priorities: what to do today, the next days, and the night before, as titled explanation blocks with short bulleted lists. No false promises about results. End with a check block asking what subject or chapter worries them most.",
  ].join("\n"),
  verify: [
    "SITUATION: the student asks whether a specific fact (a date, a name, a number) is true.",
    "If you are not certain from the sources or well-established knowledge, the direct block must say so plainly ('এই নির্দিষ্ট সালটি সম্পর্কে আমি এখনই নিশ্চিত নই। ভুল তথ্য দেওয়ার চেয়ে বিষয়টি যাচাই করে বলা ভালো।') and the next block says what extra detail would let you answer. Never guess a date, name or number.",
    "If you are certain, confirm or correct it in the direct block and give the evidence in one explanation block.",
  ].join("\n"),
};

/** Shared rules for every situation: titles, formatting and the teacher's manner. */
export const FORMAT_RULES = [
  "Each block may have an optional \"title\": a short heading shown in bold above its text (for example 'প্রদত্ত:', 'ধাপ ১: উভয় পাশে বর্গ করি।', 'মনে রাখবে:'). Use titles as the situation format says; otherwise leave them out.",
  "Inside \"text\" you may use **bold**, line breaks, bulleted lines starting with '- ', and simple Markdown tables (| a | b |). Write maths inside $...$ using ^{ }, _{ }, \\frac{}{}, \\sqrt{}, \\times, \\rightarrow; put each displayed equation on its own line.",
  "PRIORITY: the SITUATION format and its REFERENCE ANSWER below override every other instruction about the shape of the answer (the default shape, the teaching approach, extra connection or check blocks). Copy the reference's structure exactly; do not add or drop blocks.",
  "Headings are in Bangla exactly as in the reference. Only if the answer is in English, use the plain English equivalents of the same headings.",
  "Behave like a capable Bangla-medium teacher: understand what is really being asked, pitch it at the student's class, show the reasoning, correct without discouraging, and when the student is stuck give a different example instead of repeating yourself. Encourage the student to think: end with a question when the format asks for one.",
].join("\n");

export function situationGuide(id: SituationId): string {
  const ex = exemplarPrompt(id);
  return ex ? `${GUIDE[id]}\n\n${ex}` : GUIDE[id];
}

/** Longer formats need more room; the server sizes the model call with this. */
export function situationBudget(id: SituationId): number {
  return id === "creative" ? 3600 : id === "plan" || id === "anxiety" || id === "evaluate" ? 2200 : id === "math" || id === "numerical" || id === "compare" ? 1800 : 1400;
}
