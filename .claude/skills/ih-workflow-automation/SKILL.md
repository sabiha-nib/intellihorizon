---
name: ih-workflow-automation
description: Add or change an IntelliHorizon workflow in the app-native engine (app/src/lib/workflows): trigger, typed input, fixed actions, delays, approvals, idempotency and recovery tests.
when_to_use: Use when student activity should trigger follow-up work (assessment, mastery change, chapter completion, mistakes, revision, tutor sessions).
---

# Workflow Automation

**Scope:** The workflow engine and definitions.

## Inputs
- The trigger event, its dedup key, and the actions.

## Procedure
1. Read `engine.ts` (events, runs, steps, retries, dead-letter, approvals, `tick`) and `definitions.ts` (actions, workflows A-F).
2. Give every trigger a dedup key derived from the source row (e.g. `attempt:<id>`). One run per (workflow, event).
3. Actions are fixed functions with zod args. Grading, XP and the review schedule stay in `recordAttempt`; a workflow may verify them, never write them.
4. Delays become `waiting` runs advanced by `tick()` (called on student requests and `/api/cron/workflows`). Human review uses an `approval` step.
5. Test in `app/tests/workflows.pg.test.ts` with `app/tests/run-pg-unit.sh`: duplicate event, retry then resume, dead-letter, approval, concurrent advance.

## Outputs
Workflow code and passing Postgres tests.

## Quality checks
- A duplicate delivery changes nothing.
- No workflow infers mastery from reading or from a tutor conversation.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
