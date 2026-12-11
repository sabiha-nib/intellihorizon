---
name: ih-local-llm-engineering
description: Evaluate and integrate local (on-device or self-hosted) language models for IntelliHorizon: runtime choice, benchmarks on NCTB-style Bangla, Banglish, English and maths items, the loopback-only local provider, and honest privacy claims.
when_to_use: Use when benchmarking models, changing the local provider, or deciding which tasks may run locally.
---

# Local Llm Engineering

**Scope:** Local inference and its routing; not cloud provider settings.

## Inputs
- Hardware facts (cores, RAM) measured on the machine; candidate models with licences.

## Procedure
1. Measure hardware first (`nproc`, `free -g`); never assume.
2. Run `app/scripts/local-llm/bench.py` against an OpenAI-compatible local server (llama.cpp `llama-server` or Ollama). It is resumable and writes raw outputs and scores.
3. Score with the keyed checks in the dataset; read a sample of raw outputs yourself. Record latency, tokens/s and server RSS.
4. Route only low-stakes tasks locally (query normalisation, intent, short drafts). Grading, maths checking and textbook-grounded answers stay on validated paths.
5. The local provider must stay on loopback; a developer's laptop is not a production service.

## Outputs
A benchmark table from real runs, a selection (or "none suitable") with reasons, provider changes with tests.

## Quality checks
- Results come from runs in this session; none are invented.
- Latency from one machine is not reported as another machine's.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
