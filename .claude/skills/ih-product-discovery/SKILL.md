---
name: ih-product-discovery
description: Turn an IntelliHorizon feature request into a problem statement, users, existing-feature overlap, acceptance criteria and constraints before any design or code.
when_to_use: Use at the start of a new feature, a vague request, or a large brief ("build X", "add Y for students").
---

# Product Discovery

**Scope:** Requirements only. No code, no schema changes.

## Inputs
- The request, verbatim.
- `app/docs/` (latest LAUNCH-READINESS, GAP-CLOSURE, AI-ECOSYSTEM reports) and `app/src/components/universe/modules.ts` (feature list).

## Procedure
1. Restate the request in one sentence and list who it is for (Class 6-10 NCTB students, admin/reviewer, owner).
2. Find what already exists: search `modules.ts`, `app/src/routes/`, `app/src/lib/api/` for the feature's nouns. Record reuse candidates with file paths.
3. Write acceptance criteria as observable checks ("a Class 10 student sees ...", "a duplicate event does not ..."), each testable by a unit or e2e test.
4. List constraints that apply: scope (Bangla Version, Classes 6-10), the safety rules below, data the feature needs and whether it exists (books, passages, questions).
5. List open decisions that only the owner can make (data not supplied, paid services, product scope) as questions, not assumptions.

## Outputs
A short brief: problem, users, reuse list (paths), acceptance criteria, constraints, open decisions.

## Quality checks
- Every criterion is observable and testable.
- Every reuse candidate is a real path (checked with `ls`/`rg`).
- Missing data is named as missing, never filled in.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
