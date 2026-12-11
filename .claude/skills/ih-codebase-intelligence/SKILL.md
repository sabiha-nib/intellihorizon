---
name: ih-codebase-intelligence
description: Map the IntelliHorizon repository for a task: where the code lives, data flow, dependencies, tests that cover it, and debt to avoid touching.
when_to_use: Use before changing code you have not read in this session, or when asked how something works.
---

# Codebase Intelligence

**Scope:** Read-only investigation.

## Inputs
- The task or the code area.

## Procedure
1. Start from the entry point: server functions in `app/src/lib/api/*.functions.ts`, pages in `app/src/routes/`, shared logic in `app/src/lib/{curriculum,learning,ai,agents,workflows}/`.
2. Trace data: which tables (`app/supabase/migrations/*.sql`), which registry data (`app/src/lib/curriculum/registry.ts`, `data/grade*-books.json`).
3. Find the tests: `rg -l "<function name>" app/tests`. Note unit (`*.unit.test.ts`), Postgres (`*.pg.test.ts`, run with `app/tests/run-pg-unit.sh`) and e2e (`app/tests/e2e.*.mjs`).
4. Note conventions to keep: SQLite-style SQL translated to Postgres by `app/src/lib/db/translate.ts`; `ih_app` role + RLS + revoke in every migration; server functions return `{ ok: false, code }` on failure; JSON-serialisable results.
5. List debt you will not touch and why.

## Outputs
A map: files, tables, tests, conventions, and the smallest change surface for the task.

## Quality checks
- Every claim cites a file path you opened.
- No file is modified.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
