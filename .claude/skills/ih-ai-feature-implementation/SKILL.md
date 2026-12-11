---
name: ih-ai-feature-implementation
description: Implement an IntelliHorizon AI feature end to end: server function, deterministic logic, model calls through the orchestrator, persistence, UI in the universe shell, and failure handling.
when_to_use: Use when building a designed feature into working code (backend and frontend).
---

# Ai Feature Implementation

**Scope:** Application code in app/src.

## Inputs
- The design (contracts, tables, failure rules).

## Procedure
1. Server: a `createServerFn` in `app/src/lib/api/`, with a guard (`sameOrigin`, `currentUser`, `rateLimit`) and `{ ok: false, code }` failures. Results must be JSON-serialisable.
2. Logic in `app/src/lib/<area>/` as pure functions where possible, unit-tested.
3. Model calls only via `generate()`/`explain()`; no new provider keys; respect daily caps.
4. UI: a route in `app/src/routes/` using `Frame` and `components/universe/ui`; bilingual text via `tx()`; add to `modules.ts` (never to `Home.tsx`).
5. Run `npx tsc --noEmit -p .`, unit tests, then a focused e2e.

## Outputs
Working feature with tests.

## Quality checks
- Works with no AI provider configured (honest fallback).
- Students only ever see their own data.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
