// Deterministic learner model: evidence-based profile, gradual difficulty adaptation, Bloom's Taxonomy activities and
// score-change measurement. No model calls: these decisions must be reproducible, cheap and explainable.
//
// Principles (from the product brief):
//   - judgments come only from verified activity (graded attempts), never from reading an explanation;
//   - a few answers never make a permanent judgment: every estimate carries its evidence count and a confidence
//     interval, uses only a recent window, and changes as new evidence arrives;
//   - response time is never a measure of ability: it can only hold back a step up (very slow and wrong), it can
//     never lower difficulty on its own, and times over 10 minutes are treated as interruptions and ignored;
//   - an observed score change is reported as observed; a causal claim needs a comparison group and is never made here.

export type Bloom = "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";
export const BLOOM_LEVELS: Bloom[] = ["remember", "understand", "apply", "analyze", "evaluate", "create"];

export type Evidence = {
  topic: string; // chapter id (or skill) the item belongs to
  correct: boolean;
  difficulty: number | null; // 1 foundation .. 3 challenging (questions.difficulty)
  latencyMs?: number | null;
  hintUsed?: boolean | null;
  misconception?: string | null;
  bloom?: Bloom | null;
  at: string; // ISO time
};

export const WINDOW = 20; // most recent attempts per topic that count
export const MIN_EVIDENCE = 3; // below this the profile says "not enough evidence"
const INTERRUPTION_MS = 10 * 60_000;
export const MAX_DIFFICULTY = 3;

