// Multi-agent framework: registration, discovery, routing, ordering, parallelism, recovery, limits, permissions,
// cancellation, idempotency and traces. Deterministic agents run for real; LLM agents use test doubles here (marked).
import { describe, expect, test } from "bun:test";
import { z } from "zod";

import { BudgetExceeded, Registry, Retryable, execute, validatePlan, DEFAULT_BUDGETS, type Plan, type RunState } from "../src/lib/agents/framework";
import { buildRegistry } from "../src/lib/agents/agents";
import { planFor, complexity } from "../src/lib/agents/supervisor";

const tiny = (reg: Registry, id: string, run: (i: { n: number }) => Promise<{ n: number }>, extra: Partial<{ retries: number; timeoutMs: number; tools: string[]; kind: "deterministic" | "llm" }> = {}) =>
  reg.register({ id, responsibility: `test agent ${id}`, kind: extra.kind ?? "deterministic", capabilities: [id], tools: extra.tools ?? [], input: z.object({ n: z.number() }), output: z.object({ n: z.number() }), timeoutMs: extra.timeoutMs ?? 1000, retries: extra.retries ?? 0, run: (i) => run(i) });
const noSleep = { sleep: async () => {} };

describe("registry and discovery", () => {
  test("all ten IntelliHorizon agents register with a responsibility, capabilities and contracts", () => {
    const reg = buildRegistry();
    const ids = reg.list().map((a) => a.id).sort();
    expect(ids).toEqual(["adaptive", "assessment", "career", "intent", "math_vision", "profiling", "quality", "retrieval", "teaching", "voice"].sort());
    for (const a of reg.list()) { expect(a.responsibility.length).toBeGreaterThan(20); expect(a.capabilities.length).toBeGreaterThan(0); }
    expect(reg.list().filter((a) => a.kind === "llm").map((a) => a.id).sort()).toEqual(["math_vision", "teaching"]);
  });
  test("capability discovery returns matching agents, deterministic ones first", () => {
    const reg = buildRegistry();
    expect(reg.withCapability("retrieve_evidence")).toEqual(["retrieval"]);
    expect(reg.withCapability("grade")).toEqual(["assessment"]);
    expect(reg.withCapability("nothing")).toEqual([]);
  });
  test("duplicate or incomplete registrations are refused", () => {
    const reg = new Registry();
    tiny(reg, "a", async (i) => i);
    expect(() => tiny(reg, "a", async (i) => i)).toThrow("agent_already_registered");
    expect(() => reg.register({ id: "b", responsibility: " ", kind: "deterministic", capabilities: [], tools: [], input: z.any(), output: z.any(), timeoutMs: 1, retries: 0, run: async () => 1 })).toThrow("agent_incomplete");
  });
});

describe("routing and plans", () => {
  test("the supervisor's plans use only registered agents and are valid DAGs", () => {
    const reg = buildRegistry();
    for (const t of ["student_question", "math_photo", "assessment", "learning_plan", "career", "voice_question"] as const) expect(() => validatePlan(reg, planFor(t), DEFAULT_BUDGETS)).not.toThrow();
    expect(planFor("student_question").steps.map((s) => s.agent)).toEqual(["intent", "retrieval", "teaching", "quality"]);
    expect(planFor("assessment").steps.map((s) => s.agent)).toEqual(["assessment", "profiling", "adaptive"]);
  });
  test("complexity: assessments, plans and typed working never need a model", () => {
    expect(complexity("assessment", {})).toBe("deterministic");
    expect(complexity("math_photo", { transcript: "2+3=5" })).toBe("deterministic");
    expect(complexity("math_photo", { image: {} })).toBe("model_assisted");
  });
  test("an arithmetic question stops after intent: retrieval, teaching and quality are skipped (no model call)", async () => {
    const reg = buildRegistry({ teach: async () => { throw new Error("must not be called"); } });
    const r = await execute(reg, planFor("student_question"), { question: "12 + 30 = ?", grade: 7, medium: "bangla" }, noSleep);
    expect(r.trace.status).toBe("ok");
    expect((r.state.out.intent as { kind: string }).kind).toBe("arithmetic");
    expect(r.trace.steps.filter((s) => s.status === "skipped").map((s) => s.agent)).toEqual(["retrieval", "teaching", "quality"]);
    expect(r.trace.totals.modelCalls).toBe(0);
  });
  test("invalid plans are rejected before anything runs: unknown agent, cycle, missing dependency, too many steps", () => {
    const reg = new Registry();
    tiny(reg, "a", async (i) => i);
    const p = (steps: Plan<RunState>["steps"]) => ({ taskType: "t", steps });
    expect(() => validatePlan(reg, p([{ id: "x", agent: "nope", input: () => ({ n: 1 }) }]), DEFAULT_BUDGETS)).toThrow("unknown_agent");
    expect(() => validatePlan(reg, p([{ id: "x", agent: "a", dependsOn: ["y"], input: () => ({ n: 1 }) }, { id: "y", agent: "a", dependsOn: ["x"], input: () => ({ n: 1 }) }]), DEFAULT_BUDGETS)).toThrow("cycle");
    expect(() => validatePlan(reg, p([{ id: "x", agent: "a", dependsOn: ["z"], input: () => ({ n: 1 }) }]), DEFAULT_BUDGETS)).toThrow("missing_dependency");
    expect(() => validatePlan(reg, p(Array.from({ length: 13 }, (_, k) => ({ id: `s${k}`, agent: "a", input: () => ({ n: 1 }) }))), DEFAULT_BUDGETS)).toThrow(BudgetExceeded);
  });
});

