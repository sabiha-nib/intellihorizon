// The six IntelliHorizon workflows (A-F) and the actions they use. Actions are fixed, typed functions; grading, XP
// and the review schedule stay in recordAttempt (the single place they are written), so a workflow can never award
// XP or move a review date twice. Workflow F reads tutor conversations and never writes mastery.
import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";

import { WorkflowEngine, type ActionCtx } from "./engine";
import { STUDENT_VISIBLE } from "../curriculum/retrieval.server";
import { learnerProfile, topicProfile, compareScores, nextDifficulty, nextBloom, bloomActivity, currentLevel, type Evidence } from "../learning/adaptive";

const DAY = 86_400_000;
export const MASTERY_THRESHOLD = 0.5; // estimate below this, with enough evidence, triggers an intervention

async function evidenceFor(DB: D1Database, userId: string, chapterId?: string | null, before?: string | null): Promise<Evidence[]> {
  const rows = (await DB.prepare(`SELECT a.id, a.chapter_id, a.correct, a.misconception, a.created_at, a.latency_ms, a.hint_used, q.difficulty, q.type FROM attempts a JOIN questions q ON q.id = a.question_id WHERE a.user_id = ? ${chapterId ? "AND a.chapter_id = ?" : ""} ${before ? "AND a.created_at <= ?" : ""} ORDER BY a.created_at DESC LIMIT 400`)
    .bind(...[userId, ...(chapterId ? [chapterId] : []), ...(before ? [before] : [])]).all<{ id: number; chapter_id: string; correct: number; misconception: string | null; created_at: string; latency_ms: number | null; hint_used: number | null; difficulty: number | null; type: string }>()).results ?? [];
  return rows.map((r) => ({ topic: r.chapter_id, correct: !!Number(r.correct), difficulty: r.difficulty === null ? null : Number(r.difficulty), latencyMs: r.latency_ms === null ? null : Number(r.latency_ms), hintUsed: r.hint_used === null ? null : !!Number(r.hint_used), misconception: r.misconception, bloom: r.type === "numeric" ? "apply" : "remember", at: r.created_at }));
}

async function output(c: ActionCtx, kind: string, ref: string, body: unknown, due: Date | null = null) {
  if (!c.userId) throw new Error("no_user");
  await c.DB.prepare("INSERT INTO wf_outputs (id, run_id, user_id, kind, ref, body, status, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?) ON CONFLICT (run_id, kind, ref) DO NOTHING")
    .bind(crypto.randomUUID(), c.runId, c.userId, kind, ref, JSON.stringify(body), due ? due.toISOString() : null, c.now().toISOString()).run();
  return { kind, ref };
}

const title = async (DB: D1Database, chapterId: string) => (await DB.prepare("SELECT title FROM chapters WHERE id = ?").bind(chapterId).first<{ title: string }>())?.title ?? chapterId;

