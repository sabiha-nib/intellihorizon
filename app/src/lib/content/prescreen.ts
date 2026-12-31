/**
 * Pre-screen for drafted multiple-choice questions in batch review. These are warnings, not verdicts: a flagged
 * question starts as "leave for later" so the reviewer reads it properly; an unflagged one starts as "publish",
 * and still nothing is published until the reviewer presses the button. Hard rules (answer is an option, an
 * explanation and answer source are recorded, no exact duplicate) are enforced again on the server when publishing.
 */
export type PrescreenFlag = "duplicate_options" | "answer_in_prompt" | "short_prompt" | "no_hint" | "latin_heavy" | "similar_exists" | "blank_option";

export const PRESCREEN_TEXT: Record<PrescreenFlag, { en: string }> = {
  duplicate_options: { en: "Two options say the same thing." },
  answer_in_prompt: { en: "The correct option's text appears in the question." },
  short_prompt: { en: "Very short question: check it makes sense on its own." },
  no_hint: { en: "No explanation came with it: write one before publishing." },
  latin_heavy: { en: "Mostly English letters in a Bangla-medium question." },
  similar_exists: { en: "A similar question is already in this chapter." },
  blank_option: { en: "An option is empty." },
};

const norm = (s: string) => s.normalize("NFC").replace(/\u200c|\u200d/g, "").replace(/[\s।.,;:!?'"()\-–—]+/g, " ").trim().toLowerCase();

export function prescreen(q: { prompt: string; options: { id: string; text: string }[]; answer: string; hint: string | null; similar?: number }): PrescreenFlag[] {
  const out: PrescreenFlag[] = [];
  const texts = q.options.map((o) => norm(o.text));
  if (texts.some((t) => !t)) out.push("blank_option");
  if (new Set(texts.filter(Boolean)).size < texts.filter(Boolean).length) out.push("duplicate_options");
  const right = norm(q.options.find((o) => o.id === q.answer)?.text ?? "");
  const prompt = norm(q.prompt);
  // Only meaningful answers: a one-word number or letter in the prompt is usually fine.
  if (right.length >= 4 && prompt.includes(right)) out.push("answer_in_prompt");
  if ([...prompt.replace(/\s/g, "")].length < 10) out.push("short_prompt");
  if (!q.hint?.trim()) out.push("no_hint");
  const letters = [...q.prompt].filter((c) => /\p{L}/u.test(c));
  const latin = letters.filter((c) => /[A-Za-z]/.test(c)).length;
  if (letters.length >= 8 && latin / letters.length > 0.5) out.push("latin_heavy");
  if ((q.similar ?? 0) > 0) out.push("similar_exists");
  return out;
}
