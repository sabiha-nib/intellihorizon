// Leagues: six tiers along the day, from dawn to starlight. A student's tier comes only from their own total XP,
// and XP comes only from learning (see rules.ts), so a tier can't be farmed by tapping. Tiers never go down.
export type LeagueId = "dawn" | "sunrise" | "daylight" | "sky" | "twilight" | "starlight";
export type League = { id: LeagueId; at: number; en: string; bn: string; color: string; deep: string };

export const LEAGUES: readonly League[] = [
  { id: "dawn", at: 0, en: "Dawn", bn: "ভোর", color: "#f9a8d4", deep: "#191d23" },
  { id: "sunrise", at: 100, en: "Sunrise", bn: "সূর্যোদয়", color: "#ff8b6b", deep: "#b23a1a" },
  { id: "daylight", at: 300, en: "Daylight", bn: "দিনের আলো", color: "#ffc94d", deep: "#8a5a00" },
  { id: "sky", at: 700, en: "Open Sky", bn: "খোলা আকাশ", color: "#6cb4ff", deep: "#1d5f9e" },
  { id: "twilight", at: 1500, en: "Twilight", bn: "গোধূলি", color: "#a693f6", deep: "#5b3fc4" },
  { id: "starlight", at: 3000, en: "Starlight", bn: "তারার আলো", color: "#52c79b", deep: "#17694a" },
];

export function leagueFor(xp: number) {
  const safe = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  let i = 0;
  while (i + 1 < LEAGUES.length && safe >= LEAGUES[i + 1].at) i++;
  const next = LEAGUES[i + 1] ?? null;
  return {
    index: i,
    league: LEAGUES[i],
    next,
    xp: safe,
    toNext: next ? next.at - safe : 0,
    progress: next ? (safe - LEAGUES[i].at) / (next.at - LEAGUES[i].at) : 1,
  };
}