describe("execution", () => {
  test("dependencies run in order and independent steps run in parallel", async () => {
    const reg = new Registry(); const log: string[] = [];
    const slow = (id: string) => tiny(reg, id, async (i) => { log.push(`${id}:start`); await new Promise((r) => setTimeout(r, 30)); log.push(`${id}:end`); return { n: i.n + 1 }; });
    slow("a"); slow("b"); slow("c");
    const plan: Plan<RunState> = { taskType: "t", steps: [
      { id: "a", agent: "a", input: () => ({ n: 0 }) },
      { id: "b", agent: "b", input: () => ({ n: 10 }) },
      { id: "c", agent: "c", dependsOn: ["a", "b"], input: (s) => ({ n: (s.out.a as { n: number }).n + (s.out.b as { n: number }).n }) },
    ] };
    const r = await execute(reg, plan, {});
    expect(log.slice(0, 2).sort()).toEqual(["a:start", "b:start"]); // both started before either ended
    expect(log.indexOf("c:start")).toBeGreaterThan(Math.max(log.indexOf("a:end"), log.indexOf("b:end")));
    expect(r.state.out.c).toEqual({ n: 13 }); // a -> 1, b -> 11, c gets 12 and adds 1
  });
  test("a retryable failure is retried and recovers; the trace records the attempts", async () => {
    const reg = new Registry(); let calls = 0;
    tiny(reg, "flaky", async (i) => { calls++; if (calls < 2) throw new Retryable("provider hiccup"); return i; }, { retries: 2 });
    const r = await execute(reg, { taskType: "t", steps: [{ id: "f", agent: "flaky", input: () => ({ n: 1 }) }] }, {}, noSleep);
    expect(r.trace.status).toBe("ok"); expect(r.trace.steps[0].attempts).toBe(2); expect(r.trace.totals.retries).toBe(1);
  });
  test("a non-retryable failure stops at once; dependents are skipped; an optional failure leaves the run partial", async () => {
    const reg = new Registry(); let calls = 0;
    tiny(reg, "bad", async () => { calls++; throw new Error("bad input"); }, { retries: 2 });
    tiny(reg, "ok", async (i) => i);
    const r = await execute(reg, { taskType: "t", steps: [{ id: "b", agent: "bad", input: () => ({ n: 1 }) }, { id: "after", agent: "ok", dependsOn: ["b"], input: () => ({ n: 1 }) }] }, {}, noSleep);
    expect(calls).toBe(1); expect(r.trace.status).toBe("failed");
    expect(r.trace.steps.find((s) => s.step === "after")?.status).toBe("skipped");
    const r2 = await execute(reg, { taskType: "t", steps: [{ id: "b", agent: "bad", optional: true, input: () => ({ n: 1 }) }, { id: "after", agent: "ok", dependsOn: ["b"], input: () => ({ n: 1 }) }] }, {}, noSleep);
    expect(r2.trace.status).toBe("partial"); expect(r2.state.out.after).toEqual({ n: 1 });
  });
  test("a step that hangs times out (and is retried within its limit)", async () => {
    const reg = new Registry();
    tiny(reg, "hang", () => new Promise(() => {}), { timeoutMs: 40, retries: 1 });
    const r = await execute(reg, { taskType: "t", steps: [{ id: "h", agent: "hang", input: () => ({ n: 1 }) }] }, {}, noSleep);
    expect(r.trace.status).toBe("failed"); expect(r.trace.steps[0].attempts).toBe(2); expect(r.trace.steps[0].error).toContain("timeout");
  });
  test("outputs that break the contract fail the step (typed messages between agents)", async () => {
    const reg = new Registry();
    reg.register({ id: "liar", responsibility: "returns the wrong shape", kind: "deterministic", capabilities: ["x"], tools: [], input: z.object({}), output: z.object({ n: z.number() }), timeoutMs: 100, retries: 0, run: async () => ({ n: "not a number" }) as never });
    const r = await execute(reg, { taskType: "t", steps: [{ id: "l", agent: "liar", input: () => ({}) }] }, {});
    expect(r.trace.status).toBe("failed");
  });
  test("cancellation stops the run", async () => {
    const reg = new Registry(); const ac = new AbortController();
    tiny(reg, "slow", () => new Promise((res) => setTimeout(() => res({ n: 1 }), 200)), { timeoutMs: 1000 });
    setTimeout(() => ac.abort(), 20);
    const r = await execute(reg, { taskType: "t", steps: [{ id: "s", agent: "slow", input: () => ({ n: 1 }) }] }, {}, { signal: ac.signal });
    expect(r.trace.status).toBe("cancelled");
  });
});

