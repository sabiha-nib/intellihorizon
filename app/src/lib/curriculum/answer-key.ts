// Answer-key sections printed at the back of some NCTB books ("উত্তরমালা", "অনুশীলনীর উত্তর", "Answer key").
// The registry imported them as if they were chapters, so they appeared in the Learning Library as a last "chapter"
// that only lists answers. They are not chapters of the syllabus: students never see them as a chapter, they never
// count towards syllabus completion, and nothing recommends them. The rows stay in the database (passages on those
// pages remain available as evidence to the tutor and to reviewers); only the student-facing chapter lists skip them.

export const ANSWER_KEY_TITLES = ["উত্তরমালা", "অনুশীলনীর উত্তর", "answer key", "answers"] as const;

const norm = (s: string) => s.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");

export function isAnswerKeyTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  return (ANSWER_KEY_TITLES as readonly string[]).includes(norm(title));
}

/** SQL condition that keeps a chapter row only if it is a real syllabus chapter. `alias` is the chapters alias. */
export function realChapterSql(alias = "c"): string {
  const list = ANSWER_KEY_TITLES.map((t) => `'${t.replace(/'/g, "''")}'`).join(", ");
  return `lower(trim(${alias}.title)) NOT IN (${list})`;
}
