/**
 * Reward moments: a level reached or a badge earned since this device last showed the student's progress.
 * Pure rules (no storage) so they are easy to test; the component keeps the "seen" snapshot per account.
 */
export type Seen = { level: number; badges: string[] };
export type Reward = { kind: "level"; level: number } | { kind: "badge"; id: string };

/** What is new in `now` compared with `prev`. Nothing on the first visit (prev null): there is nothing to compare. */
export function newRewards(prev: Seen | null, now: Seen): Reward[] {
  if (!prev) return [];
  const out: Reward[] = [];
  if (now.level > prev.level) out.push({ kind: "level", level: now.level });
  const had = new Set(prev.badges);
  for (const id of now.badges) if (!had.has(id)) out.push({ kind: "badge", id });
  return out;
}

/** The daily candy jar: today's XP against a fixed daily target, with a fill level from 0 to 1. */
export const JAR_TARGET = 50;
export function jarFill(xpToday: number, target = JAR_TARGET) {
  const xp = Math.max(0, Math.round(xpToday));
  return { xp, target, fill: Math.min(1, xp / target), full: xp >= target, left: Math.max(0, target - xp) };
}
