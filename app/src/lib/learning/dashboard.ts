// Pure helpers for the student dashboard. No data is invented here: each function only reshapes real records.

/** Greeting by the student's local hour (the browser's clock). */
export function greetingFor(hour: number, lang: "en" | "bn"): string {
  const en = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const bn = hour < 5 ? "শুভ সন্ধ্যা" : hour < 12 ? "শুভ সকাল" : hour < 17 ? "শুভ অপরাহ্ন" : "শুভ সন্ধ্যা";
  return lang === "bn" ? bn : en;
}

/** Whole-number percentage, 0 when there is nothing to divide by, never above 100. */
export function percent(part: number, whole: number): number {
  if (!whole || whole <= 0 || !Number.isFinite(part)) return 0;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}

/** "today", "yesterday", "3 days ago" or a date, relative to the student's local day (YYYY-MM-DD). */
export function relativeDay(at: string, today: string, lang: "en" | "bn"): string {
  // Bangladesh local day of the timestamp (UTC+6, no daylight saving), matching learningDays().
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return "";
  const local = new Date(t + 6 * 3600_000).toISOString().slice(0, 10);
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${local}T00:00:00Z`)) / 86_400_000);
  const bn = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
  if (diff <= 0) return lang === "bn" ? "আজ" : "today";
  if (diff === 1) return lang === "bn" ? "গতকাল" : "yesterday";
  if (diff < 7) return lang === "bn" ? `${bn(diff)} দিন আগে` : `${diff} days ago`;
  return new Date(`${local}T12:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * Percent-correct of recent assessments, oldest first, for a small trend line. Returns null with fewer than three
 * results: one or two scores are not a trend.
 */
export function assessmentTrend(rows: { answered: number; correct: number }[]): number[] | null {
  const usable = rows.filter((r) => r.answered > 0);
  if (usable.length < 3) return null;
  return usable.map((r) => percent(r.correct, r.answered)).reverse();
}
