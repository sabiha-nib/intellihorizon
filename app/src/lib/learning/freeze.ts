import { streakInfo } from "./rules";

/**
 * Streak freezes. A freeze covers one day you miss, so the streak survives it (the day doesn't add to the count).
 *
 * - You hold at most MAX_FREEZES. Everyone starts with one (the welcome freeze).
 * - You earn one for every EARN_EVERY learning days in your current streak (7, 14, 21, ...). A freeze earned while
 *   your slots are full waits and drops in as soon as a slot is free, as long as that streak lasts.
 * - Freezes are used automatically, one for each missed day, but only when they can save the streak: if you miss
 *   more days than you hold, the streak ends and your freezes are kept for next time (nothing is wasted).
 * - Today is never frozen: there's still time to learn today.
 *
 * Stored as rows in user_achievements with the reserved "freeze:" prefix (unique per user and id), so a freeze is
 * never used twice for the same day or earned twice for the same milestone. XP totals don't change.
 */

export const MAX_FREEZES = 2;
export const EARN_EVERY = 7;

const dayMs = 86_400_000;
const toDay = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Freezes held now: earned minus used, kept within 0..MAX_FREEZES. */
export function freezesHeld(earned: number, used: number): number {
  return Math.max(0, Math.min(MAX_FREEZES, earned - used));
}

/**
 * The missed days to cover now: every day between the last learning (or frozen) day and today, if there is a
 * streak to save and enough freezes for all of them. Otherwise none.
 */
export function planFreezes(days: string[], frozen: string[], today: string, held: number): string[] {
  if (held <= 0) return [];
  const learned = days.filter((d) => d < today);
  if (!learned.length) return [];
  const covered = [...learned, ...frozen.filter((d) => d < today)].sort();
  const last = covered[covered.length - 1];
  const gap: string[] = [];
  for (let t = toDay(last) + dayMs; t < toDay(today); t += dayMs) gap.push(iso(t));
  if (!gap.length || gap.length > held) return [];
  // There must be a live streak at the last covered day (a learning day at its end, not only old frozen days).
  if (streakInfo(learned, last, frozen).current === 0) return [];
  return gap;
}

/** Milestone refs to award now, for the current streak: one per EARN_EVERY learning days, while slots are free. */
export function freezesToEarn(days: string[], frozen: string[], today: string, held: number, have: ReadonlySet<string>): string[] {
  const s = streakInfo(days, today, frozen);
  if (!s.start) return [];
  const out: string[] = [];
  for (let k = 1; k <= Math.floor(s.current / EARN_EVERY) && held + out.length < MAX_FREEZES; k++) {
    const ref = `streak:${s.start}:${k}`;
    if (!have.has(ref)) out.push(ref);
  }
  return out;
}

/** Learning days to go until the next freeze is earned (0 when the slots are full and none can be earned). */
export function nextFreezeIn(current: number, held: number): number {
  if (held >= MAX_FREEZES) return 0;
  return EARN_EVERY - (current % EARN_EVERY);
}

/**
 * Before freezes, one missed day in every 7 learning days was forgiven automatically. The days that rule bridged
 * are kept as frozen (at no cost), so no one's streak or best streak drops when freezes arrive.
 */
export function legacyRestDays(days: string[]): string[] {
  const sorted = [...new Set(days)].sort();
  const out = new Set<string>();
  let prev: number | null = null,
    credit = 1,
    since = 0;
  for (const d of sorted) {
    const t = toDay(d);
    const gap = prev === null ? 0 : Math.round((t - prev) / dayMs);
    if (prev === null || gap > 2 || (gap === 2 && credit === 0)) {
      credit = 1;
      since = 1;
    } else {
      if (gap === 2) {
        out.add(iso(prev + dayMs));
        credit = 0;
        since = 0;
      }
      since++;
      if (since >= 7) credit = 1;
    }
    prev = t;
  }
  return [...out].sort();
}
