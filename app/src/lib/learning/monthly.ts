/**
 * Monthly challenges: learn on MONTH_GOAL different days in a calendar month to win that month's candy badge.
 * Built only from the student's real learning days (Dhaka time), so nothing is stored and nothing can be bought.
 * Each month has its own badge; months the student was around for but didn't finish stay locked in the collection.
 */

export const MONTH_GOAL = 15;

const daysInMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export type MonthChallenge = { month: string; done: number; goal: number; earned: boolean; earnedOn: string | null };

/** One month's challenge: learning days so far, and the day the goal was reached (if it was). */
export function monthChallenge(days: string[], month: string): MonthChallenge {
  const inMonth = [...new Set(days.filter((d) => d.startsWith(month + "-")))].sort();
  return { month, done: inMonth.length, goal: MONTH_GOAL, earned: inMonth.length >= MONTH_GOAL, earnedOn: inMonth[MONTH_GOAL - 1] ?? null };
}

/**
 * This month's challenge (with days left, and whether the goal can still be reached), and every month from the
 * first learning month to now, newest first.
 */
export function monthlyChallenges(days: string[], today: string) {
  const now = today.slice(0, 7);
  const current = monthChallenge(days, now);
  const daysLeft = daysInMonth(now) - Number(today.slice(8, 10)) + 1; // including today
  const learnedToday = days.includes(today);
  // Days that can still count: today (if not learned yet) and every day after it.
  const reachable = current.earned || current.done + daysLeft - (learnedToday ? 1 : 0) >= MONTH_GOAL;
  const first = [...days].sort()[0]?.slice(0, 7) ?? now;
  const months: string[] = [];
  for (let [y, m] = now.split("-").map(Number); `${y}-${String(m).padStart(2, "0")}` >= first; m === 1 ? ((m = 12), y--) : m--)
    months.push(`${y}-${String(m).padStart(2, "0")}`);
  return {
    current: { ...current, daysLeft, reachable },
    collection: months.map((mo) => monthChallenge(days, mo)),
    earnedCount: months.filter((mo) => monthChallenge(days, mo).earned).length,
  };
}
