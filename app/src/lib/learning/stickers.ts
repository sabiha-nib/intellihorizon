/**
 * The Sticker Book: one candy sticker for every day the student learned, and a golden sticker for each streak
 * milestone reached. Everything comes from the student's real learning days (attempts, explanations, finished
 * sessions), so the book can't be filled without learning and needs nothing stored beyond that history.
 */

export const SHAPES = ["star", "heart", "lollipop", "donut", "gumdrop", "moon", "cloud", "flower"] as const;
export const FLAVOURS = ["pink", "butter", "mint", "sky", "lavender", "peach"] as const;
export type Shape = (typeof SHAPES)[number];
export type Flavour = (typeof FLAVOURS)[number];

export const MILESTONES = [3, 7, 14, 30, 60, 100] as const;

/** A small, stable hash of a day string, so a date always gives the same sticker. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function stickerFor(day: string): { day: string; shape: Shape; flavour: Flavour } {
  const h = hash(day);
  return { day, shape: SHAPES[h % SHAPES.length], flavour: FLAVOURS[Math.floor(h / SHAPES.length) % FLAVOURS.length] };
}

const nextDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Longest run of consecutive days, and each milestone with the day it was first reached. */
export function stickerBook(days: string[]) {
  const sorted = [...new Set(days)].sort();
  const reached = new Map<number, string>();
  let run = 0, best = 0, prev = "";
  for (const d of sorted) {
    run = prev && nextDay(prev) === d ? run + 1 : 1;
    prev = d;
    best = Math.max(best, run);
    for (const m of MILESTONES) if (run >= m && !reached.has(m)) reached.set(m, d);
  }
  const milestones = MILESTONES.map((n) => ({ n, day: reached.get(n) ?? null }));
  const next = MILESTONES.find((m) => !reached.has(m)) ?? null;
  return { stickers: sorted.map(stickerFor), milestones, best, next, collected: sorted.length + reached.size };
}
