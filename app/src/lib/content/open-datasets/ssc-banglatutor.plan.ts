// Pure planning for the SSC-BanglaTutor import (unit-tested): which rows become draft questions, which chapter each
// belongs to, and the SQL. A row is held back, with a reason, whenever any part of it can't be used safely.
import { createHash } from "node:crypto";

export const DATASET = {
  id: "krn9bzypsn",
  version: 2,
  name: "SSC-BanglaTutor: A Curriculum-Aligned Bengali Dataset for Intelligent Tutoring Systems",
  doi: "10.17632/krn9bzypsn.2",
  url: "https://data.mendeley.com/datasets/krn9bzypsn/2",
  licence: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
  changes: "Filtered, de-duplicated, assigned to NCTB Class 9-10 chapters, answer options re-lettered ক-ঘ; entered as drafts for teacher review.",
} as const;

export type Subject = "physics" | "chemistry" | "biology";
export type RawItem = Record<string, unknown> & { _subject: Subject; _line: number };

/** Keywords (Bangla and the dataset's English topic tags) for each chapter of the NCTB Class 9-10 science books, by position. */
export const CHAPTER_KEYWORDS: Record<Subject, string[][]> = {
  physics: [
    ["ভৌত রাশি", "একক", "মাত্রা", "পরিমাপ", "ত্রুটি", "স্লাইড ক্যালিপার্স", "স্ক্রু গজ", "ভার্নিয়ার", "লঘিষ্ঠ গণন", "পদার্থবিজ্ঞানের", "unit", "si units", "prefixes", "instruments", "error analysis", "measurement", "fundamental concepts"],
    ["বেগ", "দ্রুতি", "ত্বরণ", "সরণ", "দূরত্ব", "গতির সমীকরণ", "পড়ন্ত বস্তু", "স্কেলার", "ভেক্টর", "kinematics", "velocity", "acceleration", "free fall", "vector", "scalar quantity", "vector quantity", "distance", "motion"],
    ["নিউটন", "জড়তা", "ভরবেগ", "ঘর্ষণ", "সংঘর্ষ", "বলের", "force", "momentum", "inertia", "friction", "newton's laws"],
    ["কাজ", "ক্ষমতা", "গতিশক্তি", "বিভবশক্তি", "কর্মদক্ষতা", "শক্তির রূপান্তর", "নবায়নযোগ্য", "জুল", "ওয়াট", "work", "power", "energy", "kinetic energy", "potential energy", "efficiency"],
    ["চাপ", "ঘনত্ব", "প্লবতা", "আর্কিমিডিস", "প্যাসকেল", "বায়ুমণ্ডলীয়", "স্থিতিস্থাপক", "বয়েল", "pressure", "density", "buoyancy", "gas laws", "kinetic theory", "properties of gases", "elasticity"],
    ["তাপমাত্রা", "প্রসারণ", "আপেক্ষিক তাপ", "বিশিষ্ট তাপ", "সুপ্ত তাপ", "গলনাঙ্ক", "স্ফুটনাঙ্ক", "বাষ্পীভবন", "থার্মোমিটার", "তাপধারণ", "temperature", "latent heat", "specific heat", "thermal expansion", "thermodynamics", "thermometer"],
    ["তরঙ্গ", "শব্দ", "কম্পাঙ্ক", "কম্পাংক", "কম্পাংগতা", "পর্যায়কাল", "বিস্তার", "প্রতিধ্বনি", "তরঙ্গদৈর্ঘ্য", "আল্ট্রাসোনিক", "wave", "sound", "frequency", "echo", "oscillation"],
    ["প্রতিফলন", "দর্পণ", "প্রতিচ্ছবি", "প্রতিবিম্ব", "বক্রতার কেন্দ্র", "ফোকাস দূরত্ব", "reflection", "mirror"],
    ["প্রতিসরণ", "প্রতিসরাঙ্ক", "লেন্স", "পূর্ণ অভ্যন্তরীণ", "অপটিক্যাল ফাইবার", "দৃষ্টি", "চোখ", "refraction", "lens", "refractive index"],
    ["স্থির বিদ্যুৎ", "আধান", "চার্জ", "কুলম্ব", "তড়িৎক্ষেত্র", "তড়িৎবীক্ষণ", "বজ্রপাত", "electrostatics", "charge", "coulomb", "electric field"],
    ["তড়িৎপ্রবাহ", "বিদ্যুৎ প্রবাহ", "রোধ", "ওহম", "বিভব পার্থক্য", "অ্যাম্পিয়ার", "ভোল্ট", "বর্তনী", "সিরিজ", "সমান্তরাল", "কিলোওয়াট-ঘণ্টা", "current", "resistance", "ohm", "circuit", "voltage"],
    ["চৌম্বক", "তড়িৎচুম্বক", "মোটর", "জেনারেটর", "ট্রান্সফরমার", "সলিনয়েড", "তড়িৎচুম্বকীয় আবেশ", "magnetic effect of electric current", "magnetism", "electromagnet", "transformer", "generator", "motor"],
    ["তেজস্ক্রিয়", "আলফা", "বিটা", "গামা", "অর্ধায়ু", "ইলেকট্রনিক্স", "ইলেকট্রনিকস", "ডায়োড", "ট্রানজিস্টর", "অর্ধপরিবাহী", "লজিক গেট", "এক্স-রে", "modern physics and electronics", "radioactivity", "semiconductor", "electronics"],
  ],
  chemistry: [
    ["রসায়ন কী", "রসায়নের", "রসায়নের ধারণা", "গবেষণা", "অনুসন্ধান", "সতর্কতা সংকেত", "ল্যাবরেটরি", "safety", "scientific method", "definition of chemistry", "basics", "definition"],
    ["পদার্থের অবস্থা", "কঠিন", "তরল", "ব্যাপন", "নিঃসরণ", "ঊর্ধ্বপাতন", "গতিতত্ত্ব", "states of matter", "diffusion", "sublimation"],
    ["পরমাণু", "ইলেকট্রন বিন্যাস", "প্রোটন", "নিউট্রন", "আইসোটোপ", "পারমাণবিক সংখ্যা", "ভরসংখ্যা", "শক্তিস্তর", "অরবিটাল", "রাদারফোর্ড", "বোর", "electron configuration", "atomic structure", "isotope"],
    ["পর্যায় সারণি", "পর্যায় সারণিতে", "গ্রুপ", "ব্লক", "s-ব্লক", "p-ব্লক", "d-ব্লক", "f-ব্লক", "এস-ব্লক", "পি-ব্লক", "ডি-ব্লক", "হ্যালোজেন", "নিষ্ক্রিয় গ্যাস", "নিষ্ক্রিয়গ্যাস", "নোবেল গ্যাস", "মেন্ডেলিফ", "periodic table"],
    ["বন্ধন", "আয়নিক", "সমযোজী", "যোজ্যতা", "পোলারিটি", "ধাতব বন্ধন", "covalent bond", "ionic bond", "valency", "polarity", "chemical stability", "chemical formula", "nomenclature"],
    ["মোল", "মোলারিটি", "অ্যাভোগেড্রো", "আণবিক ভর", "রাসায়নিক গণনা", "stp", "stoichiometry", "molarity", "chemical calculation"],
    ["বিক্রিয়া", "জারণ", "বিজারণ", "প্রভাবক", "সাম্যাবস্থা", "বিক্রিয়ার হার", "chemical reactions", "oxidation", "reduction", "catalyst"],
    ["তাপোৎপাদী", "তাপহারী", "বন্ধন শক্তি", "তড়িৎ বিশ্লেষণ", "তড়িৎকোষ", "ব্যাটারি", "জ্বালানি কোষ", "তড়িৎ রাসায়নিক", "electrolysis", "electrochemical", "enthalpy"],
    ["অম্ল", "এসিড", "ক্ষার", "ক্ষারক", "পিএইচ", "লবণ", "নির্দেশক", "সূচক", "প্রশমন", "ph", "acid", "base", "neutralization"],
    ["ধাতু", "আকরিক", "নিষ্কাশন", "সংকর ধাতু", "খনিজ", "অ্যামোনিয়া", "সালফিউরিক", "ক্যারেট", "refining", "ammonia", "metal", "ore", "alloy"],
    ["জীবাশ্ম", "পেট্রোলিয়াম", "প্রাকৃতিক গ্যাস", "কয়লা", "হাইড্রোকার্বন", "অ্যালকেন", "অ্যালকিন", "পলিমার", "fossil fuels", "hydrocarbons", "polymer"],
    ["আমাদের জীবনে", "দৈনন্দিন", "সাবান", "ডিটারজেন্ট", "প্রসাধনী", "ওষুধ", "পানি বিশুদ্ধ", "দূষণ", "chemistry in our daily life"],
  ],
  biology: [
    ["জীববিজ্ঞান", "শ্রেণিবিন্যাস", "দ্বিপদ নামকরণ", "জনক", "শাখা", "history of biology", "classification", "biodiversity"],
    ["কোষ", "কোষপ্রাচীর", "মাইটোকন্ড্রিয়া", "ক্লোরোপ্লাস্ট", "রাইবোজোম", "টিস্যু", "কলা", "প্লাস্টিড", "গলগি", "cell biology", "tissue", "anatomy", "plant biology"],
    ["মাইটোসিস", "মিয়োসিস", "কোষ বিভাজন", "ক্রোমোজোম", "cell division", "mitosis", "meiosis"],
    ["সালোকসংশ্লেষণ", "প্রকাশসংস্লেশন", "শ্বসন", "এটিপি", "গ্লাইকোলাইসিস", "ক্রেবস", "গাঁজন", "photosynthesis", "respiration", "fermentation", "cell metabolism", "atp", "cellular respiration", "metabolism", "biochemistry"],
    ["খাদ্য", "পুষ্টি", "ভিটামিন", "পরিপাক", "এনজাইম", "আমিষ", "শর্করা", "স্নেহ", "nutrition", "digestion", "diet", "gastroenterology"],
    ["পরিবহণ", "রক্ত", "হৃৎপিণ্ড", "ধমনি", "শিরা", "প্রস্বেদন", "অভিস্রবণ", "blood", "hematology", "circulation", "plant physiology"],
    ["ফুসফুস", "শ্বাসক্রিয়া", "শ্বাসনালী", "শ্বসনতন্ত্র", "গ্যাসীয় বিনিময়", "হাঁপানি", "যক্ষ্মা", "breathing", "lungs"],
    ["বৃক্ক", "কিডনি", "রেচন", "নেফ্রন", "মূত্র", "kidney", "excretion"],
    ["অস্থি", "কঙ্কাল", "সন্ধি", "পেশি", "চলন", "চলাচল", "তরুণাস্থি", "অস্থি সংখ্যা", "skeleton", "muscle"],
    ["হরমোন", "স্নায়ু", "মস্তিষ্ক", "নিউরন", "অন্তঃক্ষরা", "গ্রন্থি", "endocrinology", "nervous system", "hormone"],
    ["প্রজনন", "পরাগায়ন", "নিষেক", "ফুল", "ভ্রূণ", "অযৌন", "reproduction", "plant reproduction", "asexual reproduction", "human reproduction"],
    ["বংশগতি", "জিন", "ডিএনএ", "আরএনএ", "অভিব্যক্তি", "বিবর্তন", "মেন্ডেল", "প্রকরণ", "heredity of organisms and evolution", "genetics", "genetic variation", "evolution", "dna"],
    ["বাস্তুতন্ত্র", "খাদ্যশৃঙ্খল", "খাদ্যশিকল", "শক্তিপ্রবাহ", "জীববৈচিত্র্য", "পরিবেশ", "ecology", "food chain", "ecosystem", "energy flow", "environment", "conservation"],
    ["জীবপ্রযুক্তি", "টিস্যু কালচার", "জেনেটিক ইঞ্জিনিয়ারিং", "ট্রান্সজেনিক", "রিকম্বিনেন্ট", "genetic engineering", "tissue culture", "biotechnology", "microbiology"],
  ],
};

