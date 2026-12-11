---
name: ih-multi-agent-engineering
description: Add or change an IntelliHorizon agent or plan in the custom framework (app/src/lib/agents): registry entry, zod contracts, tools, supervisor plan, budgets, and trace tests.
when_to_use: Use when work touches app/src/lib/agents, a new orchestrated task type, or an agent's tools or permissions.
---

# Multi Agent Engineering

**Scope:** The agent framework and the tasks built on it.

## Inputs
- The task type and which agents it needs (only those needed).

## Procedure
1. Read `framework.ts` (registry, `execute`, budgets), `agents.ts` (specs), `supervisor.ts` (plans), `runtime.server.ts` (live wiring), `store.server.ts` (traces).
2. Prefer a deterministic agent. Mark `kind: "llm"` only when a model is required; LLM agents call `ctx.chargeModel()` before calling the orchestrator.
3. Declare every tool the agent uses in `tools`; register tools with zod args. Never let an agent call an undeclared tool.
4. Add the plan to `planFor()` as static data with `dependsOn`, `when`, `optional`. Plans can't add steps at run time.
5. Test in `app/tests/agents.unit.test.ts`: registration, routing, ordering, failure, budget, permission and the expected trace. Run `bun test tests/agents.unit.test.ts` in `app/`.

## Outputs
Agent/plan code and passing tests that show the trace.

## Quality checks
- `validatePlan` passes for every plan.
- Traces store no student text (inputs are not persisted).
- Mocked LLM agents are labelled as test doubles in test names.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
