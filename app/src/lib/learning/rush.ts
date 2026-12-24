/**
 * Candy Rush: a 60-second speed round of multiple-choice questions from the student's own book.
 *
 * - A round is an ordinary quick quiz set with a 60-second limit (quiz_sets.time_limit_sec = RUSH_SECONDS), so it
 *   needs nothing new stored. Every answer is graded on the server like any quiz answer and earns the usual XP.
 * - The score is the number of right answers the server recorded within the 60 seconds (plus a few seconds for
 *   the network), counted from the attempts themselves, so it can't be inflated from the browser.
 * - The personal best is the highest score of all the student's rounds.
 */

export const RUSH_SECONDS = 60;
export const RUSH_COUNT = 40;
/** Network allowance: an answer clicked at 0:59 still counts if the server records it a moment later. */
export const RUSH_LATENCY_SEC = 4;

export type RushAttempt = { correct: number | boolean; created_at: string };

/** Right and answered counts for one round, keeping only answers recorded inside the round's time. */
export function rushScore(startedAt: string, attempts: RushAttempt[]): { score: number; answered: number } {
  const end = Date.parse(startedAt) + (RUSH_SECONDS + RUSH_LATENCY_SEC) * 1000;
  const inTime = attempts.filter((a) => Date.parse(a.created_at) <= end);
  return { score: inTime.filter((a) => !!Number(a.correct)).length, answered: inTime.length };
}

export type RushPlay = { id: string; startedAt: string; score: number; answered: number };

/** Best score, rounds played and the latest rounds (newest first). `exclude` leaves one round out (the one just played). */
export function rushSummary(plays: RushPlay[], exclude?: string) {
  const others = plays.filter((p) => p.id !== exclude);
  const best = others.reduce((m, p) => Math.max(m, p.score), 0);
  const recent = [...plays].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 8);
  return { best, plays: plays.length, recent };
}

/** A candy title for a score, so every round lands somewhere fun. */
export const RUSH_TITLES = [
  { min: 0, en: "Sugar cube", bn: "চিনির দানা" },
  { min: 5, en: "Lollipop", bn: "ললিপপ" },
  { min: 10, en: "Gumdrop gale", bn: "গামড্রপ ঝড়" },
  { min: 15, en: "Candy comet", bn: "ক্যান্ডি ধূমকেতু" },
  { min: 20, en: "Sugar storm", bn: "চিনির তুফান" },
] as const;

export function rushTitle(score: number) {
  return [...RUSH_TITLES].reverse().find((t) => score >= t.min) ?? RUSH_TITLES[0];
}

/** Right answers in a row, ending at the latest answer (shown as a combo while playing). */
export function rushCombo(results: boolean[]): number {
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i]; i--) n++;
  return n;
}

/* Candy Duels: a friend plays the very same questions as one of your rounds and tries to beat your score. */
export const DUEL_PREFIX = "duel:";
/** A duel round is marked with the round it answers, in quiz_sets.day (which only Daily Five otherwise reads). */
export const duelMark = (roundId: string) => `${DUEL_PREFIX}${roundId}`;
export const duelOrigin = (day: string | null | undefined) => (day && day.startsWith(DUEL_PREFIX) ? day.slice(DUEL_PREFIX.length) : null);
/** A duel needs enough of the round's questions still in the friend's question bank to be fair. */
export const DUEL_MIN_QUESTIONS = 10;
export type DuelOutcome = "win" | "lose" | "tie";
export const duelOutcome = (mine: number, theirs: number): DuelOutcome => (mine > theirs ? "win" : mine < theirs ? "lose" : "tie");
/** Wins, losses and ties over a list of duels, from the student's side. */
export function duelRecord(duels: { outcome: DuelOutcome }[]) {
  return {
    wins: duels.filter((d) => d.outcome === "win").length,
    losses: duels.filter((d) => d.outcome === "lose").length,
    ties: duels.filter((d) => d.outcome === "tie").length,
  };
}
