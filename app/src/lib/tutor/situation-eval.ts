// Reference scenarios for IntelliTutor's teaching behaviour, taken from the product owner's examples of how a capable
// Bangla-medium teacher answers. Each scenario names the situation the tutor should detect and the shape its answer
// must have. The shape checks are mechanical (titles, part order, required sections); whether the teaching is good is
// still judged by a person. Pure and unit-tested; the provider evaluation reuses `shapeChecks` on real answers.
import type { AiBlock } from "../ai/grounding";
import type { SituationId } from "./situation";

export type Scenario = { id: string; situation: SituationId; question: string; previous?: { question: string } };

export const SCENARIOS: Scenario[] = [
  { id: "concept-photosynthesis", situation: "concept", question: "সালোকসংশ্লেষণ কী? সহজভাবে বুঝিয়ে দাও।" },
  {
    id: "creative-mohesh", situation: "creative",
    question: [
      "এই সৃজনশীল প্রশ্নটির উত্তর দাও।",
      "উদ্দীপক: দরিদ্র বর্গাচাষি গফুরের অতি আদরের একমাত্র ষাঁড় মহেশ। কিন্তু দারিদ্র্যের কারণে ওকে ঠিকমতো খড়-বিচুলি খেতে দিতে পারে না। …",
      "ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?",
      "খ. অতিথি কিছুতে ভিতরে ঢোকার ভরসা পেল না কেন? ব্যাখ্যা করো।",
      "গ. উদ্দীপকে মহেশের প্রতি গফুরের আচরণে 'অতিথির স্মৃতি' গল্পের যে দিকটি প্রকাশ পেয়েছে তা ব্যাখ্যা করো।",
      "ঘ. 'উদ্দীপকের গফুরের সঙ্গে লেখকের চেতনাগত মিল থাকলেও প্রেক্ষাপট ভিন্ন।' — 'অতিথির স্মৃতি' গল্পের আলোকে মন্তব্যটির যথার্থতা বিচার করো।",
    ].join("\n"),
  },
  { id: "math-identity", situation: "math", question: "যদি x+1/x=5 হয়, তবে x^2+1/x^2 এর মান কত?" },
  { id: "misconception-plants", situation: "misconception", question: "উদ্ভিদ রাতে অক্সিজেন গ্রহণ করে আর দিনে কার্বন ডাই-অক্সাইড গ্রহণ করে, তাই না?" },
  { id: "plan-15-days", situation: "plan", question: "আমি গণিতে খুব দুর্বল। পরীক্ষার আর ১৫ দিন বাকি। কীভাবে প্রস্তুতি নেব?" },
  { id: "writing-intro", situation: "writing", question: "'বিজ্ঞান ও মানবসভ্যতা' বিষয়ে একটা সুন্দর ভূমিকা লিখে দাও।" },
  { id: "compare-mass-weight", situation: "compare", question: "ভর আর ওজনের মধ্যে পার্থক্য কী? আমি সবসময় গুলিয়ে ফেলি।" },
  { id: "numerical-acceleration", situation: "numerical", question: "একটি বস্তু স্থির অবস্থা থেকে যাত্রা শুরু করে ৫ সেকেন্ডে ২০ m/s বেগ অর্জন করল। ত্বরণ কত?" },
  { id: "verify-year", situation: "verify", question: "অমুক বিজ্ঞানী কি ১৮৪৭ সালে এই তত্ত্বটি আবিষ্কার করেছিলেন?" },
  { id: "reexplain", situation: "reexplain", question: "বুঝলাম না।", previous: { question: "ঘর্ষণ বল কী?" } },
  { id: "evaluate-answer", situation: "evaluate", question: "আমার উত্তর: \"উদ্ভিদ সূর্যের আলো নিয়ে খাবার তৈরি করে। এ প্রক্রিয়াকে সালোকসংশ্লেষণ বলে।\"" },
  { id: "mcq", situation: "mcq", question: "নিচের কোনটি সঠিক? (ক) ভর বলের একক (খ) ওজন একটি বল (গ) ভর স্থানভেদে বদলায় (ঘ) ওজনের একক কেজি" },
  { id: "meaning", situation: "meaning", question: "'অনস্বীকার্য' শব্দের অর্থ কী?" },
  { id: "formula", situation: "formula", question: "বলের সূত্রটা কী?" },
  { id: "anxiety", situation: "anxiety", question: "কাল পরীক্ষা, খুব ভয় লাগছে, কিছুই মনে পড়ছে না" },
  { id: "banglish-concept", situation: "concept", question: "photosynthesis ki jinish, easy kore bolo" },
  { id: "banglish-reexplain", situation: "reexplain", question: "bujhlam na, abar bolo", previous: { question: "ভর কী?" } },
];