/** Wilson score interval for a proportion (95%). */
export function wilson(correct: number, n: number, z = 1.96): { low: number; high: number } {
  if (n === 0) return { low: 0, high: 1 };
  const p = correct / n, z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

export type TopicProfile = {
  topic: string;
  evidence: number; // attempts counted (window)
  accuracy: number | null; // raw, null when no evidence
  estimate: number; // smoothed mastery estimate (Laplace), 0..1
  interval: { low: number; high: number };
  confidence: "insufficient" | "low" | "moderate" | "good";
  status: "no_evidence" | "emerging" | "developing" | "secure";
  trend: "improving" | "declining" | "steady" | "unknown";
  recurringMisconceptions: { code: string; times: number }[];
  hintShare: number;
  bloomReached: Bloom | null;
  lastAt: string | null;
};

const confidenceOf = (n: number): TopicProfile["confidence"] => (n < MIN_EVIDENCE ? "insufficient" : n < 8 ? "low" : n < 15 ? "moderate" : "good");

/** Profile of one topic from its attempts. Correct-with-hint counts as half a correct answer. */
export function topicProfile(topic: string, all: Evidence[]): TopicProfile {
  const ev = all.filter((e) => e.topic === topic).sort((a, b) => a.at.localeCompare(b.at)).slice(-WINDOW);
  const n = ev.length;
  const credit = ev.reduce((s, e) => s + (e.correct ? (e.hintUsed ? 0.5 : 1) : 0), 0);
  const raw = n ? ev.filter((e) => e.correct).length / n : null;
  const estimate = (credit + 1) / (n + 2);
  const interval = wilson(credit, n);
  const conf = confidenceOf(n);
  // A status needs enough evidence and a lower bound, not just a point estimate.
  const status: TopicProfile["status"] = n === 0 ? "no_evidence" : conf === "insufficient" ? "emerging" : interval.low >= 0.6 ? "secure" : estimate >= 0.5 ? "developing" : "emerging";
  let trend: TopicProfile["trend"] = "unknown";
  if (n >= 6) {
    const half = Math.floor(n / 2);
    const a = ev.slice(0, half).filter((e) => e.correct).length / half;
    const b = ev.slice(half).filter((e) => e.correct).length / (n - half);
    trend = b - a >= 0.2 ? "improving" : a - b >= 0.2 ? "declining" : "steady";
  }
  const mc = new Map<string, number>();
  for (const e of ev) if (!e.correct && e.misconception) mc.set(e.misconception, (mc.get(e.misconception) ?? 0) + 1);
  const recurring = [...mc].filter(([, t]) => t >= 2).map(([code, times]) => ({ code, times })).sort((x, y) => y.times - x.times);
  let bloomReached: Bloom | null = null;
  for (const lvl of BLOOM_LEVELS) {
    const at = ev.filter((e) => e.bloom === lvl);
    if (at.length >= 2 && at.filter((e) => e.correct).length / at.length >= 0.75) bloomReached = lvl;
  }
  return { topic, evidence: n, accuracy: raw, estimate, interval, confidence: conf, status, trend, recurringMisconceptions: recurring, hintShare: n ? ev.filter((e) => e.hintUsed).length / n : 0, bloomReached, lastAt: n ? ev[n - 1].at : null };
}

export function learnerProfile(all: Evidence[]) {
  const topics = [...new Set(all.map((e) => e.topic))].map((t) => topicProfile(t, all));
  const weak = topics.filter((t) => t.confidence !== "insufficient" && (t.status === "emerging" || t.trend === "declining")).map((t) => t.topic);
  return { topics, weak, evidence: all.length, note: "Estimates use the last 20 answers per topic and change as new answers arrive. Fewer than 3 answers is not enough to judge." };
}

/**
 * Next difficulty for a topic, moved one step at most. Up only on sustained success at the current level without hints;
 * down on clear struggle or the same mistake repeated. Response time can hold back a step up (slow and wrong), never
 * push down; times over 10 minutes (interruptions) are ignored.
 */
export function nextDifficulty(current: number, recent: Evidence[]): { difficulty: number; reason: string } {
  const cur = Math.min(MAX_DIFFICULTY, Math.max(1, Math.round(current)));
  const atLevel = recent.filter((e) => (e.difficulty ?? cur) === cur).slice(-5);
  if (atLevel.length < 3) return { difficulty: cur, reason: "not_enough_evidence" };
  const credit = atLevel.reduce((s, e) => s + (e.correct ? (e.hintUsed ? 0.5 : 1) : 0), 0) / atLevel.length;
  const mc = atLevel.filter((e) => !e.correct && e.misconception).map((e) => e.misconception);
  const repeatedMistake = mc.length >= 2 && new Set(mc).size < mc.length;
  if (credit <= 0.4 || repeatedMistake) return { difficulty: Math.max(1, cur - 1), reason: repeatedMistake ? "repeated_mistake" : "struggling" };
  if (credit >= 0.8) {
    const times = recent.map((e) => e.latencyMs).filter((t): t is number => typeof t === "number" && t > 0 && t < INTERRUPTION_MS).sort((a, b) => a - b);
    const median = times.length ? times[Math.floor(times.length / 2)] : null;
    const slowAndWrong = median !== null && atLevel.some((e) => !e.correct && typeof e.latencyMs === "number" && e.latencyMs < INTERRUPTION_MS && e.latencyMs > 3 * median);
    if (slowAndWrong) return { difficulty: cur, reason: "hold_slow_and_wrong" };
    return { difficulty: Math.min(MAX_DIFFICULTY, cur + 1), reason: "sustained_success" };
  }
  return { difficulty: cur, reason: "steady" };
}

/** The level a student is currently practising a topic at: the difficulty of their latest answers (default 2). */
export function currentLevel(evidence: Evidence[]): number {
  const recent = [...evidence].sort((a, b) => a.at.localeCompare(b.at)).slice(-5).map((e) => e.difficulty).filter((d): d is number => typeof d === "number");
  if (!recent.length) return 2;
  const counts = new Map<number, number>();
  for (const d of recent) counts.set(d, (counts.get(d) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/** Bloom level an item exercises, from its type when it isn't tagged. Higher Bloom is not assumed to be harder. */
export function bloomOf(item: { type?: string | null; bloom?: Bloom | null; cqLevel?: string | null }): Bloom {
  if (item.bloom) return item.bloom;
  const cq: Record<string, Bloom> = { knowledge: "remember", comprehension: "understand", application: "apply", higher_ability: "analyze" };
  if (item.cqLevel && cq[item.cqLevel]) return cq[item.cqLevel];
  if (item.type === "numeric" || item.type === "number") return "apply";
  if (item.type === "explain") return "understand";
  return "remember";
}

export type BloomActivity = { level: Bloom; kind: "recall_quiz" | "explain_back" | "worked_problem" | "compare" | "justify" | "create"; prompt: { en: string; bn: string }; feature: string };

/** A concrete activity for a Bloom level, built on features the product already has. Topic names come from the registry. */
export function bloomActivity(level: Bloom, topic: { title: string }): BloomActivity {
  const t = topic.title;
  switch (level) {
    case "remember": return { level, kind: "recall_quiz", feature: "IntelliQuiz", prompt: { en: `Quick recall: key terms and definitions from "${t}".`, bn: `দ্রুত মনে করো: "${t}" অধ্যায়ের মূল শব্দ ও সংজ্ঞা।` } };
    case "understand": return { level, kind: "explain_back", feature: "Explain It Back", prompt: { en: `Explain the main idea of "${t}" in your own words.`, bn: `"${t}" অধ্যায়ের মূল ধারণা নিজের ভাষায় ব্যাখ্যা করো।` } };
    case "apply": return { level, kind: "worked_problem", feature: "Practice", prompt: { en: `Solve a problem from "${t}" and show each step.`, bn: `"${t}" থেকে একটি সমস্যা সমাধান করো, প্রতিটি ধাপ দেখাও।` } };
    case "analyze": return { level, kind: "compare", feature: "ConceptConnect", prompt: { en: `Compare two ideas in "${t}": how are they alike and how are they different?`, bn: `"${t}" অধ্যায়ের দুটি ধারণা তুলনা করো: মিল কোথায়, অমিল কোথায়?` } };
    case "evaluate": return { level, kind: "justify", feature: "IntelliTutor", prompt: { en: `Is the textbook's conclusion in "${t}" always true? Justify with evidence from the book.`, bn: `"${t}" অধ্যায়ের সিদ্ধান্তটি কি সবসময় সত্য? বই থেকে প্রমাণ দিয়ে যুক্তি দাও।` } };
    case "create": return { level, kind: "create", feature: "SmartNotes", prompt: { en: `Make your own example or question that uses "${t}", then answer it.`, bn: `"${t}" ব্যবহার করে নিজে একটি উদাহরণ বা প্রশ্ন তৈরি করো, তারপর উত্তর দাও।` } };
  }
}

/** Next Bloom level: up one level once the current one is secure (>= 75% over 2+ items); otherwise stay. */
export function nextBloom(p: Pick<TopicProfile, "bloomReached" | "confidence">): Bloom {
  if (!p.bloomReached) return "remember";
  const i = BLOOM_LEVELS.indexOf(p.bloomReached);
  return BLOOM_LEVELS[Math.min(i + 1, BLOOM_LEVELS.length - 1)];
}

export type ScoreComparison = {
  topic: string;
  baseline: { n: number; accuracy: number; meanDifficulty: number | null; at: string | null };
  followUp: { n: number; accuracy: number; meanDifficulty: number | null; at: string | null };
  observedChange: number; // follow-up minus baseline accuracy, percentage points / 100
  interval: { low: number; high: number }; // 95% interval for the change (Newcombe hybrid score method)
  comparable: boolean;
  reasons: string[]; // why the two sets are or aren't comparable
  daysBetween: number | null;
  claim: "observed_change_only";
  disclaimer: string;
};

const meanDiff = (xs: Evidence[]) => { const d = xs.map((e) => e.difficulty).filter((x): x is number => typeof x === "number"); return d.length ? d.reduce((a, b) => a + b, 0) / d.length : null; };

/**
 * Compares a baseline and a follow-up assessment on the same topic. Reports the observed change with an interval and
 * whether the two are comparable (enough items, similar difficulty, real time between them). It never says the
 * product caused the change: that needs a comparison group, which a single student's record cannot provide.
 */
export function compareScores(topic: string, baseline: Evidence[], followUp: Evidence[]): ScoreComparison {
  const b = baseline.filter((e) => e.topic === topic), f = followUp.filter((e) => e.topic === topic);
  const pb = b.length ? b.filter((e) => e.correct).length / b.length : 0, pf = f.length ? f.filter((e) => e.correct).length / f.length : 0;
  const wb = wilson(b.filter((e) => e.correct).length, b.length), wf = wilson(f.filter((e) => e.correct).length, f.length);
  const d = pf - pb;
  const interval = { low: d - Math.sqrt((pf - wf.low) ** 2 + (wb.high - pb) ** 2), high: d + Math.sqrt((wf.high - pf) ** 2 + (pb - wb.low) ** 2) };
  const reasons: string[] = [];
  if (b.length < 5 || f.length < 5) reasons.push("fewer_than_5_items");
  const mb = meanDiff(b), mf = meanDiff(f);
  if (mb !== null && mf !== null && Math.abs(mb - mf) > 0.5) reasons.push("difficulty_differs");
  const lastB = b.map((e) => e.at).sort().at(-1) ?? null, firstF = f.map((e) => e.at).sort()[0] ?? null;
  const days = lastB && firstF ? (Date.parse(firstF) - Date.parse(lastB)) / 86_400_000 : null;
  if (days !== null && days < 1) reasons.push("less_than_a_day_apart");
  if (days !== null && days < 0) reasons.push("follow_up_before_baseline");
  return {
    topic,
    baseline: { n: b.length, accuracy: pb, meanDifficulty: mb, at: lastB },
    followUp: { n: f.length, accuracy: pf, meanDifficulty: mf, at: firstF },
    observedChange: d, interval, comparable: reasons.length === 0, reasons, daysBetween: days,
    claim: "observed_change_only",
    disclaimer: "An observed change in one student's scores. It does not show that IntelliHorizon caused it; that needs a comparison group.",
  };
}
