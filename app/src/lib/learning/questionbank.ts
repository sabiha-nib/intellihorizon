// Question-bank quality helpers: duplicate detection and version snapshots. Pure, so the rules are unit-tested.
import { asciiDigits } from "./rules";

/** Prompt text reduced to what makes two questions the same: case, digits, spacing and punctuation don't count. */
export function normalizePrompt(s: string): string {
  return asciiDigits(s.normalize("NFC").toLowerCase())
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Character-trigram Jaccard similarity, so it works the same for Bangla and English text. */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const t = ` ${normalizePrompt(s)} `;
    const g = new Set<string>();
    for (let i = 0; i + 3 <= t.length; i++) g.add(t.slice(i, i + 3));
    return g;
  };
  const A = grams(a), B = grams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export type DupCandidate = { id: string; chapterId: string; prompt: string; answer: string; options: string | null };
export type Duplicates = { exact: string[]; similar: { id: string; score: number }[] };

/**
 * Other questions in the same chapter that are the same question (same normalised prompt and same answer) or very
 * close to it (similarity >= 0.8). Exact duplicates block publishing; close ones are shown to the reviewer.
 */
export function findDuplicates(q: DupCandidate, others: DupCandidate[], threshold = 0.8): Duplicates {
  const exact: string[] = [];
  const similar: { id: string; score: number }[] = [];
  const np = normalizePrompt(q.prompt);
  for (const o of others) {
    if (o.id === q.id || o.chapterId !== q.chapterId) continue;
    if (normalizePrompt(o.prompt) === np && o.answer.trim() === q.answer.trim() && (o.options ?? "") === (q.options ?? "")) { exact.push(o.id); continue; }
    const s = similarity(q.prompt, o.prompt);
    if (s >= threshold) similar.push({ id: o.id, score: Math.round(s * 100) / 100 });
  }
  return { exact, similar: similar.sort((a, b) => b.score - a.score).slice(0, 5) };
}

/** The fields kept in each version snapshot: everything that changes what a student sees or how they are marked. */
export const VERSION_FIELDS = ["chapter_id", "topic_id", "type", "answer_kind", "prompt", "options", "answer", "tolerance", "explanation", "hint", "source", "source_page", "bloom", "difficulty", "language", "status", "review_status", "provenance"] as const;
export function snapshot(row: Record<string, unknown>): string {
  return JSON.stringify(Object.fromEntries(VERSION_FIELDS.map((k) => [k, row[k] ?? null])));
}
