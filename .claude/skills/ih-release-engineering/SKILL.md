---
name: ih-release-engineering
description: Prepare an IntelliHorizon release candidate: clean branch history, migration order, configuration check, quality gates, deployment and rollback instructions for the owner.
when_to_use: Use only when the owner asks to prepare a release or deployment.
disable-model-invocation: true
---

# Release Engineering

**Scope:** Release preparation; the owner performs or approves every production step.

## Inputs
- The branch to release and the production state (read-only checks).

## Procedure
1. Branch from the release line, never from history containing removed features (check `git merge-base --is-ancestor 71eb770 HEAD` is false).
2. List migrations not yet in production (`SELECT name FROM ih_migrations` read-only) in apply order.
3. Run every gate: `tsc`, unit, Postgres, e2e regression; record counts.
4. Write the order: database first, then push/deploy, then content imports; plus rollback for each step.
5. Package the branch (bundle + source zip) and ask the owner for each production action by name.

## Outputs
Release notes, gate results, ordered owner checklist, rollback plan.

## Quality checks
- Nothing is pushed, deployed or migrated without the owner's yes for that action.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