export function buildWorkflows(engine: WorkflowEngine = new WorkflowEngine()): WorkflowEngine {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- event payloads are JSON; each action validates its args with zod
  const ev = (s: Record<string, unknown>) => s.event as Record<string, any>;

  engine
    .action({ id: "attempt.load", description: "Load the graded attempt this event refers to and check it belongs to the student.", args: z.object({ attemptId: z.number() }),
      run: async (c, a) => {
        const r = await c.DB.prepare("SELECT id, question_id, chapter_id, correct, response, misconception, created_at FROM attempts WHERE id = ? AND user_id = ?").bind(a.attemptId, c.userId).first<Record<string, unknown>>();
        if (!r) throw new Error("attempt_not_found");
        return { ...r, correct: !!Number(r.correct) };
      } })
    .action({ id: "profile.topic", description: "Recompute the topic profile (mastery estimate, confidence, trend, recurring mistakes) from graded attempts.", args: z.object({ chapterId: z.string() }),
      run: async (c, a) => topicProfile(a.chapterId, await evidenceFor(c.DB, c.userId!, a.chapterId)) })
    .action({ id: "xp.verify_once", description: "Check XP for this attempt was recorded exactly once by recordAttempt (no award here).", args: z.object({ questionId: z.string() }),
      run: async (c, a) => ({ xpEvents: Number((await c.DB.prepare("SELECT COUNT(*) AS n FROM xp_events WHERE user_id = ? AND (ref = ? OR ref LIKE ?)").bind(c.userId, a.questionId, `${a.questionId}:%`).first<{ n: number }>())?.n ?? 0) }) })
    .action({ id: "revision.verify", description: "Read the review schedule recordAttempt set for this question (SmartRevision).", args: z.object({ questionId: z.string() }),
      run: async (c, a) => (await c.DB.prepare("SELECT box, due_at FROM review_state WHERE user_id = ? AND question_id = ?").bind(c.userId, a.questionId).first()) ?? null })
    .action({ id: "mistake.store", description: "Store a Mistake Replay entry: question, the student's answer, the verified correct answer, the misconception and topic.", args: z.object({ attemptId: z.number() }),
      run: async (c, a) => {
        const r = await c.DB.prepare("SELECT a.question_id, a.chapter_id, a.response, a.misconception, q.prompt, q.answer, q.type FROM attempts a JOIN questions q ON q.id = a.question_id WHERE a.id = ? AND a.user_id = ? AND a.correct = 0").bind(a.attemptId, c.userId)
          .first<{ question_id: string; chapter_id: string; response: string; misconception: string | null; prompt: string; answer: string; type: string }>();
        if (!r) return { stored: false };
        await output(c, "mistake_replay", String(a.attemptId), { questionId: r.question_id, chapterId: r.chapter_id, prompt: r.prompt, yourAnswer: r.response, correctAnswer: r.answer, misconception: r.misconception }, new Date(c.now().getTime() + DAY));
        return { stored: true, chapterId: r.chapter_id };
      } })
    .action({ id: "practice.recommend", description: "Recommend the next practice for a topic: difficulty one step at a time and the next Bloom level.", args: z.object({ chapterId: z.string(), difficulty: z.number().nullable().default(null) }),
      run: async (c, a) => {
        const evd = await evidenceFor(c.DB, c.userId!, a.chapterId);
        const p = topicProfile(a.chapterId, evd);
        const d = nextDifficulty(a.difficulty ?? currentLevel(evd), evd);
        const b = nextBloom(p);
        const rec = { chapterId: a.chapterId, difficulty: d.difficulty, reason: d.reason, bloom: b, activity: bloomActivity(b, { title: await title(c.DB, a.chapterId) }), evidence: p.evidence, confidence: p.confidence };
        await output(c, "recommendation", `practice:${a.chapterId}`, rec);
        return rec;
      } })
    .action({ id: "gap.check", description: "Emit a learning-gap event when the topic estimate is below the threshold with enough evidence.", args: z.object({ chapterId: z.string() }),
      run: async (c, a) => {
        const p = topicProfile(a.chapterId, await evidenceFor(c.DB, c.userId!, a.chapterId));
        const gap = p.confidence !== "insufficient" && p.estimate < MASTERY_THRESHOLD;
        // One intervention per chapter while it is still open (not done, not re-checked): more wrong answers don't
        // start more of them. The key also limits a chapter to one new intervention a day.
        const open = gap ? await c.DB.prepare("SELECT 1 AS x FROM wf_outputs WHERE user_id = ? AND kind = 'intervention' AND ref = ? AND status = 'open'").bind(c.userId, a.chapterId).first() : null;
        if (gap && !open) await (c.services.engine as WorkflowEngine).emit(c.DB, "mastery_below_threshold", `gap:${c.userId}:${a.chapterId}:${c.now().toISOString().slice(0, 10)}`, c.userId, { chapterId: a.chapterId, estimate: p.estimate, at: p.lastAt });
        return { gap, alreadyOpen: !!open, estimate: p.estimate, confidence: p.confidence };
      } })
    .action({ id: "mistake.emit", description: "Emit a mistake event for Workflow D when the attempt was wrong.", args: z.object({ attemptId: z.number() }),
      run: async (c, a) => { await (c.services.engine as WorkflowEngine).emit(c.DB, "mistake_identified", `mistake:${a.attemptId}`, c.userId, { attemptId: a.attemptId }); return { emitted: true }; } })
    .action({ id: "content.retrieve", description: "Find approved textbook passages for a chapter (no model).", args: z.object({ chapterId: z.string() }),
      run: async (c, a) => {
        // The same visibility rule as the tutor: only text a student is allowed to see.
        const rows = (await c.DB.prepare(`SELECT p.id, p.page FROM passages p JOIN textbooks t ON t.id = p.textbook_id JOIN chapters ch ON ch.id = ? AND p.textbook_id = ch.textbook_id AND p.page BETWEEN ch.start_page AND ch.end_page WHERE ${STUDENT_VISIBLE} ORDER BY p.page LIMIT 3`).bind(a.chapterId).all<{ id: number; page: number }>()).results ?? [];
        return { passages: rows.map((r) => r.id) };
      } })
    .action({ id: "intervention.store", description: "Store an intervention: the weak concept, the textbook passages to reread, and targeted practice.", args: z.object({ chapterId: z.string(), passages: z.array(z.number()), estimate: z.number() }),
      run: async (c, a) => output(c, "intervention", a.chapterId, { chapterId: a.chapterId, chapterTitle: await title(c.DB, a.chapterId), reread: a.passages, estimateBefore: a.estimate, practice: { mode: "weakness", chapterId: a.chapterId } }) })
    .action({ id: "improvement.evaluate", description: "Compare attempts after the intervention with those before it (observed change only).", args: z.object({ chapterId: z.string(), since: z.string() }),
      run: async (c, a) => {
        const all = await evidenceFor(c.DB, c.userId!, a.chapterId);
        return compareScores(a.chapterId, all.filter((e) => e.at <= a.since), all.filter((e) => e.at > a.since));
      } })
    .action({ id: "chapter.verify_completion", description: "Check completion criteria: opened, at least 5 graded answers, estimate at least 0.6.", args: z.object({ chapterId: z.string() }),
      run: async (c, a) => {
        const opened = await c.DB.prepare("SELECT 1 AS x FROM chapter_activity WHERE user_id = ? AND chapter_id = ?").bind(c.userId, a.chapterId).first();
        const p = topicProfile(a.chapterId, await evidenceFor(c.DB, c.userId!, a.chapterId));
        return { complete: !!opened && p.evidence >= 5 && p.estimate >= 0.6, evidence: p.evidence, estimate: p.estimate };
      } })
    .action({ id: "chapter.record_completion", description: "Record the completion for KnowledgeMap and HorizonPath and recommend a mastery check and revision.", args: z.object({ chapterId: z.string() }),
      run: async (c, a) => output(c, "chapter_completion", a.chapterId, { chapterId: a.chapterId, chapterTitle: await title(c.DB, a.chapterId), next: [{ kind: "mastery_check", mode: "chapter" }, { kind: "revision", inDays: 7 }] }) })
    .action({ id: "achievements.grant", description: "Grant any achievements the student's real record now meets (idempotent).", args: z.object({}),
      run: async (c) => { const { grantAchievements } = await import("../learning/engine.server"); return { granted: await grantAchievements(c.DB, c.userId!) }; } })
    .action({ id: "revision.build", description: "Build a revision session from due review items, weakest topics first.", args: z.object({}),
      run: async (c) => {
        const due = (await c.DB.prepare("SELECT rs.question_id, q.chapter_id FROM review_state rs JOIN questions q ON q.id = rs.question_id WHERE rs.user_id = ? AND rs.due_at <= ? AND q.status = 'published' LIMIT 60").bind(c.userId, c.now().toISOString()).all<{ question_id: string; chapter_id: string }>()).results ?? [];
        const prof = learnerProfile(await evidenceFor(c.DB, c.userId!));
        const est = new Map(prof.topics.map((t) => [t.topic, t.estimate]));
        const ordered = [...due].sort((x, y) => (est.get(x.chapter_id) ?? 0.5) - (est.get(y.chapter_id) ?? 0.5)).slice(0, 10);
        if (!ordered.length) return { questions: [] };
        await output(c, "revision_session", c.now().toISOString().slice(0, 10), { questions: ordered.map((o) => o.question_id), chapters: [...new Set(ordered.map((o) => o.chapter_id))] }, c.now());
        return { questions: ordered.map((o) => o.question_id) };
      } })
    .action({ id: "session.summarize", description: "Summarise a finished tutor conversation from its stored payloads: topics actually discussed, unresolved questions, a next step. Never changes mastery.", args: z.object({ threadId: z.string() }),
      run: async (c, a) => {
        const msgs = (await c.DB.prepare("SELECT m.role, m.text, m.payload FROM tutor_messages m JOIN tutor_threads t ON t.id = m.thread_id WHERE m.thread_id = ? AND t.user_id = ? ORDER BY m.id").bind(a.threadId, c.userId).all<{ role: string; text: string; payload: string | null }>()).results ?? [];
        const chapters = new Set<string>(), unresolved: string[] = [];
        let lastQ = "";
        for (const m of msgs) {
          if (m.role === "student") { lastQ = m.text; continue; }
          try {
            const p = JSON.parse(m.payload ?? "null") as { status?: string; excerpts?: { source?: { chapter?: { id?: string } } }[]; doubt?: unknown } | null;
            for (const e of p?.excerpts ?? []) if (e.source?.chapter?.id) chapters.add(e.source.chapter.id);
            if (p && (p.status === "not_found" || p.status === "ambiguous" || p.doubt)) unresolved.push(lastQ.slice(0, 160));
          } catch { /* skip */ }
        }
        const body = { threadId: a.threadId, questions: msgs.filter((m) => m.role === "student").length, chapters: [...chapters], unresolved, next: chapters.size ? { kind: "practice", chapterId: [...chapters][0] } : unresolved.length ? { kind: "ask_teacher" } : null };
        await output(c, "session_summary", a.threadId, body);
        return body;
      } });

  engine
    .define({ id: "A_assessment_adaptation", version: 1, trigger: "assessment_submitted", description: "Assessment to learning adaptation", input: z.object({ attemptId: z.number(), questionId: z.string(), chapterId: z.string() }),
      steps: [
        { id: "validate", kind: "action", action: "attempt.load", args: (s) => ({ attemptId: ev(s).attemptId }) },
        { id: "checks", kind: "parallel", steps: [
          { id: "xp", kind: "action", action: "xp.verify_once", args: (s) => ({ questionId: ev(s).questionId }) },
          { id: "revision", kind: "action", action: "revision.verify", args: (s) => ({ questionId: ev(s).questionId }) },
          { id: "profile", kind: "action", action: "profile.topic", args: (s) => ({ chapterId: ev(s).chapterId }) },
        ] },
        { id: "mistake", kind: "action", action: "mistake.emit", when: (s) => (s.validate as { correct: boolean }).correct === false, args: (s) => ({ attemptId: ev(s).attemptId }) },
        { id: "gap", kind: "action", action: "gap.check", args: (s) => ({ chapterId: ev(s).chapterId }) },
        { id: "recommend", kind: "action", action: "practice.recommend", args: (s) => ({ chapterId: ev(s).chapterId }) },
      ] })
    .define({ id: "B_gap_intervention", version: 1, trigger: "mastery_below_threshold", description: "Learning gap intervention", input: z.object({ chapterId: z.string(), estimate: z.number(), at: z.string().nullable() }),
      steps: [
        { id: "content", kind: "action", action: "content.retrieve", args: (s) => ({ chapterId: ev(s).chapterId }) },
        { id: "intervene", kind: "action", action: "intervention.store", args: (s) => ({ chapterId: ev(s).chapterId, passages: (s.content as { passages: number[] }).passages, estimate: ev(s).estimate }) },
        { id: "practice", kind: "action", action: "practice.recommend", args: (s) => ({ chapterId: ev(s).chapterId, difficulty: 1 }) },
        { id: "wait", kind: "delay", ms: () => 3 * DAY },
        { id: "evaluate", kind: "action", action: "improvement.evaluate", args: (s) => ({ chapterId: ev(s).chapterId, since: ev(s).at ?? new Date(0).toISOString() }) },
      ] })
    .define({ id: "C_chapter_completion", version: 1, trigger: "chapter_completed", description: "Chapter completion", input: z.object({ chapterId: z.string() }),
      steps: [
        { id: "verify", kind: "action", action: "chapter.verify_completion", args: (s) => ({ chapterId: ev(s).chapterId }) },
        { id: "record", kind: "action", action: "chapter.record_completion", when: (s) => (s.verify as { complete: boolean }).complete, args: (s) => ({ chapterId: ev(s).chapterId }) },
        { id: "achievements", kind: "action", action: "achievements.grant", when: (s) => (s.verify as { complete: boolean }).complete },
      ] })
    .define({ id: "D_mistake_replay", version: 1, trigger: "mistake_identified", description: "Mistake Replay", input: z.object({ attemptId: z.number() }),
      steps: [{ id: "store", kind: "action", action: "mistake.store", args: (s) => ({ attemptId: ev(s).attemptId }) }] })
    .define({ id: "E_adaptive_revision", version: 1, trigger: "revision_due", description: "Adaptive revision", input: z.object({ day: z.string() }),
      steps: [{ id: "build", kind: "action", action: "revision.build" }] })
    .define({ id: "F_tutor_session", version: 1, trigger: "tutor_session_ended", description: "Tutor conversation intelligence", input: z.object({ threadId: z.string() }),
      steps: [{ id: "summarize", kind: "action", action: "session.summarize", args: (s) => ({ threadId: ev(s).threadId }) }] });
  return engine;
}

