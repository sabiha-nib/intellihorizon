// The IntelliHorizon agents. Each has one responsibility, a declared kind, the tools it may call, and zod contracts.
// Deterministic agents wrap the product's existing, tested code; LLM agents go through the provider orchestrator.
import { z } from "zod";

import { Registry, Retryable, type AgentContext } from "./framework";
import { detectIntent, evalArithmetic, isArithmetic, queryTerms } from "../curriculum/text";
import { detectLanguage } from "../tutor/language";
import { banglishTerms } from "../tutor/banglish";
import { checkWorking, looksLikeWorking } from "../tutor/working";
import { rewriteToBangla } from "../curriculum/glossary";
import { resolveQuestionScope } from "../curriculum/subject-scope.server";
import { arithmeticErrors } from "../ai/crosscheck";
import { grade as gradeAnswer, type Gradable } from "../learning/rules";
import { learnerProfile, nextDifficulty, nextBloom, bloomActivity, currentLevel, type Evidence } from "../learning/adaptive";
import { checkLinearWorking } from "../tutor/algebra";
import { careerPathways } from "../career/navigator";

const Lang = z.enum(["bn", "en"]);
const Scope = z.object({ grade: z.number().int().nullable(), medium: z.enum(["bangla"]).nullable(), subjectKey: z.string().nullable(), textbookId: z.string().nullable(), chapterId: z.string().nullable() });
export const Excerpt = z.object({ passageId: z.union([z.string(), z.number()]), text: z.string(), subjectKey: z.string(), page: z.number().nullable(), chapterId: z.string().nullable() });
export type ExcerptT = z.infer<typeof Excerpt>;

/* ── B. Student Intent ── */
export const IntentIn = z.object({ question: z.string().min(1).max(1000), grade: z.number().int().nullable(), medium: z.enum(["bangla"]).nullable(), selectedSubject: z.string().nullable().default(null), previousQuestion: z.string().nullable().default(null) });
export const IntentOut = z.object({
  original: z.string(), language: Lang, mixed: z.boolean(), banglish: z.boolean(),
  kind: z.enum(["question", "working", "arithmetic", "unsupported_subject", "subject_conflict"]),
  intent: z.string(), subjectId: z.string().nullable(), bookId: z.string().nullable(), terms: z.array(z.string()), followUp: z.boolean(),
});
/* ── C. Curriculum Retrieval ── */
export const RetrieveIn = z.object({ scope: Scope, terms: z.array(z.string()), fallbackTerms: z.array(z.string()).default([]) });
export const RetrieveOut = z.object({ excerpts: z.array(Excerpt), booksInScope: z.number(), coverage: z.number(), evidence: z.enum(["sufficient", "partial", "none", "no_books"]), usedFallback: z.boolean() });
/* ── D. Teaching ── */
export const TeachIn = z.object({ question: z.string(), lang: z.union([Lang, z.literal("mixed")]), excerpts: z.array(Excerpt), evidence: z.enum(["sufficient", "partial", "none", "no_books"]), grade: z.number().nullable() });
export const TeachOut = z.object({ status: z.string(), blocks: z.array(z.object({ role: z.string(), text: z.string(), citations: z.array(z.string()).default([]) })), general: z.boolean(), provider: z.string().nullable() });
/* ── J. Quality ── */
export const QualityIn = z.object({ teach: TeachOut, excerpts: z.array(Excerpt) });
export const QualityOut = z.object({ decision: z.enum(["pass", "flag", "reject"]), issues: z.array(z.string()), unsupportedCitations: z.array(z.string()), mathErrors: z.array(z.string()) });
/* ── E. Assessment ── */
export const AssessIn = z.object({ item: z.object({ type: z.string(), answer: z.string(), answer_kind: z.string().nullable(), options: z.string().nullable(), misconceptions: z.string().nullable(), unit: z.string().nullable() }), response: z.string().max(2000) });
export const AssessOut = z.object({ correct: z.boolean(), readable: z.boolean(), misconception: z.string().nullable(), feedback: z.string() });
/* ── F. Learner Profiling ── */
const EvidenceZ = z.object({ topic: z.string(), correct: z.boolean(), difficulty: z.number().nullable(), latencyMs: z.number().nullable().optional(), hintUsed: z.boolean().nullable().optional(), misconception: z.string().nullable().optional(), bloom: z.enum(["remember", "understand", "apply", "analyze", "evaluate", "create"]).nullable().optional(), at: z.string() });
export const ProfileIn = z.object({ evidence: z.array(EvidenceZ).max(2000) });
export const ProfileOut = z.object({ topics: z.array(z.any()), weak: z.array(z.string()), evidence: z.number(), note: z.string() });
/* ── G. Adaptive Learning ── */
export const AdaptIn = z.object({ profile: ProfileOut, evidence: z.array(EvidenceZ), currentDifficulty: z.record(z.string(), z.number()).default({}), titles: z.record(z.string(), z.string()).default({}) });
export const AdaptOut = z.object({ recommendations: z.array(z.object({ topic: z.string(), difficulty: z.number(), reason: z.string(), bloom: z.string(), activity: z.any() })) });
/* ── H. Mathematics Vision ── */
export const MathIn = z.object({ image: z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().max(8_000_000) }).nullable(), transcript: z.string().max(4000).nullable() });
export const MathOut = z.object({ transcript: z.string(), uncertain: z.array(z.string()), source: z.enum(["vision", "typed"]), steps: z.array(z.object({ line: z.string(), status: z.string() })), firstWrong: z.number().nullable(), needsConfirmation: z.boolean() });
/* ── I. Voice ── */
export const VoiceIn = z.object({ transcript: z.string().max(2000), recognizerLang: z.enum(["bn-BD", "en-US", "en-GB", "unknown"]).default("unknown") });
export const VoiceOut = z.object({ query: z.string(), language: Lang, banglish: z.boolean(), terms: z.array(z.string()), spokenSegments: z.array(z.object({ lang: Lang, text: z.string() })) });
/* ── K. Career ── */
export const CareerIn = z.object({ interests: z.array(z.string().max(60)).max(6), grade: z.number().int(), strengths: z.array(z.string()).default([]) });
export const CareerOut = z.object({ pathways: z.array(z.any()), note: z.string() });

