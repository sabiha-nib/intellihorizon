// How trustworthy the textbook text behind an answer is, stated plainly. "checked" and "teacher_reviewed" passages were
// compared with the printed page by a person; "ocr" (and anything else) is machine-read text no person has reviewed.
export type Extraction = "checked" | "teacher_reviewed" | "ocr" | "text" | string;

export type SourceQuality = { total: number; reviewed: number; unreviewed: number; kind: "none" | "all_reviewed" | "all_unreviewed" | "mixed" };

export const isReviewed = (e: Extraction | null | undefined) => e === "checked" || e === "teacher_reviewed";

export function sourceQuality(sources: { extraction?: Extraction | null }[]): SourceQuality {
  const total = sources.length;
  const reviewed = sources.filter((s) => isReviewed(s.extraction)).length;
  const unreviewed = total - reviewed;
  const kind = total === 0 ? "none" : unreviewed === 0 ? "all_reviewed" : reviewed === 0 ? "all_unreviewed" : "mixed";
  return { total, reviewed, unreviewed, kind };
}
