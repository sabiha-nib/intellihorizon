// Retrieval evaluation harness (G16). Labelled queries come only from verified data: each reviewed learning outcome
// (objectives.review_status checked/teacher_reviewed, transcribed from the printed page) is a query whose correct answer
// is the chapter it belongs to. Measures chapter hit@1, hit@3 and MRR for the lexical retriever that runs today.
// Semantic/hybrid numbers are NOT produced here: no embeddings exist locally and none are fabricated. Once the index is
// built (an approved production write), run this with EVAL_MODE=hybrid against a staging copy to compare.
// Usage: DATABASE_URL=<local or staging> bun tests/retrieval-eval.ts [out.json]
import { writeFileSync } from "node:fs";
import { pgDatabase } from "../src/lib/db/pg-d1.server";
import { retrieve } from "../src/lib/curriculum/retrieval.server";
import { queryTerms } from "../src/lib/curriculum/text";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL required");
  process.exit(2);
}
const DB = pgDatabase(url) as never;
type Obj = {
  chapter_id: string;
  text: string;
  grade: number;
  medium: "bangla" | "english";
  subject_key: string;
  textbook_id: string;
};
const objs =
  (
    await (DB as { prepare: (s: string) => { all: <T>() => Promise<{ results: T[] }> } })
      .prepare(
        `SELECT o.chapter_id, o.text, t.grade, t.medium, t.subject_key, t.id AS textbook_id FROM objectives o JOIN chapters c ON c.id = o.chapter_id JOIN textbooks t ON t.id = c.textbook_id
    WHERE o.review_status IN ('checked','teacher_reviewed') ORDER BY o.chapter_id, o.position`,
      )
      .all<Obj>()
  ).results ?? [];
let h1 = 0,
  h3 = 0,
  rr = 0,
  none = 0;
const rows: { query: string; expected: string; got: (string | null)[] }[] = [];
for (const o of objs) {
  const terms = queryTerms(o.text);
  const r = await retrieve(
    DB,
    {
      grade: Number(o.grade),
      medium: o.medium,
      subjectKey: o.subject_key,
      textbookId: null,
      chapterId: null,
    },
    terms,
  );
  const got = r.excerpts.map((e) => (e.source.chapter as { id?: string } | null)?.id ?? null);
  const at = got.indexOf(o.chapter_id);
  if (at === 0) h1++;
  if (at >= 0 && at < 3) h3++;
  if (at >= 0) rr += 1 / (at + 1);
  if (!got.length) none++;
  rows.push({ query: o.text, expected: o.chapter_id, got });
}
const n = objs.length || 1;
const report = {
  mode: "lexical",
  source: "reviewed learning outcomes as queries; their chapter as the answer",
  queries: objs.length,
  hitAt1: h1 / n,
  hitAt3: h3 / n,
  mrr: rr / n,
  noResult: none,
  rows,
};
console.log(JSON.stringify({ ...report, rows: undefined }, null, 2));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(report, null, 2));
process.exit(0);