type Services = { DB?: unknown; env?: Record<string, string | undefined>; userId?: string; fetcher?: typeof fetch };
const svc = (ctx: AgentContext) => ctx.services as Services;

export function buildRegistry(overrides: { teach?: (i: z.infer<typeof TeachIn>, ctx: AgentContext) => Promise<z.infer<typeof TeachOut>>; readImage?: (img: { mime: string; base64: string }, ctx: AgentContext) => Promise<{ text: string; uncertain: string[] } | null> } = {}): Registry {
  const reg = new Registry();

  reg.registerTool({ id: "curriculum.retrieve", description: "Search approved NCTB passages within a grade/medium/subject/book/chapter scope.", args: z.object({ scope: Scope, terms: z.array(z.string()) }),
    run: async (a, ctx) => {
      const s = svc(ctx);
      const { retrieve } = await import("../curriculum/retrieval.server");
      const r = await retrieve(s.DB as never, a.scope as never, a.terms);
      return { excerpts: r.excerpts.map((e) => ({ passageId: e.source.passageId, text: e.text, subjectKey: e.source.subjectKey, page: e.source.printedPage ?? null, chapterId: e.source.chapter?.id ?? null })), booksInScope: r.booksInScope, coverage: r.bestCoverage };
    } });
  reg.registerTool({ id: "math.check_working", description: "Check worked steps line by line with exact arithmetic.", args: z.object({ text: z.string() }), run: async (a) => checkWorking(a.text) });
  reg.registerTool({ id: "math.check_algebra", description: "Check one-variable linear-equation steps exactly against the first line's solution.", args: z.object({ text: z.string() }), run: async (a) => checkLinearWorking(a.text) });
  reg.registerTool({ id: "math.arithmetic_errors", description: "Find arithmetic statements that are false.", args: z.object({ text: z.string() }), run: async (a) => arithmeticErrors(a.text) });
  reg.registerTool({ id: "rules.grade", description: "Grade a response against a question's answer key.", args: z.object({ item: z.any(), response: z.string() }), run: async (a) => gradeAnswer(a.item as Gradable, a.response) });
  reg.registerTool({ id: "career.catalog", description: "Curated, dated, sourced career pathway catalogue.", args: z.object({ interests: z.array(z.string()), grade: z.number() }), run: async (a) => careerPathways(a.interests, a.grade) });

  reg.register({
    id: "intent", kind: "deterministic", responsibility: "Understand a Bangla, Banglish or English question: language, intent, subject, book and search words; keep the original text.",
    capabilities: ["understand_question", "detect_language", "detect_subject", "follow_up"], tools: [], input: IntentIn, output: IntentOut, timeoutMs: 2000, retries: 0,
    run: async (i, ctx) => {
      const lang = detectLanguage(i.question);
      const student = { grade: i.grade, medium: i.medium };
      const sel = { subjectId: i.selectedSubject as never, textbookId: null, chapterId: null };
      const res = resolveQuestionScope(i.question, student, sel);
      let terms = queryTerms(i.question);
      if (lang.banglish) { const bt = banglishTerms(i.question); const gl = rewriteToBangla(bt.unknown.join(" ")); const t2 = [...new Set([...bt.bangla, ...gl.terms].flatMap((x) => queryTerms(x)))]; if (t2.length) terms = [...new Set([...t2, ...terms])]; }
      const followUp = !!i.previousQuestion && (terms.length < 2 || /\b(it|this|that|eta|eti)\b|এটা|এটি/i.test(i.question));
      if (followUp && i.previousQuestion) terms = [...new Set([...queryTerms(i.previousQuestion), ...terms])].slice(0, 12);
      const kind: z.infer<typeof IntentOut>["kind"] = looksLikeWorking(i.question) ? "working" : isArithmetic(i.question) ? "arithmetic" : res.kind === "unsupported" ? "unsupported_subject" : res.kind === "conflict" ? "subject_conflict" : "question";
      ctx.note(`language ${lang.primary}${lang.banglish ? " (Banglish)" : ""}; ${kind}`);
      return { original: i.question, language: lang.primary, mixed: lang.mixed, banglish: lang.banglish, kind, intent: detectIntent(i.question), subjectId: res.kind === "scope" ? res.ctx.subjectId : null, bookId: res.kind === "scope" ? res.book?.id ?? null : null, terms, followUp };
    },
  });

  reg.register({
    id: "retrieval", kind: "deterministic", responsibility: "Find approved NCTB passages for the question in the student's own class, version and subject; rank them; say when evidence is weak or missing. Never writes text.",
    capabilities: ["retrieve_evidence", "rank_evidence"], tools: ["curriculum.retrieve"], input: RetrieveIn, output: RetrieveOut, timeoutMs: 8000, retries: 1,
    run: async (i, ctx) => {
      type R = { excerpts: ExcerptT[]; booksInScope: number; coverage: number };
      let r = await ctx.tool<R>("curriculum.retrieve", { scope: i.scope, terms: i.terms });
      let usedFallback = false;
      if (!r.excerpts.length && i.fallbackTerms.length && r.booksInScope > 0) {
        const r2 = await ctx.tool<R>("curriculum.retrieve", { scope: { ...i.scope, chapterId: null }, terms: i.fallbackTerms });
        if (r2.excerpts.length) { r = r2; usedFallback = true; }
      }
      ctx.evidence(...r.excerpts.map((e) => e.passageId));
      const evidence = r.booksInScope === 0 ? "no_books" : !r.excerpts.length ? "none" : r.coverage >= 0.6 ? "sufficient" : "partial";
      ctx.note(`${r.excerpts.length} passages, evidence ${evidence}`);
      return { excerpts: r.excerpts, booksInScope: r.booksInScope, coverage: r.coverage, evidence, usedFallback };
    },
  });

  reg.register({
    id: "teaching", kind: "llm", responsibility: "Explain the concept at the student's level from the retrieved passages, in the chosen language; when the books have nothing, teach from general knowledge, clearly labelled.",
    capabilities: ["explain", "adapt_depth", "correct_misconception"], tools: [], input: TeachIn, output: TeachOut, timeoutMs: 30000, retries: 1,
    run: async (i, ctx) => {
      if (!overrides.teach) throw new Error("teaching_not_configured");
      ctx.chargeModel(2500);
      try { return await overrides.teach(i, ctx); } catch (e) { throw new Retryable((e as Error).message); }
    },
  });

  reg.register({
    id: "quality", kind: "deterministic", responsibility: "Check an answer before a student sees it: every citation must point to a retrieved passage, arithmetic must hold, general-knowledge text must not be labelled as textbook text.",
    capabilities: ["validate_citations", "check_math", "safety"], tools: ["math.arithmetic_errors"], input: QualityIn, output: QualityOut, timeoutMs: 3000, retries: 0,
    run: async (i, ctx) => {
      const ids = new Set(i.excerpts.map((e) => String(e.passageId)));
      const unsupported = i.teach.blocks.flatMap((b) => b.citations).filter((c) => !ids.has(String(c)));
      const math = await ctx.tool<string[]>("math.arithmetic_errors", { text: i.teach.blocks.map((b) => b.text).join("\n") });
      const issues: string[] = [];
      if (unsupported.length) issues.push("citation_not_in_evidence");
      if (math.length) issues.push("arithmetic_error");
      if (i.teach.general && i.teach.blocks.some((b) => b.citations.length)) issues.push("general_text_cites_book");
      if (!i.teach.general && !i.excerpts.length && i.teach.blocks.length) issues.push("textbook_claim_without_evidence");
      const decision = issues.includes("textbook_claim_without_evidence") || issues.includes("citation_not_in_evidence") ? "reject" : issues.length ? "flag" : "pass";
      ctx.note(`quality ${decision}${issues.length ? `: ${issues.join(", ")}` : ""}`);
      return { decision, issues, unsupportedCitations: unsupported, mathErrors: math };
    },
  });

  reg.register({
    id: "assessment", kind: "deterministic", responsibility: "Grade a student's answer exactly against the item's answer key and name a known misconception; no model is used for grading.",
    capabilities: ["grade", "identify_misconception"], tools: ["rules.grade"], input: AssessIn, output: AssessOut, timeoutMs: 2000, retries: 0,
    run: async (i, ctx) => {
      const g = await ctx.tool<{ correct: boolean; readable: boolean; misconception: string | null }>("rules.grade", { item: i.item, response: i.response });
      const feedback = !g.readable ? "unreadable_answer" : g.correct ? "correct" : g.misconception ? `misconception:${g.misconception}` : "incorrect";
      return { ...g, feedback };
    },
  });

  reg.register({
    id: "profiling", kind: "deterministic", responsibility: "Build the learner profile from graded attempts only: per-topic mastery with evidence count and confidence, trend, recurring mistakes.",
    capabilities: ["profile_learner", "estimate_mastery", "find_gaps"], tools: [], input: ProfileIn, output: ProfileOut, timeoutMs: 3000, retries: 0,
    run: async (i, ctx) => { const p = learnerProfile(i.evidence as Evidence[]); ctx.note(`${p.topics.length} topics, ${p.weak.length} weak`); return p; },
  });

  reg.register({
    id: "adaptive", kind: "deterministic", responsibility: "Choose the next activity per weak or active topic: difficulty one step at a time, next Bloom level, and a concrete activity.",
    capabilities: ["recommend_practice", "adjust_difficulty", "plan_revision"], tools: [], input: AdaptIn, output: AdaptOut, timeoutMs: 3000, retries: 0,
    run: async (i) => {
      const topics = (i.profile.topics as { topic: string; status: string; bloomReached: string | null; confidence: string; trend: string }[])
        .sort((a, b) => Number(i.profile.weak.includes(b.topic)) - Number(i.profile.weak.includes(a.topic))).slice(0, 5);
      return { recommendations: topics.map((t) => {
        const ev = (i.evidence as Evidence[]).filter((e) => e.topic === t.topic);
        const d = nextDifficulty(i.currentDifficulty[t.topic] ?? currentLevel(ev), ev);
        const b = nextBloom({ bloomReached: t.bloomReached as never, confidence: t.confidence as never });
        return { topic: t.topic, difficulty: d.difficulty, reason: d.reason, bloom: b, activity: bloomActivity(b, { title: i.titles[t.topic] ?? t.topic }) };
      }) };
    },
  });

  reg.register({
    id: "math_vision", kind: "llm", responsibility: "Read handwritten mathematics from a photo (or take typed steps), then check each step exactly and point to the first wrong one. Unclear symbols are shown back, never guessed.",
    capabilities: ["read_handwriting", "check_solution_steps"], tools: ["math.check_working", "math.check_algebra"], input: MathIn, output: MathOut, timeoutMs: 30000, retries: 1,
    run: async (i, ctx) => {
      let transcript = i.transcript ?? "", uncertain: string[] = [], source: "vision" | "typed" = "typed";
      if (i.image) {
        if (!overrides.readImage) throw new Error("vision_not_configured");
        ctx.chargeModel(1500);
        const r = await overrides.readImage(i.image, ctx);
        if (!r) throw new Error("unreadable");
        transcript = r.text; uncertain = r.uncertain; source = "vision";
      }
      // Plain arithmetic lines are checked exactly; one-variable linear equations are checked by their solution.
      let w = await ctx.tool<{ steps: { line: string; status: string }[]; firstWrong: number | null }>("math.check_working", { text: transcript });
      if (w.steps.every((s) => s.status !== "ok" && s.status !== "wrong")) {
        const alg = await ctx.tool<{ steps: { line: string; status: string }[]; firstWrong: number | null } | null>("math.check_algebra", { text: transcript });
        if (alg) w = alg;
      }
      ctx.note(`${w.steps.length} steps, first wrong ${w.firstWrong ?? "none"}`);
      return { transcript, uncertain, source, steps: w.steps.map((s) => ({ line: s.line, status: s.status })), firstWrong: w.firstWrong, needsConfirmation: source === "vision" && (uncertain.length > 0 || w.steps.some((s) => s.status === "unchecked")) };
    },
  });

  reg.register({
    id: "voice", kind: "deterministic", responsibility: "Turn a speech transcript (from the browser's recogniser) into a clean question with its language and search words, and split a spoken answer into Bangla and English segments so technical terms are pronounced in their own language.",
    capabilities: ["speech_input", "code_switching", "speech_output"], tools: [], input: VoiceIn, output: VoiceOut, timeoutMs: 2000, retries: 0,
    run: async (i) => {
      const q = i.transcript.normalize("NFC").replace(/\s+/g, " ").trim();
      const lang = detectLanguage(q);
      let terms = queryTerms(q);
      if (lang.banglish) { const bt = banglishTerms(q); terms = [...new Set([...bt.bangla, ...terms])]; }
      // Bangla-script runs and Latin-script runs become separate segments: a Bangla voice reads the first, an English voice the second.
      const spokenSegments = (q.match(/[ঀ-৿][ঀ-৿\s,।?!০-৯]*|[A-Za-z0-9][A-Za-z0-9\s,.'?!+\-=×÷^()]*/g) ?? []).map((t) => t.trim()).filter(Boolean).map((t) => ({ lang: (/[ঀ-৿]/.test(t) ? "bn" : "en") as "bn" | "en", text: t }));
      return { query: q, language: lang.primary, banglish: lang.banglish, terms, spokenSegments };
    },
  });

  reg.register({
    id: "career", kind: "deterministic", responsibility: "Suggest age-appropriate, exploratory career pathways from stated interests and demonstrated subject strengths, linked to curriculum topics; every fact carries a dated source.",
    capabilities: ["career_exploration"], tools: ["career.catalog"], input: CareerIn, output: CareerOut, timeoutMs: 3000, retries: 0,
    run: async (i, ctx) => ({ pathways: await ctx.tool<unknown[]>("career.catalog", { interests: i.interests, grade: i.grade }), note: "Exploration, not a decision: interests change, and these are starting points to talk about with a teacher or family." }),
  });

  return reg;
}

export { evalArithmetic };
