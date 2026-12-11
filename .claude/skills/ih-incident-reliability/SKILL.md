---
name: ih-incident-reliability
description: Investigate an IntelliHorizon failure: reproduce, read logs and traces (app_errors, ai_requests, agent_runs, wf_runs), find the root cause, recover safely and add a test that prevents a repeat.
when_to_use: Use when something broke for students, a workflow is dead-lettered, or errors spike.
---

# Incident Reliability

**Scope:** Diagnosis and code fixes; production data is read-only unless the owner approves a change.

## Inputs
- The symptom, time window and affected users (ids only).

## Procedure
1. Read-only evidence: `app_errors`, `ai_requests` (provider, status, latency), `agent_runs` (traces), `wf_runs`/`wf_steps` (status, last_error). Admin → AI shows the summaries.
2. Reproduce locally with synthetic data and the same inputs.
3. Fix the cause, not the symptom; add a regression test that fails before the fix.
4. Recovery: re-run safe, idempotent steps (workflow `tick`, `decide`); never hand-edit student records without approval.
5. Write a short incident note in `app/docs/` with cause, fix, test and follow-ups.

## Outputs
Root cause, fix, regression test, incident note.

## Quality checks
- No production write without the owner's approval.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