const norm = (s: string) => s.normalize("NFC").replace(/[\u200c\u200d]/g, "").replace(/\s+/g, " ").trim();
const key = (s: string) => norm(s).toLowerCase().replace(/[।?.!,;:'"“”‘’()\-–—]/g, "").replace(/\s+/g, " ").trim();
const str = (v: unknown) => (Array.isArray(v) ? (typeof v[0] === "string" ? v[0] : "") : typeof v === "string" ? v : "");
const hasBangla = (s: string) => /[\u0980-\u09FF]/.test(s);
export const LETTERS = ["ক", "খ", "গ", "ঘ"] as const;

/** Chapter position (1-based) by keyword score; null when nothing matches or two chapters tie. */
export function chapterFor(subject: Subject, text: string, tags: string[]): { position: number; score: number } | null {
  const t = norm(text).toLowerCase();
  const tagset = tags.map((x) => norm(x).toLowerCase());
  const scores = CHAPTER_KEYWORDS[subject].map((words) => words.reduce((s, w) => {
    const lw = w.toLowerCase();
    return s + (tagset.includes(lw) ? 3 : 0) + (t.includes(lw) ? 1 : 0) + (tagset.some((g) => g !== lw && g.includes(lw)) ? 1 : 0);
  }, 0));
  const best = Math.max(...scores);
  if (best <= 0 || scores.filter((s) => s === best).length > 1) return null;
  return { position: scores.indexOf(best) + 1, score: best };
}

const uuidFrom = (s: string) => { const h = createHash("sha256").update(s).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const sq = (s: string | null) => (s === null ? "NULL" : `'${s.replace(/'/g, "''")}'`);

export type Planned = { id: string; subject: Subject; chapter: number; prompt: string; options: { id: string; text: string }[]; answer: string; hint: string | null; difficulty: 1 | 2 | 3; line: number; tags: string[] };

/** The credit and history stored with every imported question (shown to students and reviewers). */
export function provenanceOf(q: Planned): string {
  return JSON.stringify({ origin: "open-dataset", dataset: DATASET.name, doi: DATASET.doi, url: DATASET.url, licence: DATASET.licence, licenceUrl: DATASET.licenceUrl, changes: DATASET.changes, line: q.line, subject: q.subject, topicTags: q.tags.slice(0, 4), chapterBy: "keyword match; check during review", checkedBy: "Not yet reviewed by a teacher" });
}

export function planItems(raw: RawItem[], createdAt: string) {
  const held: Record<string, number> = {};
  const hold = (why: string) => { held[why] = (held[why] ?? 0) + 1; };
  const seen = new Set<string>();
  const items: Planned[] = [];
  for (const r of raw) {
    const prompt = norm(str(r.Question ?? r.question));
    const answer = norm(str(r.ExactAnswer));
    const cands = (Array.isArray(r.Candidates_Answers) ? r.Candidates_Answers : []).filter((x): x is string => typeof x === "string").map(norm).filter(Boolean);
    const hints = (Array.isArray(r.Hints ?? r.hints) ? (r.Hints ?? r.hints) as unknown[] : []).filter((x): x is string => typeof x === "string").map(norm);
    const tags = (Array.isArray(r.TopicTags) ? r.TopicTags : []).filter((x): x is string => typeof x === "string");
    if (!prompt || !answer) { hold("missing question or answer"); continue; }
    if (!hasBangla(prompt)) { hold("question not in Bangla"); continue; }
    if ([...prompt].length > 400 || [...answer].length > 200) { hold("too long for a multiple-choice item"); continue; }
    // Options: the exact answer plus three different distractors from the dataset; never two options that read the same.
    const distractors: string[] = [];
    for (const c of cands) if (key(c) !== key(answer) && !distractors.some((d) => key(d) === key(c))) distractors.push(c);
    if (distractors.length < 3) { hold("fewer than three distinct wrong options"); continue; }
    if ([answer, ...distractors.slice(0, 3)].some((o) => [...o].length > 200)) { hold("option too long"); continue; }
    if (/সবগুলো|সবকটি|উপরের সব|কোনোটিই নয়|all of the above|none of the above/i.test([answer, ...distractors.slice(0, 3)].join(" "))) { hold("'all/none of the above' options change meaning when re-ordered"); continue; }
    const four = [answer, ...distractors.slice(0, 3)];
    // Text damaged in the dataset: control characters or LaTeX whose backslashes were eaten (\t of \times -> "imes").
    // eslint-disable-next-line no-control-regex -- looking for control characters is the point
    if (/[\u0000-\u001f]/.test(four.join("") + prompt) || /(^|[^\\a-z])(imes|ext\{|frac\{)/.test(four.join(" ") + " " + prompt)) { hold("damaged maths markup"); continue; }
    // Script that doesn't belong in a Bangla science item (e.g. Chinese characters left by machine translation).
    // eslint-disable-next-line no-misleading-character-class -- whole Unicode script ranges, combining marks included on purpose
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0600-\u06ff\u0900-\u0963\u0966-\u097f]/.test(four.join(" ") + prompt)) { hold("stray foreign script"); continue; }
    // Two options that are really the same answer (one contains the other) make the item ambiguous.
    const ks = four.map(key);
    if (ks.some((a, i) => ks.some((b, j) => i !== j && a.length >= 2 && b.includes(a)))) { hold("two options overlap"); continue; }
    const dup = `${r._subject}|${key(prompt)}|${key(answer)}`;
    if (seen.has(dup)) { hold("duplicate"); continue; }
    const ch = chapterFor(r._subject, `${prompt} ${answer} ${hints.join(" ")}`, tags);
    if (!ch) { hold("chapter unclear"); continue; }
    seen.add(dup);
    const id = uuidFrom(`${DATASET.doi}|${r._subject}|${key(prompt)}|${key(answer)}`);
    const pos = parseInt(id.slice(0, 2), 16) % 4; // a stable position for the right answer, spread across ক-ঘ
    const texts = distractors.slice(0, 3);
    texts.splice(pos, 0, answer);
    const conv = Array.isArray(r.Convergence) && r.Convergence[0] && typeof r.Convergence[0] === "object" ? (r.Convergence[0] as Record<string, number>) : {};
    const difficulty: 1 | 2 | 3 = (conv["Up to 1"] ?? 0) >= 0.5 ? 1 : (conv["Up to 2"] ?? 0) >= 0.6 ? 2 : 3;
    items.push({ id, subject: r._subject, chapter: ch.position, prompt, options: texts.map((t, i) => ({ id: LETTERS[i], text: t })), answer: LETTERS[pos], hint: hints[0] ?? null, difficulty, line: r._line, tags });
  }
  const sql = [
    "-- Draft multiple-choice questions from SSC-BanglaTutor (CC BY 4.0). Generated; do not edit by hand.",
    `-- Credit: ${DATASET.name}, Mendeley Data, v${DATASET.version}, doi:${DATASET.doi}, ${DATASET.licence} (${DATASET.licenceUrl}).`,
    `-- Changes: ${DATASET.changes}`,
    "-- Every row is a draft: nothing is shown to students until an admin reviews and publishes it.",
    ...items.map((q) => {
      const prov = provenanceOf(q);
      return `INSERT INTO questions (id, chapter_id, type, answer_kind, prompt, options, answer, hint, explanation, source, difficulty, language, status, review_status, provenance, created_at, updated_at) SELECT ${sq(q.id)}, c.id, 'mcq', 'choice', ${sq(q.prompt)}, ${sq(JSON.stringify(q.options))}, ${sq(q.answer)}, ${sq(q.hint)}, NULL, 'educerro_authored', ${q.difficulty}, 'bn', 'draft', 'draft', ${sq(prov)}, ${sq(createdAt)}, ${sq(createdAt)} FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE t.grade = 9 AND t.subject_key = '${q.subject}' AND c.position = ${q.chapter} ON CONFLICT (id) DO NOTHING;`;
    }),
  ].join("\n") + "\n";
  const perChapter: Record<string, number> = {};
  for (const q of items) perChapter[`${q.subject} ${q.chapter}`] = (perChapter[`${q.subject} ${q.chapter}`] ?? 0) + 1;
  return { items, sql, report: { rows: raw.length, drafts: items.length, held, perChapter } };
}
