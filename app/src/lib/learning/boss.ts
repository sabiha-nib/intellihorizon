/**
 * Boss Battles: every chapter has a candy monster. Questions come from that chapter; each right answer is a hit,
 * each wrong answer costs one of three hearts.
 *
 * - A battle is a chapter quiz set of hp + 2 questions, so the student can afford two mistakes: a third ends it.
 *   The boss's hit points are the set's size minus two, so they are stored with the set and can't be changed.
 * - The outcome is replayed on the server from the attempts in the order they were recorded, so it can't be
 *   claimed from the browser. Every answer is graded like any quiz answer and earns the usual XP.
 */

export const BOSS_HEARTS = 3;
export const BOSS_MIN_HP = 3;
export const BOSS_MAX_HP = 8;

/** Questions to pick for a battle, given how many the chapter has (0 when it has too few for a boss). */
export function bossSize(available: number): number {
  const hp = Math.min(BOSS_MAX_HP, available - (BOSS_HEARTS - 1));
  return hp >= BOSS_MIN_HP ? hp + BOSS_HEARTS - 1 : 0;
}
export const bossHp = (setSize: number) => setSize - (BOSS_HEARTS - 1);

/** Replay a battle: hits and hearts after each answer, stopping when the boss falls or the hearts run out. */
export function bossOutcome(results: (boolean | number)[], hp: number) {
  let hits = 0;
  let hearts = BOSS_HEARTS;
  let counted = 0;
  for (const r of results) {
    if (hits >= hp || hearts <= 0) break;
    counted++;
    if (r) hits++;
    else hearts--;
  }
  return { hits, hearts, counted, won: hits >= hp, over: hits >= hp || hearts <= 0 };
}

/** Stars for a win: three with no mistakes, two with one, one with two. */
export const bossStars = (o: { won: boolean; hearts: number }) => (o.won ? Math.max(1, o.hearts) : 0);

const NAMES = [
  { en: "Gummy Golem", bn: "গামি গোলেম" },
  { en: "Toffee Troll", bn: "টফি ট্রল" },
  { en: "Marshmallow Minotaur", bn: "মার্শমেলো মিনোটর" },
  { en: "Licorice Lizard", bn: "লিকোরিস টিকটিকি" },
  { en: "Caramel Kraken", bn: "ক্যারামেল ক্র্যাকেন" },
  { en: "Jellybean Giant", bn: "জেলিবিন দানব" },
  { en: "Bubblegum Bat", bn: "বাবলগাম বাদুড়" },
  { en: "Fudge Dragon", bn: "ফাজ ড্রাগন" },
] as const;

/** A chapter's boss: the same name, look and colour every time (from the chapter id). */
export function bossFor(chapterId: string) {
  let h = 2166136261; // FNV-1a, then a final mix so similar ids still spread out
  for (const ch of chapterId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return { ...NAMES[h % NAMES.length], look: h % NAMES.length, hue: (h >>> 4) % 6 };
}

export type BossBattle = { chapterId: string; won: boolean; stars: number; at: string };

/** Per chapter: wins, best stars and the first win's time. */
export function bossRecords(battles: BossBattle[]) {
  const by = new Map<string, { wins: number; tries: number; stars: number; firstWin: string | null }>();
  for (const b of [...battles].sort((a, z) => a.at.localeCompare(z.at))) {
    const r = by.get(b.chapterId) ?? { wins: 0, tries: 0, stars: 0, firstWin: null };
    r.tries++;
    if (b.won) {
      r.wins++;
      r.stars = Math.max(r.stars, b.stars);
      r.firstWin ??= b.at;
    }
    by.set(b.chapterId, r);
  }
  return by;
}