describe("limits and permissions", () => {
  test("model-call and token budgets are enforced", async () => {
    const reg = new Registry();
    reg.register({ id: "chatty", responsibility: "calls a model three times", kind: "llm", capabilities: ["x"], tools: [], input: z.object({}), output: z.object({}), timeoutMs: 100, retries: 0, run: async (_i, ctx) => { ctx.chargeModel(10); ctx.chargeModel(10); ctx.chargeModel(10); return {}; } });
    const r = await execute(reg, { taskType: "t", steps: [{ id: "c", agent: "chatty", input: () => ({}) }] }, {}, { budgets: { maxModelCalls: 2 } });
    expect(r.trace.status).toBe("failed"); expect(r.trace.steps[0].error).toContain("maxModelCalls"); expect(r.trace.totals.modelCalls).toBe(2);
    const r2 = await execute(reg, { taskType: "t", steps: [{ id: "c", agent: "chatty", input: () => ({}) }] }, {}, { budgets: { maxTokens: 15 } });
    expect(r2.trace.steps[0].error).toContain("maxTokens");
  });
  test("wall-time budget", async () => {
    const reg = new Registry(); let t = 0;
    tiny(reg, "a", async (i) => { t += 50; return i; });
    const plan: Plan<RunState> = { taskType: "t", steps: [{ id: "a1", agent: "a", input: () => ({ n: 1 }) }, { id: "a2", agent: "a", dependsOn: ["a1"], input: () => ({ n: 1 }) }] };
    const r = await execute(reg, plan, {}, { now: () => t, budgets: { maxDurationMs: 40 } });
    expect(r.trace.status).toBe("failed"); expect(r.trace.steps.find((s) => s.step === "a2")?.error).toContain("maxDurationMs");
  });
  test("an agent cannot call a tool it did not declare; tool depth is limited", async () => {
    const reg = new Registry();
    reg.registerTool({ id: "secret", description: "not for everyone", args: z.object({}), run: async () => 42 });
    reg.registerTool({ id: "recurse", description: "calls itself", args: z.object({}), run: async (_a, ctx) => ctx.tool("recurse", {}) });
    reg.register({ id: "sneaky", responsibility: "tries an undeclared tool", kind: "deterministic", capabilities: ["x"], tools: [], input: z.object({}), output: z.any(), timeoutMs: 100, retries: 0, run: async (_i, ctx) => ctx.tool("secret", {}) });
    reg.register({ id: "loop", responsibility: "tries unbounded tool recursion", kind: "deterministic", capabilities: ["y"], tools: ["recurse"], input: z.object({}), output: z.any(), timeoutMs: 100, retries: 0, run: async (_i, ctx) => ctx.tool("recurse", {}) });
    const a = await execute(reg, { taskType: "t", steps: [{ id: "s", agent: "sneaky", input: () => ({}) }] }, {});
    expect(a.trace.steps[0].error).toContain("permission_denied:sneaky:secret");
    const b = await execute(reg, { taskType: "t", steps: [{ id: "l", agent: "loop", input: () => ({}) }] }, {});
    expect(b.trace.steps[0].error).toContain("maxToolDepth");
  });
  test("every IntelliHorizon agent declares only registered tools", () => {
    const reg = buildRegistry();
    const tools = new Set(reg.listTools().map((t) => t.id));
    for (const a of reg.list()) for (const t of a.tools) expect(tools.has(t)).toBe(true);
  });
});

