---
name: ih-system-architecture
description: Design a change to IntelliHorizon: component boundaries, typed data contracts, failure modes and trade-offs, preferring modules inside the existing app over new services.
when_to_use: Use when a feature needs new modules, tables, endpoints or cross-feature flows.
---

# System Architecture

**Scope:** Design notes and interfaces; no production changes.

## Inputs
- The brief from ih-product-discovery and the map from ih-codebase-intelligence.

## Procedure
1. Choose the simplest placement: a module under `app/src/lib/`, a server function, a route. A new service needs a measured reason.
2. Define contracts with zod (inputs, outputs, events) and the tables they touch. Migrations are additive (`CREATE ... IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) and follow the `ih_app`/RLS pattern.
3. List failure modes: provider down, timeout, duplicate request, partial write, missing data, another student's data. Give each a handling rule.
4. Decide deterministic vs model: grading, mastery, routing, scheduling are deterministic; a model only explains, reads images or rewrites wording.
5. Record trade-offs and the alternative you rejected.

## Outputs
Interfaces, table changes, failure-mode table, decision record.

## Quality checks
- Every model call goes through `app/src/lib/ai/orchestrator.server.ts`.
- No student data leaves the app unless a feature needs it.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