/** The engine with the six workflows; the engine is passed to actions that emit follow-up events. */
export function workflowEngine(opts: ConstructorParameters<typeof WorkflowEngine>[0] = {}) {
  const services: Record<string, unknown> = { ...(opts.services ?? {}) };
  const e = new WorkflowEngine({ ...opts, services });
  services.engine = e;
  return buildWorkflows(e);
}

/** A tutor conversation counts as ended after 30 minutes without a new message (a web app has no "session end" event). */
export const SESSION_IDLE_MS = 30 * 60_000;
export async function emitEndedSessions(DB: D1Database, e: WorkflowEngine, userId: string, now = new Date()) {
  const cutoff = new Date(now.getTime() - SESSION_IDLE_MS).toISOString();
  const rows = (await DB.prepare("SELECT id, updated_at FROM tutor_threads WHERE user_id = ? AND updated_at <= ? AND updated_at >= ? ORDER BY updated_at DESC LIMIT 3").bind(userId, cutoff, new Date(now.getTime() - 7 * DAY).toISOString()).all<{ id: string; updated_at: string }>()).results ?? [];
  for (const r of rows) await e.emit(DB, "tutor_session_ended", `session:${r.id}:${r.updated_at}`, userId, { threadId: r.id });
  return rows.length;
}