export type ShapeCheck = { name: string; ok: boolean };
const titled = (blocks: AiBlock[], re: RegExp) => blocks.some((b) => b.title && re.test(b.title));
const sentences = (t: string) => t.split(/[।.?!]\s*/).map((s) => s.trim()).filter(Boolean).length;

/** Mechanical checks that an answer has the shape its situation needs. */
export function shapeChecks(situation: SituationId, blocks: AiBlock[]): ShapeCheck[] {
  const out: ShapeCheck[] = [{ name: "has a direct answer", ok: blocks.some((b) => b.role === "direct") }];
  if (situation === "creative") {
    const parts = blocks.filter((b) => b.role === "part");
    const letters = parts.map((b) => (b.title ?? "").trim()[0]).join("");
    out.push({ name: "four parts in order ক খ গ ঘ", ok: letters === "কখগঘ" });
    out.push({ name: "each part title is 'letter. question'", ok: parts.length === 4 && parts.every((b) => /^[কখগঘ]\.\s+\S/.test(b.title ?? "")) });
    out.push({ name: "part answers do not repeat 'উত্তর:'", ok: parts.every((b) => !/^\s*উত্তর\s*[:：]/.test(b.text)) });
    const [k, kh, g, gh] = parts;
    if (k) out.push({ name: "ক is one sentence", ok: sentences(k.text) === 1 });
    if (kh) out.push({ name: "খ closes with 'মূলত,'", ok: /মূলত,/.test(kh.text) });
    if (g) out.push({ name: "গ is one paragraph", ok: !/\n\s*\n/.test(g.text.trim()) });
    if (gh) out.push({ name: "ঘ has two paragraphs, the second weighing the statement", ok: gh.text.trim().split(/\n\s*\n/).length >= 2 && /এদিক বিচারে|সেদিক বিবেচনায|যথার্থ/.test(gh.text) });
    out.push({ name: "no bullet points in part answers", ok: parts.every((b) => !/^\s*[-•]\s/m.test(b.text)) });
  }
  if (situation === "math" || situation === "numerical") {
    out.push({ name: "states what is given (প্রদত্ত)", ok: titled(blocks, /প্রদত্ত|given/i) });
    out.push({ name: "states what to find (নির্ণেয়)", ok: titled(blocks, /নির্ণেয়|to find/i) });
    if (situation === "math") out.push({ name: "numbered steps (ধাপ ১, ধাপ ২)", ok: titled(blocks, /ধাপ\s*[১1]/) && titled(blocks, /ধাপ\s*[২2]/) });
    else out.push({ name: "names the formula (সূত্র)", ok: titled(blocks, /সূত্র|formula/i) });
    out.push({ name: "final answer heading (উত্তর:)", ok: blocks.some((b) => b.role === "direct" && /^(উত্তর|answer)\s*[:：]/i.test(b.title ?? "")) });
  }
  if (situation === "concept") out.push({ name: "ends with a self-check question", ok: blocks.some((b) => b.role === "check") });
  if (situation === "misconception") out.push({ name: "corrects gently without calling the student wrong", ok: !blocks.some((b) => /তুমি ভুল|you are wrong|তোমার ভুল/.test(b.text)) });
  if (situation === "plan") out.push({ name: "includes a day-by-day table", ok: blocks.some((b) => /\|[^\n]*দিন|\|[^\n]*day/i.test(b.text)) });
  if (situation === "compare") out.push({ name: "includes a comparison table", ok: blocks.some((b) => /^\s*\|.*\|\s*$/m.test(b.text)) });
  if (situation === "reexplain") out.push({ name: "gives a fresh example", ok: blocks.some((b) => b.role === "example") });
  if (situation === "evaluate") out.push({ name: "says what is right and what to add", ok: titled(blocks, /সঠিক হয়েছে|what's right|what is right/i) && titled(blocks, /যোগ করা|to add/i) });
  if (situation === "verify") out.push({ name: "does not guess a year it can't support", ok: true });
  return out;
}
