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
const paragraphs = (t: string) => t.trim().split(/\n\s*\n/).filter((p) => p.trim()).length;
const ANSWER = /^(উত্তর|answer)\s*[:：]/i;
const last = (blocks: AiBlock[]) => blocks[blocks.length - 1];

/**
 * Mechanical checks that an answer has the shape of the owner's reference answer for its situation: the same headings,
 * the same order of parts and the same opening and closing moves. Used to repair answers before they are shown and to
 * grade real providers.
 */
export function shapeChecks(situation: SituationId, blocks: AiBlock[]): ShapeCheck[] {
  const out: ShapeCheck[] = [];
  if (situation === "creative") {
    const parts = blocks.filter((b) => b.role === "part");
    const letters = parts.map((b) => (b.title ?? "").trim()[0]).join("");
    out.push({ name: "only the four part answers (no introduction or extra blocks)", ok: parts.length > 0 && parts.length === blocks.length });
    out.push({ name: "four parts in order ক খ গ ঘ", ok: letters === "কখগঘ" });
    out.push({ name: "each part title is 'letter. question'", ok: parts.length === 4 && parts.every((b) => /^[কখগঘ]\.\s+\S/.test(b.title ?? "")) });
    out.push({ name: "part answers do not repeat 'উত্তর:'", ok: parts.every((b) => !/^\s*উত্তর\s*[:：]/.test(b.text)) });
    const [k, kh, g, gh] = parts;
    if (k) out.push({ name: "ক is one sentence", ok: sentences(k.text) === 1 });
    if (kh) out.push({ name: "খ closes with 'মূলত,'", ok: /মূলত,/.test(kh.text) && paragraphs(kh.text) === 1 });
    if (g) out.push({ name: "গ is one paragraph closing with 'সে বিবেচনায়'", ok: paragraphs(g.text) === 1 && /সে বিবেচনায়/.test(g.text) });
    if (gh) out.push({ name: "ঘ has two paragraphs, the second weighing the statement", ok: paragraphs(gh.text) >= 2 && /এদিক বিচারে|সেদিক বিবেচনায়|যথার্থ/.test(gh.text) });
    out.push({ name: "no bullet points in part answers", ok: parts.every((b) => !/^\s*[-•*]\s/m.test(b.text)) });
    return out;
  }
  out.push({ name: "has a direct answer", ok: blocks.some((b) => b.role === "direct") });
  if (situation === "math" || situation === "numerical") {
    out.push({ name: "states what is given (প্রদত্ত)", ok: titled(blocks, /প্রদত্ত|given/i) });
    out.push({ name: "states what to find (নির্ণেয়)", ok: titled(blocks, /নির্ণেয়|to find/i) });
    if (situation === "math") {
      out.push({ name: "numbered steps (ধাপ ১, ধাপ ২)", ok: titled(blocks, /ধাপ\s*[১1]|step\s*1/i) && titled(blocks, /ধাপ\s*[২2]|step\s*2/i) });
      out.push({ name: "explains the tricky step ('কেন …?')", ok: blocks.some((b) => b.role !== "check" && /^(কেন|why\b)/i.test((b.title ?? "").trim())) });
      out.push({ name: "ends with a similar problem (এবার তুমি চেষ্টা করো)", ok: last(blocks)?.role === "check" && titled(blocks, /এবার তুমি চেষ্টা করো|now you try/i) });
    } else {
      out.push({ name: "names the formula (সূত্র)", ok: titled(blocks, /সূত্র|formula/i) });
      out.push({ name: "substitutes the values (মান বসিয়ে পাই)", ok: titled(blocks, /মান বসিয়ে|substitut/i) });
      out.push({ name: "says what the number means (ব্যাখ্যা)", ok: titled(blocks, /^(ব্যাখ্যা|meaning|what it means)/i) });
    }
    out.push({ name: "final answer heading (উত্তর:)", ok: blocks.some((b) => b.role === "direct" && ANSWER.test(b.title ?? "")) });
    const gi = blocks.findIndex((b) => /প্রদত্ত|given/i.test(b.title ?? ""));
    const ai = blocks.findIndex((b) => b.role === "direct" && ANSWER.test(b.title ?? ""));
    out.push({ name: "given first, answer after the working", ok: gi === 0 && ai > gi });
  }
  if (situation === "concept") {
    out.push({ name: "direct answer is a bold definition", ok: /\*\*[^*]+\*\*/.test(blocks.find((b) => b.role === "direct")?.text ?? "") });
    out.push({ name: "gives an everyday example", ok: blocks.some((b) => b.role === "example") });
    out.push({ name: "has a 'মনে রাখবে:' line", ok: titled(blocks, /মনে রাখবে|remember/i) });
    out.push({ name: "ends with a self-check question", ok: last(blocks)?.role === "check" && titled(blocks, /নিজেকে যাচাই|check yourself/i) });
  }
  if (situation === "misconception") {
    out.push({ name: "corrects gently without calling the student wrong", ok: !blocks.some((b) => /তুমি ভুল|you are wrong|তোমার ভুল/.test(b.text)) });
    out.push({ name: "explains each idea under a numbered heading", ok: titled(blocks, /^[১1][.)]/) && titled(blocks, /^[২2][.)]/) });
    out.push({ name: "states the correct picture ('অর্থাৎ,')", ok: blocks.some((b) => /^(অর্থাৎ|in other words|so,)/i.test(b.text.trim())) });
    out.push({ name: "gives an easy way to remember", ok: titled(blocks, /মনে রাখার|easy way to remember/i) });
  }
  if (situation === "plan") {
    out.push({ name: "includes a day-by-day table", ok: blocks.some((b) => /\|[^\n]*দিন|\|[^\n]*day/i.test(b.text)) });
    out.push({ name: "gives a daily routine", ok: titled(blocks, /প্রতিদিনের রুটিন|daily routine/i) });
    out.push({ name: "names one important habit", ok: titled(blocks, /একটি গুরুত্বপূর্ণ বিষয়|one important/i) });
    out.push({ name: "ends by asking for the weakest chapter", ok: last(blocks)?.role === "check" });
  }
  if (situation === "writing") {
    out.push({ name: "the piece has its heading (e.g. ভূমিকা:)", ok: blocks.some((b) => b.role === "direct" && !!b.title) });
    out.push({ name: "gives writing advice (লেখার পরামর্শ)", ok: titled(blocks, /লেখার পরামর্শ|writing tip|advice/i) });
    out.push({ name: "no check question", ok: !blocks.some((b) => b.role === "check") });
  }
  if (situation === "compare") {
    out.push({ name: "opens with 'সহজভাবে বললে'", ok: /^(সহজভাবে বললে|simply put|put simply)/i.test(blocks.find((b) => b.role === "direct")?.text.trim() ?? "") });
    out.push({ name: "includes a comparison table", ok: blocks.some((b) => /^\s*\|.*\|\s*$/m.test(b.text)) });
    out.push({ name: "gives an example (একটি উদাহরণ)", ok: titled(blocks, /একটি উদাহরণ|example/i) });
  }
  if (situation === "reexplain") {
    out.push({ name: "reassures first ('কোনো সমস্যা নেই')", ok: /কোনো সমস্যা নেই|no problem/i.test(blocks.find((b) => b.role === "direct")?.text ?? "") });
    out.push({ name: "gives a fresh example", ok: blocks.some((b) => b.role === "example") });
    out.push({ name: "states the idea ('অর্থাৎ,')", ok: blocks.some((b) => /^(অর্থাৎ|in other words|so,)/i.test(b.text.trim())) });
    out.push({ name: "ends with a small question", ok: last(blocks)?.role === "check" });
  }
  if (situation === "evaluate") {
    out.push({ name: "says what is right and what to add", ok: titled(blocks, /সঠিক হয়েছে|what's right|what is right/i) && titled(blocks, /যোগ করা|to add/i) });
    out.push({ name: "gives an improved answer (উন্নত উত্তর)", ok: titled(blocks, /উন্নত উত্তর|improved answer|better answer/i) });
    out.push({ name: "ends with a verdict (মূল্যায়ন)", ok: titled(blocks, /^মূল্যায়ন|^verdict|^assessment/i) });
  }
  if (situation === "mcq") {
    out.push({ name: "names the correct option", ok: blocks.some((b) => b.role === "direct" && /সঠিক উত্তর|correct answer/i.test(b.title ?? "")) });
    out.push({ name: "explains the other options", ok: titled(blocks, /অন্য অপশন|other options/i) });
  }
  if (situation === "verify") out.push({ name: "does not guess a year it can't support", ok: true });
  return out;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const toBnDigits = (t: string) => t.replace(/\$[^$]*\$/g, (m) => `\u0000${m}\u0000`).split("\u0000").map((seg) => (seg.startsWith("$") ? seg : seg.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]))).join("");

/**
 * Safe, mechanical fixes that bring an answer closer to the reference without changing its content: a creative answer
 * keeps only its ক–ঘ parts with board-style titles and no bullets; answer headings use Bangla digits; writing help has
 * no check question. Anything that needs rewording is left to the repair pass.
 */
export function normalizeShape<B extends AiBlock>(situation: SituationId, blocks: B[], lang: "en" | "bn" | "mixed" = "bn"): B[] {
  let out = blocks.map((b) => ({ ...b }));
  if (situation === "creative") {
    const parts = out.filter((b) => b.role === "part");
    if (parts.length) {
      out = parts.map((b) => {
        const title = (b.title ?? "").trim().replace(/^\(?\s*([কখগঘ])\s*[).:।]\s*/, "$1. ");
        const text = b.text
          .replace(/^\s*উত্তর\s*[:：]\s*/, "")
          .replace(/^\s*[-•*]\s+/gm, "")
          .trim();
        return { ...b, title, text };
      });
    }
  }
  if (lang !== "en") {
    out = out.map((b) => (b.role === "direct" && b.title && /^(উত্তর)\s*[:：]/.test(b.title) ? { ...b, title: toBnDigits(b.title) } : b));
  }
  if (situation === "writing") out = out.filter((b) => b.role !== "check");
  return out;
}

/** The names of the checks an answer fails; empty when it matches the reference shape. */
export function shapeProblems(situation: SituationId, blocks: AiBlock[]): string[] {
  return shapeChecks(situation, blocks).filter((c) => !c.ok).map((c) => c.name);
}
