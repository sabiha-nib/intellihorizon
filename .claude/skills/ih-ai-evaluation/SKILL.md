---
name: ih-ai-evaluation
description: Evaluate IntelliHorizon AI behaviour with reproducible datasets: intent and Banglish understanding, retrieval relevance, citation correctness, maths accuracy and regressions, reporting only measured numbers.
when_to_use: Use when asked whether the tutor or a model is good enough, before/after a change, or to build an evaluation set.
---

# Ai Evaluation

**Scope:** Evaluation datasets, runners and reports.

## Inputs
- The behaviour to measure and the baseline.

## Procedure
1. Use or extend `app/data/ai-eval/cases.json`, `app/tests/retrieval-eval-queries.ts`, `app/tests/eval.ai.mjs`.
2. Write keyed, deterministic checks (expected chapter ids, required terms, numeric answers, JSON shape). Avoid model-judged scores unless approved.
3. Run on mock providers for logic and on live providers only with approval; label every result mock or live.
4. Compare with the previous report and list regressions first.
5. Save the report under `app/docs/` with date, commit and exact commands.

## Outputs
A dated report with counts, failures and the command to reproduce it.

## Quality checks
- No improvement figure for students is claimed from system tests.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
