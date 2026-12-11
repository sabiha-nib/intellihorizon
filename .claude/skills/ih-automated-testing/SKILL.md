---
name: ih-automated-testing
description: Write and run IntelliHorizon tests: bun unit tests, Postgres-backed tests, and Playwright end-to-end tests against a local server, including failure scenarios.
when_to_use: Use after any code change, or when asked to prove a feature works.
---

# Automated Testing

**Scope:** Tests in app/tests.

## Inputs
- The behaviour to test.

## Procedure
1. Unit: `app/tests/*.unit.test.ts` with `bun test` (pure logic, no network).
2. Postgres: `app/tests/*.pg.test.ts` via `app/tests/run-pg-unit.sh` (fresh local database with every migration).
3. End-to-end: build (`NITRO_PRESET=node-server bunx vite build`), start the server with mock AI on :8787, run `node tests/e2e.<area>.mjs`. Use synthetic accounts.
4. Cover failure paths: provider down, timeout, duplicate submit, wrong owner, empty data.
5. Report exact pass/fail counts from the run, and which tests used mock providers.

## Outputs
Passing tests and a count summary.

## Quality checks
- A test that passes against a mock is not reported as live verification.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
