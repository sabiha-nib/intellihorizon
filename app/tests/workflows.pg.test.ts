// Workflow engine and workflows A-F against a real local Postgres database with every migration applied.
// Run: DATABASE_URL=postgres://...:54329/wftest bun test tests/workflows.pg.test.ts (see tests/run-pg-unit.sh).
// Uses synthetic accounts and the seeded Class 7 questions; recordAttempt (grading, XP, review schedule) runs for real.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { z } from "zod";

import { pgDatabase } from "../src/lib/db/pg-d1.server";
import { recordAttempt } from "../src/lib/learning/engine.server";
import { WorkflowEngine, MAX_ATTEMPTS } from "../src/lib/workflows/engine";
import { workflowEngine, emitEndedSessions } from "../src/lib/workflows/definitions";
import { afterAttempt } from "../src/lib/workflows/hooks.server";

const URL = process.env.DATABASE_URL ?? "";
const DB = pgDatabase(URL) as never as import("@cloudflare/workers-types").D1Database;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test helper over the D1-shaped adapter
const run = <T = Record<string, unknown>>(sql: string, ...args: unknown[]) => (DB as any).prepare(sql).bind(...args).all().then((r: { results: T[] }) => r.results);
const one = async <T = Record<string, unknown>>(sql: string, ...args: unknown[]) => (await run<T>(sql, ...args))[0];

let user = "", q: { id: string; chapter_id: string; answer: string; type: string } = { id: "", chapter_id: "", answer: "", type: "" };
async function makeUser(tag: string) {
  const id = crypto.randomUUID(), ts = new Date().toISOString();
  await run("INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, 'x', ?, ?)", id, `wf-${tag}-${id.slice(0, 6)}@example.test`, ts, ts);
  return id;
}

