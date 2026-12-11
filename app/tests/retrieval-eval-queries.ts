// Retrieval evaluation with student-style queries (launch brief 3.3): Bangla, English, Banglish, misspelt Banglish and
// paraphrases, against the real Class 7 Science text (unreviewed OCR) loaded into a LOCAL database. The expected chapter
// is not hand-labelled: it is the chapter whose pages contain the concept's Bangla term most often (computed from the
// book). Runs the same lexical steps the tutor runs before any model call (direct search, Banglish -> Bangla terms,
// glossary rewrite). The model "understanding" step and semantic search are not included (no model, no index locally).
// Usage: DATABASE_URL=<local> bun tests/retrieval-eval-queries.ts [out.json]
import { writeFileSync } from "node:fs";
import { pgDatabase } from "../src/lib/db/pg-d1.server";
import { retrieve, type Scope } from "../src/lib/curriculum/retrieval.server";
import { queryTerms } from "../src/lib/curriculum/text";
import { banglishTerms } from "../src/lib/tutor/banglish";
import { detectLanguage } from "../src/lib/tutor/language";
import { rewriteToBangla } from "../src/lib/curriculum/glossary";

const DB = pgDatabase(process.env.DATABASE_URL!) as never as Parameters<typeof retrieve>[0];
type Q = { form: string; q: string };
const SET: { term: string; queries: Q[] }[] = [
  { term: "সৌরজগ", queries: [{ form: "bangla", q: "সৌরজগৎ কী?" }, { form: "english", q: "What is the solar system?" }, { form: "banglish", q: "Pluto ke keno ekhon ar sourojogoter sodossho dhora hoy na?" }, { form: "misspelt", q: "sorjogot ki jinish" }, { form: "paraphrase", q: "Surjo ke ghire ja ja ghore segulo ki?" }] },
  { term: "সালোকসংশ্লেষণ", queries: [{ form: "bangla", q: "সালোকসংশ্লেষণ কীভাবে ঘটে?" }, { form: "english", q: "How does photosynthesis happen?" }, { form: "banglish", q: "Photosynthesis ki?" }, { form: "misspelt", q: "salok songsleshon ki" }, { form: "paraphrase", q: "Gach kivabe nijer khabar toiri kore?" }] },
  { term: "শ্বসন", queries: [{ form: "bangla", q: "শ্বসন কী?" }, { form: "english", q: "What is respiration?" }, { form: "banglish", q: "Shoshon ki?" }, { form: "misspelt", q: "swason process bujhao" }, { form: "paraphrase", q: "Khaddo theke shokti kivabe pay?" }] },
  { term: "তাপমাত্রা", queries: [{ form: "bangla", q: "তাপ ও তাপমাত্রার পার্থক্য কী?" }, { form: "english", q: "Difference between heat and temperature" }, { form: "banglish", q: "Tap ar tapmatra er difference ki?" }, { form: "misspelt", q: "tapmatra mapar jontro" }] },
  { term: "চুম্বক", queries: [{ form: "bangla", q: "চুম্বকের ধর্ম কী?" }, { form: "english", q: "Properties of a magnet" }, { form: "banglish", q: "Chumbok er dhormo ki?" }, { form: "misspelt", q: "chumbak kivabe kaj kore" }] },
  { term: "দূষণ", queries: [{ form: "bangla", q: "পানি দূষণের কারণ কী?" }, { form: "english", q: "What causes water pollution?" }, { form: "banglish", q: "Pani dushon keno hoy?" }, { form: "misspelt", q: "dusan er karon" }] },
  { term: "জলবায়ু", queries: [{ form: "bangla", q: "জলবায়ু পরিবর্তন কেন হয়?" }, { form: "english", q: "Why does climate change happen?" }, { form: "banglish", q: "Jolobayu poriborton keno hoy?" }] },
  { term: "শব্দ", queries: [{ form: "bangla", q: "শব্দ কীভাবে সৃষ্টি হয়?" }, { form: "english", q: "How is sound produced?" }, { form: "banglish", q: "Shobdo kivabe toiri hoy?" }] },
];
const BOOK = (await (DB as unknown as { prepare: (s: string) => { first: <T>() => Promise<T> } }).prepare("SELECT id FROM textbooks WHERE grade = 7 AND medium = 'bangla' AND subject_key = 'science'").first<{ id: string }>()).id;
const scope: Scope = { grade: 7, medium: "bangla", subjectKey: "science", textbookId: null, chapterId: null };
const gold = async (term: string) => (await (DB as unknown as { prepare: (s: string) => { bind: (...a: unknown[]) => { first: <T>() => Promise<T> } } }).prepare(
  `SELECT c.position FROM passages p JOIN chapters c ON c.textbook_id = p.textbook_id AND p.page BETWEEN c.start_page AND c.end_page WHERE p.textbook_id = ? AND p.text LIKE ? GROUP BY c.position ORDER BY COUNT(*) DESC LIMIT 1`).bind(BOOK, `%${term}%`).first<{ position: number }>())?.position;

async function tutorLexical(q: string) {
  let terms = queryTerms(q);
  let r = await retrieve(DB, scope, terms);
  const lang = detectLanguage(q);
  if (lang.banglish) {
    const bt = banglishTerms(q);
    const gl = rewriteToBangla(bt.unknown.join(" "));
    const t2 = [...new Set([...bt.bangla, ...gl.terms].flatMap((x) => queryTerms(x)))];
    if (t2.length) { const r2 = await retrieve(DB, scope, t2); if (r2.excerpts.length && (!r.excerpts.length || r2.bestCoverage >= r.bestCoverage)) { r = r2; terms = t2; } }
  }
  if (!r.excerpts.length) {
    const rw = rewriteToBangla(q);
    if (rw.terms.length) { const t2 = [...new Set(rw.terms.flatMap((x) => queryTerms(x)))]; const r2 = await retrieve(DB, scope, t2); if (r2.excerpts.length) r = r2; }
  }
  return r.excerpts.map((e) => (e.source.chapter as { position?: number } | null)?.position ?? null);
}

const rows: { form: string; q: string; gold: number | undefined; got: (number | null)[]; rank: number }[] = [];
for (const c of SET) {
  const g = await gold(c.term);
  for (const x of c.queries) { const got = await tutorLexical(x.q); rows.push({ ...x, gold: g, got, rank: g === undefined ? -1 : got.map(Number).indexOf(Number(g)) }); }
}
const by = (f: string | null) => { const r = rows.filter((x) => !f || x.form === f); const n = r.length || 1; return { n: r.length, hit1: +(r.filter((x) => x.rank === 0).length / n).toFixed(2), hit3: +(r.filter((x) => x.rank >= 0 && x.rank < 3).length / n).toFixed(2), noResult: r.filter((x) => !x.got.length).length }; };
const report = { corpus: "Class 7 Science (Bangla medium), real OCR, unreviewed; local DB", method: "tutor lexical steps, no model, no embeddings", overall: by(null), bangla: by("bangla"), english: by("english"), banglish: by("banglish"), misspelt: by("misspelt"), paraphrase: by("paraphrase"), misses: rows.filter((x) => x.rank !== 0).map((x) => `${x.form}: ${x.q} -> gold ${x.gold}, got ${x.got.slice(0, 3).join(",") || "nothing"}`) };
console.log(JSON.stringify(report, null, 2));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ ...report, rows }, null, 2));
process.exit(0);
