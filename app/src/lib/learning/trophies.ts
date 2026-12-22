/**
 * Trophy Shelf and Hall of Records. Trophies come from verified chapter completions (the server's completion check),
 * records from the student's own attempts and XP. Pure rules here; the server supplies the numbers.
 */
export type Tier = "none" | "bronze" | "silver" | "gold";

/** Bronze for the first completed chapter, silver at half the subject, gold when every chapter is complete. */
export function trophyTier(done: number, total: number): Tier {
  if (total <= 0 || done <= 0) return "none";
  if (done >= total) return "gold";
  if (done * 2 >= total) return "silver";
  return "bronze";
}

/** What the next tier needs, in chapters (null when gold or the subject has no chapters yet). */
export function nextTier(done: number, total: number): { tier: Tier; chapters: number } | null {
  const t = trophyTier(done, total);
  if (total <= 0 || t === "gold") return null;
  if (t === "none") return { tier: "bronze", chapters: 1 };
  if (t === "bronze") return { tier: "silver", chapters: Math.ceil(total / 2) - done };
  return { tier: "gold", chapters: total - done };
}

export type Records = { bestXpDay: number; mostAnswersDay: number; bestStreak: number; bestAccuracy: number };
export const RECORD_KEYS = ["bestXpDay", "mostAnswersDay", "bestStreak", "bestAccuracy"] as const;
/** The smallest number of answers in a day for that day's accuracy to count as a record. */
export const ACCURACY_MIN = 5;

/** Accuracy (0-100) of the best day with at least ACCURACY_MIN answers. */
export function bestAccuracy(days: { answered: number; correct: number }[]) {
  return days.filter((d) => d.answered >= ACCURACY_MIN).reduce((b, d) => Math.max(b, Math.round((d.correct / d.answered) * 100)), 0);
}

/** Records beaten since this device last looked (nothing on the first look). */
export function beatenRecords(prev: Records | null, now: Records) {
  if (!prev) return [] as (typeof RECORD_KEYS)[number][];
  return RECORD_KEYS.filter((k) => now[k] > (prev[k] ?? 0) && (prev[k] ?? 0) > 0);
}
