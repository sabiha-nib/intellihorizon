// Structured creative questions (সৃজনশীল প্রশ্ন) and board-format model tests: validation, rubric marking with partial
// credit, and result analysis. Pure functions, unit-tested. Nothing here writes or invents question content: every
// item comes from a reviewed record, and marks come from its reviewed rubric.

export const CQ_LABELS = ["ka", "kha", "ga", "gha"] as const;
export type CqLabel = (typeof CQ_LABELS)[number];
export const CQ_LEVELS = ["knowledge", "comprehension", "application", "higher_ability"] as const;
export type CqLevel = (typeof CQ_LEVELS)[number];
export const LABEL_BN: Record<CqLabel, string> = { ka: "ক", kha: "খ", ga: "গ", gha: "ঘ" };

export type RubricLine = { id: string; points: number; criterion: string };
export type CqPartInput = { label: CqLabel; level: CqLevel; marks: number; prompt: string; modelAnswer: string; rubric: RubricLine[] };
export type CqItemInput = { stem: string; parts: CqPartInput[]; source: "textbook_exercise" | "teacher_authored" | "ai_draft"; sourcePage: number | null; evidence: string | null };

/** Problems that block review and publishing. Each is a concrete rule a reviewer can fix. */
export function cqChecks(item: CqItemInput): string[] {
  const out: string[] = [];
  if (item.stem.trim().length < 10) out.push("stem_too_short");
  if (!item.parts.length) out.push("no_parts");
  const labels = item.parts.map((p) => p.label);
  if (new Set(labels).size !== labels.length) out.push("duplicate_part_label");
  // Parts are lettered in order from ক with no gaps.
  if (labels.some((l, i) => l !== CQ_LABELS[i])) out.push("parts_out_of_order");
  for (const p of item.parts) {
    if (!p.prompt.trim()) out.push(`part_${p.label}_prompt_missing`);
    if (!p.modelAnswer.trim()) out.push(`part_${p.label}_answer_missing`);
    if (!p.rubric.length) out.push(`part_${p.label}_rubric_missing`);
    const sum = p.rubric.reduce((s, r) => s + r.points, 0);
    if (p.rubric.length && sum !== p.marks) out.push(`part_${p.label}_rubric_total_${sum}_not_${p.marks}`);
    if (p.rubric.some((r) => !r.criterion.trim() || r.points <= 0 || !Number.isInteger(r.points))) out.push(`part_${p.label}_rubric_line_invalid`);
  }
  const total = item.parts.reduce((s, p) => s + p.marks, 0);
  if (total > 10) out.push("over_10_marks");
  if (item.source === "textbook_exercise" && !item.sourcePage) out.push("source_page_missing");
  if (item.source === "ai_draft" && !item.evidence?.trim()) out.push("evidence_missing");
  return out;
}

/** Marks for one part: the points of every rubric line met, never more than the part's marks (partial credit). */
export function markPart(rubric: RubricLine[], criteriaMet: string[], marks: number): number {
  const met = new Set(criteriaMet);
  return Math.min(marks, rubric.filter((r) => met.has(r.id)).reduce((s, r) => s + r.points, 0));
}

export type ExamItem = { id: string; parts: { id: string; label: CqLabel; level: CqLevel; marks: number }[] };
export type ExamResponse = { partId: string; answer: string | null; awarded: number | null };

/**
 * Board rule: a paper sets more questions than are to be answered ("answer any N"). Answers to more than N questions
 * are not marked: the first N answered questions in paper order count. Reported per question and per cognitive level.
 */
export function examResult(items: ExamItem[], answerCount: number, responses: ExamResponse[]) {
  const byPart = new Map(responses.map((r) => [r.partId, r]));
  const answered = items.filter((it) => it.parts.some((p) => (byPart.get(p.id)?.answer ?? "").trim()));
  const counted = answered.slice(0, answerCount);
  const extra = answered.slice(answerCount).map((it) => it.id);
  const levels = Object.fromEntries(CQ_LEVELS.map((l) => [l, { awarded: 0, possible: 0 }])) as Record<CqLevel, { awarded: number; possible: number }>;
  const perItem = counted.map((it) => {
    let awarded = 0, possible = 0;
    for (const p of it.parts) {
      const a = byPart.get(p.id)?.awarded ?? 0;
      awarded += a; possible += p.marks;
      levels[p.level].awarded += a; levels[p.level].possible += p.marks;
    }
    return { itemId: it.id, awarded, possible };
  });
  const paperPossible = items.slice().sort((a, b) => sum(b) - sum(a)).slice(0, answerCount).reduce((s, it) => s + sum(it), 0);
  const unmarked = counted.flatMap((it) => it.parts).filter((p) => (byPart.get(p.id)?.answer ?? "").trim() && byPart.get(p.id)?.awarded == null).length;
  return {
    awarded: perItem.reduce((s, x) => s + x.awarded, 0), possible: paperPossible, answered: answered.length, required: answerCount,
    notMarkedBecauseExtra: extra, perItem, levels, unmarkedParts: unmarked,
  };
  function sum(it: ExamItem) { return it.parts.reduce((s, p) => s + p.marks, 0); }
}

/** Seconds left on a timed paper (null when untimed), computed from the server's start time only. */
export const secondsLeft = (startedAt: string, durationSec: number, now = Date.now()) => Math.max(0, Math.round(durationSec - (now - Date.parse(startedAt)) / 1000));
