/**
 * One chapter's place on the student's path: learn it, practise it, then complete it.
 *
 * The Learning Library, a subject page and a chapter page all read the same state from here, so "next chapter",
 * "ready to complete" and the progress count always agree. Completion itself is still verified on the server
 * (C_chapter_completion: opened, at least 5 graded answers, estimate at least 0.6); this mirrors that rule so the page
 * can say how far the student is, and the server stays the judge.
 */

export const NEED_ANSWERS = 5;
export const NEED_SCORE = 0.6;

export type ChapterState = "not_started" | "learning" | "practising" | "ready" | "done";

export type ChapterFacts = {
  opened: boolean;
  tutored?: boolean;
  attempts: number;
  correct: number;
  completed: boolean;
  questions: number;
};

/** The same smoothed estimate the server uses, without hint credit (the page can't see hints): (right + 1) / (n + 2). */
export const estimateOf = (correct: number, attempts: number) => (correct + 1) / (attempts + 2);

export function meetsCompletion(f: Pick<ChapterFacts, "attempts" | "correct">): boolean {
  return f.attempts >= NEED_ANSWERS && estimateOf(f.correct, f.attempts) >= NEED_SCORE;
}

export function chapterState(f: ChapterFacts): ChapterState {
  if (f.completed) return "done";
  if (f.attempts > 0) return meetsCompletion(f) ? "ready" : "practising";
  if (f.opened || f.tutored) return "learning";
  return "not_started";
}

/** How many more answers are needed, and whether the score is the thing holding completion back. */
export function completionGap(f: Pick<ChapterFacts, "attempts" | "correct">): { answersLeft: number; scoreLow: boolean } {
  const answersLeft = Math.max(0, NEED_ANSWERS - f.attempts);
  return { answersLeft, scoreLow: answersLeft === 0 && estimateOf(f.correct, f.attempts) < NEED_SCORE };
}

/** Progress through the three steps, 0 to 3, for a compact meter. */
export function stepsDone(f: ChapterFacts): number {
  const s = chapterState(f);
  return s === "done" ? 3 : s === "ready" ? 2 : s === "practising" ? 1 + Math.min(0.9, f.attempts / NEED_ANSWERS) : s === "learning" ? 1 : 0;
}

/**
 * The chapter to work on next, in book order: the one already under way (most recently touched when given) (so a started chapter is finished
 * before a new one begins), otherwise the first one not completed. Null when every chapter is complete.
 */
export function nextChapter<T extends { id: string }>(chapters: T[], facts: (c: T) => ChapterFacts, lastTouched?: (c: T) => string): T | null {
  const states = chapters.map((c) => chapterState(facts(c)));
  const busy = chapters.filter((_, i) => states[i] === "ready" || states[i] === "practising" || states[i] === "learning");
  // Several under way: the one touched most recently (ties keep book order), so it matches "continue where you left off".
  if (busy.length) return lastTouched ? busy.reduce((a, b) => (lastTouched(b) > lastTouched(a) ? b : a)) : busy[0];
  const fresh = states.findIndex((s) => s !== "done");
  return fresh >= 0 ? chapters[fresh] : null;
}