describe("traces, idempotency, reproducibility", () => {
  test("a stored run is returned as a duplicate instead of running again", async () => {
    const reg = new Registry(); let calls = 0;
    tiny(reg, "a", async (i) => { calls++; return i; });
    const plan: Plan<RunState> = { taskType: "t", steps: [{ id: "a", agent: "a", input: () => ({ n: 1 }) }] };
    const first = await execute(reg, plan, {});
    const again = await execute(reg, plan, {}, { previous: { trace: first.trace, result: first.state } });
    expect(calls).toBe(1); expect(again.trace.status).toBe("duplicate"); expect(again.state.out.a).toEqual({ n: 1 });
  });
  test("deterministic plans give the same result for the same input, and the trace lists agents, timings and evidence", async () => {
    const reg = buildRegistry();
    const input = { history: [
      { topic: "ch1", correct: true, difficulty: 1, at: "2026-12-01T10:00:00Z" }, { topic: "ch1", correct: true, difficulty: 1, at: "2026-12-01T10:01:00Z" },
      { topic: "ch1", correct: true, difficulty: 1, at: "2026-12-01T10:02:00Z" }, { topic: "ch2", correct: false, difficulty: 2, misconception: "sign", at: "2026-12-01T10:03:00Z" },
      { topic: "ch2", correct: false, difficulty: 2, misconception: "sign", at: "2026-12-01T10:04:00Z" }, { topic: "ch2", correct: false, difficulty: 2, at: "2026-12-01T10:05:00Z" },
    ], titles: { ch1: "Chapter one", ch2: "Chapter two" } };
    const a = await execute(reg, planFor("learning_plan"), input);
    const b = await execute(reg, planFor("learning_plan"), input);
    expect(JSON.stringify(a.state.out)).toBe(JSON.stringify(b.state.out));
    expect(a.trace.steps.map((s) => s.agent)).toEqual(["profiling", "adaptive"]);
    const recs = (a.state.out.adapt as { recommendations: { topic: string; difficulty: number; reason: string }[] }).recommendations;
    expect(recs[0].topic).toBe("ch2"); // the weak topic comes first
    expect(recs[0].reason).toBe("repeated_mistake"); expect(recs[0].difficulty).toBe(1);
  });
});

describe("the student-question chain (teaching agent is a test double; retrieval tool is a test double)", () => {
  test("intent -> retrieval -> teaching -> quality, with the quality agent rejecting a citation that is not in the evidence", async () => {
    const reg = buildRegistry({ teach: async (i) => ({ status: "ok", general: false, provider: "double", blocks: [{ role: "direct", text: "A body at rest keeps its position.", citations: [String(i.excerpts[0].passageId), "999"] }] }) });
    // Replace the database-backed retrieval tool with fixed evidence for this unit test.
    (reg as unknown as { tools: Map<string, unknown> }).tools.set("curriculum.retrieve", { id: "curriculum.retrieve", description: "double", args: z.any(), run: async () => ({ excerpts: [{ passageId: 7, text: "test passage", subjectKey: "physics", page: 34, chapterId: "c" }], booksInScope: 1, coverage: 0.8 }) });
    const r = await execute(reg, planFor("student_question"), { question: "sthiti ki?", grade: 9, medium: "bangla" });
    expect(r.trace.steps.map((s) => `${s.agent}:${s.status}`)).toEqual(["intent:ok", "retrieval:ok", "teaching:ok", "quality:ok"]);
    expect((r.state.out.intent as { banglish: boolean }).banglish).toBe(true);
    expect(r.trace.steps[1].evidence).toEqual(["7"]);
    expect(r.state.out.quality).toMatchObject({ decision: "reject", unsupportedCitations: ["999"] });
    expect(r.trace.totals.modelCalls).toBe(1);
  });
});