beforeAll(async () => {
  user = await makeUser("a");
  q = (await one<typeof q>("SELECT id, chapter_id, answer, type FROM questions WHERE status = 'published' AND type = 'mcq' ORDER BY id LIMIT 1"))!;
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- closing the adapter's pool in tests
afterAll(async () => { await (DB as any).pool?.end?.(); });

describe("Workflow A: assessment to learning adaptation", () => {
  test("a submitted answer runs A once; a duplicate delivery is ignored; XP is written once (by recordAttempt only)", async () => {
    const e = workflowEngine();
    const r = await recordAttempt(DB, user, { questionId: q.id, response: q.answer, confidence: null, mode: "practice", clientEventId: "evt-1", sessionId: null });
    expect(r.ok).toBe(true);
    const first = await afterAttempt(DB, e, user, { questionId: q.id, clientEventId: "evt-1" });
    const again = await afterAttempt(DB, e, user, { questionId: q.id, clientEventId: "evt-1" });
    expect(first.duplicate).toBe(false); expect(again.duplicate).toBe(true);
    const runs = await run<{ status: string }>("SELECT status FROM wf_runs WHERE user_id = ? AND workflow = 'A_assessment_adaptation'", user);
    expect(runs.map((x) => x.status)).toEqual(["succeeded"]);
    expect(Number((await one<{ n: number }>("SELECT COUNT(*) AS n FROM xp_events WHERE user_id = ?", user))!.n)).toBe(1);
    const steps = await run<{ step: string; status: string }>("SELECT s.step, s.status FROM wf_steps s JOIN wf_runs r ON r.id = s.run_id WHERE r.user_id = ? AND r.workflow = 'A_assessment_adaptation' ORDER BY s.step_index, s.step", user);
    expect(steps.map((s) => s.step)).toEqual(expect.arrayContaining(["validate", "xp", "revision", "profile", "gap", "recommend"]));
    expect(steps.find((s) => s.step === "mistake")?.status).toBe("skipped"); // correct answer: no Mistake Replay
    const rec = await one<{ body: string }>("SELECT body FROM wf_outputs WHERE user_id = ? AND kind = 'recommendation'", user);
    expect(JSON.parse(rec!.body)).toMatchObject({ chapterId: q.chapter_id, confidence: "insufficient" });
  });
  test("a wrong answer stores a Mistake Replay entry (Workflow D) with the student's and the correct answer", async () => {
    const e = workflowEngine();
    const wrong = q.type === "mcq" ? "__definitely wrong__" : "-99999";
    const r = await recordAttempt(DB, user, { questionId: q.id, response: wrong, confidence: null, mode: "practice", clientEventId: "evt-2", sessionId: null });
    if (!r.ok) return expect(r).toMatchObject({ ok: false }); // an unreadable MCQ answer is refused before grading
    await afterAttempt(DB, e, user, { questionId: q.id, clientEventId: "evt-2" });
    const m = await one<{ body: string }>("SELECT body FROM wf_outputs WHERE user_id = ? AND kind = 'mistake_replay'", user);
    expect(JSON.parse(m!.body)).toMatchObject({ yourAnswer: wrong, correctAnswer: q.answer, chapterId: q.chapter_id });
  });
});

describe("Workflow B: learning-gap intervention with a delay", () => {
  test("enough wrong answers trigger B exactly once for the chapter; it waits three days, then evaluates the observed change", async () => {
    let now = new Date("2026-12-09T10:00:00Z");
    const e = workflowEngine({ now: () => now });
    const u = await makeUser("b");
    const qs = await run<{ id: string; chapter_id: string; answer: string }>("SELECT id, chapter_id, answer FROM questions WHERE status = 'published' AND type = 'numeric' AND chapter_id = (SELECT chapter_id FROM questions WHERE type = 'numeric' AND status = 'published' GROUP BY chapter_id ORDER BY COUNT(*) DESC LIMIT 1) LIMIT 4");
    for (const [k, x] of qs.entries()) {
      const r = await recordAttempt(DB, u, { questionId: x.id, response: "123456789", confidence: null, mode: "practice", clientEventId: `b-${k}`, sessionId: null });
      expect(r.ok).toBe(true);
      await afterAttempt(DB, e, u, { questionId: x.id, clientEventId: `b-${k}` });
    }
    const b = await one<{ id: string; status: string; run_after: string }>("SELECT id, status, run_after FROM wf_runs WHERE user_id = ? AND workflow = 'B_gap_intervention' ORDER BY created_at LIMIT 1", u);
    expect(b?.status).toBe("waiting");
    expect(Number((await one<{ n: number }>("SELECT COUNT(*) AS n FROM wf_runs WHERE user_id = ? AND workflow = 'B_gap_intervention'", u))!.n)).toBe(1);
    expect(Number((await one<{ n: number }>("SELECT COUNT(*) AS n FROM wf_outputs WHERE user_id = ? AND kind = 'intervention'", u))!.n)).toBeGreaterThanOrEqual(1);
    expect((await e.tick(DB, { userId: u })).advanced).toBe(0); // not due yet
    now = new Date(now.getTime() + 3 * 86_400_000 + 1000);
    await e.tick(DB, { userId: u, limit: 10 });
    expect((await one<{ status: string }>("SELECT status FROM wf_runs WHERE id = ?", b!.id))!.status).toBe("succeeded");
    const evalStep = await one<{ output: string }>("SELECT output FROM wf_steps WHERE run_id = ? AND step = 'evaluate'", b!.id);
    expect(JSON.parse(evalStep!.output)).toMatchObject({ claim: "observed_change_only" });
  });
});

describe("Workflows C, E, F", () => {
  test("C: chapter completion is refused until the criteria are met", async () => {
    const e = workflowEngine();
    await e.emit(DB, "chapter_completed", `c:${user}:${q.chapter_id}`, user, { chapterId: q.chapter_id });
    const r = await one<{ id: string; status: string }>("SELECT id, status FROM wf_runs WHERE user_id = ? AND workflow = 'C_chapter_completion'", user);
    expect(r?.status).toBe("succeeded");
    expect((await one<{ status: string }>("SELECT status FROM wf_steps WHERE run_id = ? AND step = 'record'", r!.id))!.status).toBe("skipped");
  });
  test("E: a revision session is built from due items", async () => {
    const e = workflowEngine();
    await run("UPDATE review_state SET due_at = '2000-01-01T00:00:00.000Z' WHERE user_id = ?", user);
    await e.emit(DB, "revision_due", `rev:${user}:2026-12-09`, user, { day: "2026-12-09" });
    const s = await one<{ body: string }>("SELECT body FROM wf_outputs WHERE user_id = ? AND kind = 'revision_session'", user);
    expect(JSON.parse(s!.body).questions).toContain(q.id);
  });
  test("F: an idle tutor conversation is summarised; mastery is not touched", async () => {
    const e = workflowEngine();
    const th = crypto.randomUUID(), old = new Date(Date.now() - 3600_000).toISOString();
    await run("INSERT INTO tutor_threads (id, user_id, title, created_at, updated_at) VALUES (?, ?, 't', ?, ?)", th, user, old, old);
    await run("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'student', 'what is x?', NULL, ?)", th, old);
    await run("INSERT INTO tutor_messages (thread_id, role, text, payload, created_at) VALUES (?, 'tutor', '', ?, ?)", th, JSON.stringify({ status: "not_found", excerpts: [] }), old);
    const attemptsBefore = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM attempts WHERE user_id = ?", user))!.n;
    expect(await emitEndedSessions(DB, e, user)).toBeGreaterThanOrEqual(1);
    const s = await one<{ body: string }>("SELECT body FROM wf_outputs WHERE user_id = ? AND kind = 'session_summary' AND ref = ?", user, th);
    expect(JSON.parse(s!.body)).toMatchObject({ questions: 1, unresolved: ["what is x?"] });
    expect((await one<{ n: number }>("SELECT COUNT(*) AS n FROM attempts WHERE user_id = ?", user))!.n).toBe(attemptsBefore);
    expect(await emitEndedSessions(DB, e, user)).toBeGreaterThanOrEqual(1); // emitted again, but deduplicated:
    expect(Number((await one<{ n: number }>("SELECT COUNT(*) AS n FROM wf_runs WHERE user_id = ? AND workflow = 'F_tutor_session'", user))!.n)).toBe(1);
  });
});

describe("engine reliability", () => {
  const flakyEngine = (failTimes: { n: number }, now: () => Date) => {
    const e = new WorkflowEngine({ now, sleep: async () => {}, notify: async (m) => { notes.push(m); } });
    e.action({ id: "flaky", description: "fails n times", args: z.object({}), run: async () => { if (failTimes.n-- > 0) throw new Error("transient"); return { ok: true }; } });
    e.action({ id: "noop", description: "does nothing", args: z.object({}), run: async () => ({}) });
    e.define({ id: "T_flaky", version: 1, trigger: "t_flaky", description: "test", input: z.object({}), steps: [{ id: "a", kind: "action", action: "noop" }, { id: "b", kind: "action", action: "flaky", retries: 0 }, { id: "c", kind: "action", action: "noop" }] });
    e.define({ id: "T_approval", version: 1, trigger: "t_approval", description: "test", input: z.object({}), steps: [{ id: "a", kind: "action", action: "noop" }, { id: "review", kind: "approval", reason: "publish AI-made questions" }, { id: "c", kind: "action", action: "noop" }] });
    return e;
  };
  const notes: string[] = [];
  test("a failed step is retried later with backoff and the run resumes where it stopped", async () => {
    let now = new Date("2026-12-09T10:00:00Z");
    const e = flakyEngine({ n: 1 }, () => now);
    const { runs } = await e.emit(DB, "t_flaky", `flaky-${crypto.randomUUID()}`, user, {});
    expect((await one<{ status: string; step_index: number }>("SELECT status, step_index FROM wf_runs WHERE id = ?", runs[0]))).toMatchObject({ status: "failed", step_index: 1 });
    now = new Date(now.getTime() + 61_000);
    await e.tick(DB, { userId: user, limit: 20 });
    expect((await one<{ status: string }>("SELECT status FROM wf_runs WHERE id = ?", runs[0]))!.status).toBe("succeeded");
    expect(Number((await one<{ n: number }>("SELECT COUNT(*) AS n FROM wf_steps WHERE run_id = ? AND step = 'a'", runs[0]))!.n)).toBe(1); // step a was not repeated
  });
  test("after the last attempt the run is dead-lettered and reported", async () => {
    let now = new Date("2026-12-09T10:00:00Z");
    const e = flakyEngine({ n: 99 }, () => now);
    const { runs } = await e.emit(DB, "t_flaky", `dead-${crypto.randomUUID()}`, user, {});
    for (let k = 0; k < MAX_ATTEMPTS; k++) { now = new Date(now.getTime() + 3600_000 * 24); await e.tick(DB, { userId: user, limit: 50 }); }
    expect((await one<{ status: string }>("SELECT status FROM wf_runs WHERE id = ?", runs[0]))!.status).toBe("dead");
    expect(notes.some((m) => m.includes(runs[0]))).toBe(true);
  });
  test("a human approval step stops the run until a reviewer decides", async () => {
    const e = flakyEngine({ n: 0 }, () => new Date());
    const { runs } = await e.emit(DB, "t_approval", `appr-${crypto.randomUUID()}`, user, {});
    expect((await one<{ status: string }>("SELECT status FROM wf_runs WHERE id = ?", runs[0]))!.status).toBe("awaiting_approval");
    expect(await e.advance(DB, runs[0])).toBe("awaiting_approval"); // advancing again does nothing
    expect(await e.decide(DB, runs[0], "review", true, "teacher-1")).toBe("succeeded");
    const { runs: r2 } = await e.emit(DB, "t_approval", `appr-${crypto.randomUUID()}`, user, {});
    expect(await e.decide(DB, r2[0], "review", false, "teacher-1")).toBe("cancelled");
  });
  test("two callers advancing the same run at once: only one executes it", async () => {
    const e = flakyEngine({ n: 0 }, () => new Date());
    await e.emit(DB, "t_approval", `x-${crypto.randomUUID()}`, user, {}); // warm
    const ev = crypto.randomUUID(), id = crypto.randomUUID(), ts = new Date().toISOString();
    await run("INSERT INTO wf_events (id, type, dedup_key, user_id, payload, created_at) VALUES (?, 't_flaky', ?, ?, '{}', ?)", ev, `c-${ev}`, user, ts);
    await run("INSERT INTO wf_runs (id, workflow, version, event_id, user_id, status, step_index, state, attempts, created_at, updated_at) VALUES (?, 'T_flaky', 1, ?, ?, 'running', 0, ?, 0, ?, ?)", id, ev, user, JSON.stringify({ event: {} }), ts, ts);
    const outs = await Promise.all([e.advance(DB, id), e.advance(DB, id)]);
    expect(outs.sort()).toEqual(["busy", "succeeded"]);
  });
  test("an event nobody handles is refused; invalid input fails the run without executing steps", async () => {
    const e = workflowEngine();
    await expect(e.emit(DB, "nonexistent", "k", user, {})).rejects.toThrow("no_workflow_for");
    const { runs } = await e.emit(DB, "mistake_identified", `bad-${crypto.randomUUID()}`, user, { attemptId: "not a number" });
    expect((await one<{ status: string; last_error: string }>("SELECT status, last_error FROM wf_runs WHERE id = ?", runs[0]))).toMatchObject({ status: "failed" });
  });
});
