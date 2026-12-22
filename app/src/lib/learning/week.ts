/** "My week in sweets": XP for each of the last seven learning days, and last week's total to compare with. */
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function weekSweets(rows: { day: string; xp: number }[], today: string) {
  const by = new Map(rows.map((r) => [r.day, Number(r.xp) || 0]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = shift(today, i - 6);
    return { day, xp: by.get(day) ?? 0 };
  });
  const lastWeek = Array.from({ length: 7 }, (_, i) => by.get(shift(today, i - 13)) ?? 0).reduce((a, b) => a + b, 0);
  const total = days.reduce((a, d) => a + d.xp, 0);
  const best = days.reduce<{ day: string; xp: number } | null>((b, d) => (d.xp > 0 && (!b || d.xp > b.xp) ? d : b), null);
  return { days, total, lastWeek, best, activeDays: days.filter((d) => d.xp > 0).length, max: Math.max(1, ...days.map((d) => d.xp)) };
}
