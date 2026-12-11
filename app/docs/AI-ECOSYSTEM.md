# IntelliHorizon AI ecosystem: engineering report (9 Dec 2026)

Branch `feature/ai-ecosystem` (on top of `feature/class-9-10` and the 9 Dec release; no history containing the removed
MillionX features). Nothing has been pushed, deployed or applied to production. Every number below comes from a run in
this session; mocked runs are marked as mocked.

## A. Executive summary

Built and connected, all inside the existing app (no new services, no paid infrastructure):

1. **Agent framework** (`src/lib/agents/`): registry, zod-typed agent contracts, tool registry with per-agent
   permissions, a supervisor that picks a static plan per task type, an executor with dependency ordering, parallel
   steps, conditional and optional steps, retries with backoff, timeouts, cancellation, budgets (steps, wall time,
   model calls, tokens, retries, tool depth), human-approval steps, idempotent runs and stored traces. 10 agents.
2. **Workflow engine** (`src/lib/workflows/`): app-native, Postgres-backed; events with dedup keys, one run per
   (workflow, event), step records, resume after interruption, retry with backoff, dead-letter with an alert, delays,
   human approval, concurrent-advance protection. Workflows A-F are wired to every place an answer is recorded.
3. **Learner model** (`src/lib/learning/adaptive.ts`): evidence-based profile with confidence intervals, gradual
   difficulty adaptation, Bloom's Taxonomy activities, and score-change measurement that never claims causation.
4. **Local inference** (`src/lib/ai/local.server.ts` + `scripts/local-llm/`): loopback-only gateway for safe tasks,
   privacy mode, health checks, fallback; six open models benchmarked on a 4-core CPU sandbox (see E).
5. **AI-DLC skills** (`/.claude/skills/`): 14 focused project skills plus a structure/trigger test.
6. **AI Teacher integration**: the live tutor answer is now checked by the intent and quality agents and traced; the
   new Learning Coach page (`/coach`) shows next steps, Mistake Replay, interventions, revision, tutor-session
   summaries, an exact working checker (photo or typed) and a Career Navigator; admin sees agent and workflow health.

## B. Four-pillar matrix

| Pillar | What exists | Integration | Tests | Limitations |
|---|---|---|---|---|
| 1 Multi-agent | framework.ts, agents.ts, supervisor.ts, runtime.server.ts, store.server.ts | Live tutor answers (intent + quality, every answer); Learning Coach (learning_plan); working checker (math_photo); careers (career, parallel). The voice plan (`voiceTurn`) has no page calling it yet | agents.unit (20), e2e.coach, e2e.intellitutor (35/35 with the check in place) | Tutor retrieval and explanation are still the existing tested pipeline, run before the agent check, not re-expressed as agents. LLM agents verified on mock providers only. Voice is tested at engine level only. |
| 2 Workflows | engine.ts, definitions.ts (A-F), hooks.server.ts, `/api/cron/workflows` | Every graded answer (4 call sites); Coach page (sessions, revision, due runs, and a "done with this chapter" button that starts C) | workflows.pg (11 on real Postgres), e2e.coach | No background worker on Vercel: runs advance on students' requests or the cron route (needs `CRON_SECRET` and a Vercel cron entry, both owner decisions). The same cron route deletes agent traces after 30 days and step records of finished runs after 180 days; without the cron, these tables only grow (a concern on the Supabase Free tier's 500 MB). |
| 3 Local LLM | local.server.ts, bench kit | Tutor query understanding uses a configured local model first; privacy mode keeps that step local | local-llm.unit (8), live benchmark (E), live gateway check | Benchmarked on a 4-core x86 sandbox, not the M4 Mac; no model met the quality bar for Bangla (E). |
| 4 AI-DLC | 14 skills + README | Used as the procedure for this work (F) | skills.unit (32) | Auto-discovery in a live Claude Code session in this repo was not run. |

## C. Multi-agent architecture

| Agent | Kind | Responsibility | Tools |
|---|---|---|---|
| supervisor (`planFor`, `complexity`) | deterministic | picks the plan and whether a model is needed at all | - |
| intent | deterministic | language (Bangla / English / Banglish), intent, subject/book, search words, follow-ups; keeps the original text | - |
| retrieval | deterministic | approved NCTB passages in the student's own class, version and subject; evidence strength | curriculum.retrieve |
| teaching | LLM | explanation from the passages, or labelled general knowledge | (orchestrator) |
| quality | deterministic | citations must be retrieved passages; arithmetic must hold; no textbook claim without evidence | math.arithmetic_errors |
| assessment | deterministic | exact grading against the answer key, misconception | rules.grade |
| profiling | deterministic | per-topic mastery with evidence count, interval, trend, recurring mistakes | - |
| adaptive | deterministic | next difficulty (one step), next Bloom level, concrete activity | - |
| math_vision | LLM (reading only) | reads handwriting (vision provider), then exact step checks; unclear symbols shown back | math.check_working, math.check_algebra |
| voice | deterministic | cleans a speech transcript; splits answers into Bangla/English segments for speech | - |
| career | deterministic | exploratory pathways from interests, linked to the student's own chapters, with dated sources | career.catalog |

Execution patterns: sequential (intent -> retrieval -> teaching -> quality), parallel (career: profiling || career;
tutor check: intent || quality), conditional (`when`: arithmetic stops after intent; maths explanation only when a step
is wrong), hierarchical (supervisor chooses plans; agents call only declared tools), review (quality agent; workflow
approval steps), human-in-the-loop (`approval` steps; admin Approve/Reject).

Observability: every run stores a trace (`agent_runs`): task id, plan, per-step agent, status, attempts, timings, tool
calls, model calls, evidence ids, a short note; never the student's text or model reasoning. Admin → AI providers shows
success/failure rates, model calls, median time per task and per agent.

## D. Workflow automation

**Choice: application-native engine.** n8n/Zapier/Make would add hosting or a paid plan, move student events to
another system, and put logic outside code review; the app already has Postgres, typed code and tests. A hybrid adds
both costs. The native engine needs no new infrastructure; its cost is that we own retries and scheduling (done, tested).

| Workflow | Trigger (dedup key) | Steps |
|---|---|---|
| A Assessment to adaptation | answer graded (`attempt:<id>`) | load + ownership check -> in parallel: XP written once by recordAttempt (verified, never awarded here), review schedule (SmartRevision), topic profile -> Mistake event if wrong -> gap check -> practice recommendation |
| B Learning gap | estimate < 0.5 with >= 3 answers, and no open intervention for that chapter (`gap:<user>:<chapter>:<day>`) | visible textbook passages -> intervention -> easier practice -> wait 3 days -> observed-change evaluation |
| C Chapter completion | student presses "done with this chapter" on the Coach page (`chapter:<user>:<chapter>:<day>`) | verify (opened, >= 5 answers, estimate >= 0.6) -> record for KnowledgeMap/HorizonPath -> achievements (idempotent) |
| D Mistake Replay | wrong answer (`mistake:<attempt>`) | store question, student's answer, checked answer, misconception, chapter; due next day |
| E Adaptive revision | due items exist (`revision:<user>:<day>`) | revision session, weakest chapters first |
| F Tutor conversation | 30 min idle ("session end" has no event in a web app) | topics from stored excerpts, unresolved questions, next step; never writes mastery |

Reliability tested on Postgres: duplicate delivery ignored; XP once; retry later and resume without repeating earlier
steps; dead-letter after 4 attempts with an alert; approval stops and resumes; two concurrent advances -> one executes;
unknown event refused; invalid input fails without running steps.

## E. Local LLM

Full table, raw-output notes and commands: `docs/LOCAL-LLM-BENCHMARK.md`. In short: six open models (1-4B) run live
with llama.cpp on a 4-core CPU sandbox with 16 GB RAM, on 24 keyed NCTB-topic items. Best overall: Gemma 3 4B (14/24, Bangla 4/5, 1.9 s median, 4.5 GB).
Every model failed Banglish (best 1/5). No model is selected; the gateway is built, loopback-only and off unless
configured; privacy mode keeps query understanding on the machine. Latency is from this sandbox, not the M4 Mac.

## F. Claude Skills (AI-DLC)

`/.claude/skills/<name>/SKILL.md`, following the Claude Code project-skill format (frontmatter on line 1, `name`,
`description`, `when_to_use`; the release skill has `disable-model-invocation: true` because it has side effects).

| Skill | Stage | Trigger (summary) |
|---|---|---|
| ih-product-discovery | Discover | new or vague feature request |
| ih-codebase-intelligence | Define | changing code not yet read |
| ih-system-architecture | Design | new modules, tables, endpoints |
| ih-multi-agent-engineering | Implement | agents, plans, tools |
| ih-rag-curriculum | Implement | books, OCR packs, retrieval, citations |
| ih-workflow-automation | Implement | triggers and follow-up work |
| ih-local-llm-engineering | Implement | local models, benchmarks, privacy |
| ih-ai-feature-implementation | Implement | building a designed feature |
| ih-automated-testing | Test | after any change |
| ih-ai-evaluation | Evaluate | measuring AI quality |
| ih-educational-quality | Evaluate | reviewing content for students |
| ih-security-privacy | Secure | endpoints, tables, uploads, AI data flows |
| ih-release-engineering | Release | owner-started only |
| ih-incident-reliability | Monitor/Improve | failures, dead letters |

Validation (`tests/skills.unit.test.ts`, 32 checks): structure, name = folder, description and trigger length limits,
required sections, every repository path named exists, no two skills share most trigger words, release skill manual
only, safety rules present in all. Used in this work: ih-multi-agent-engineering (plan/permission tests caught a
missing trace for unrun steps), ih-workflow-automation (the Postgres test caught parallel step records overwriting
each other), ih-automated-testing (the Coach e2e caught that difficulty was judged against a default level, and that the
step checker did not check algebra), ih-local-llm-engineering (the guarded runner after a wrong-model risk).
ih-security-privacy was run over the full branch diff as a final pass, step by step: all 9 new server functions
check origin and sign-in (7 student functions filter by the signed-in user; the 2 admin functions require an admin);
the 5 new tables have `ih_app` grants, RLS and the anon/authenticated revoke; no secret is read outside `bindings()`;
stored traces hold counts, labels and passage ids only (asserted in e2e.coach); the photo path has the same size limit,
magic-byte check and hourly limit as uploads. It found no blocking issue. Low: `voiceTurn`, `exploreCareers` and
`markChapterDone` have no rate limit; none calls a model, so the exposure is server time only.
ih-automated-testing set the final rerun list (I).
Not verified: automatic discovery by a separate Claude Code session opened in this repository.

## G. AI Teacher

- **Learner profile:** last 20 graded answers per chapter; Laplace estimate, 95% Wilson interval, confidence band
  (fewer than 3 answers = not enough to judge), trend, recurring mistakes (>= 2), hint share, Bloom level reached.
  Reading never counts.
- **Adaptive difficulty:** one step at a time on the real 1-3 scale, from the level the student is actually at. Up after
  >= 80% credit (a correct answer after a hint counts half); down on <= 40% or the same mistake twice. Response time can
  only hold back a step up (slow and wrong); it never lowers difficulty; over 10 minutes is treated as an interruption.
  Attempts gained optional `latency_ms`, `hint_used` columns (null until the client sends them).
- **Bloom's Taxonomy:** each level maps to a concrete activity on an existing feature (IntelliQuiz, Explain It Back,
  Practice, ConceptConnect, IntelliTutor, SmartNotes); the next level opens after the current one is secure; higher
  Bloom is not assumed harder. Limitation: today's question types only give evidence for the Remember and Apply
  levels, so the higher levels are suggested as activities but never confirmed from answers.
- **RAG:** unchanged retrieval rules; the new quality agent rejects any explanation citing a passage that wasn't shown.
- **Maths:** exact arithmetic checks (existing) plus a new exact one-variable linear-equation checker; photo reading
  needs a vision provider and shows uncertain symbols back.
- **Voice:** browser speech recognition (existing `AskInputs`/`Speak`) plus the voice agent (cleaning, language,
  Bangla/English speech segments). The voice server function (`voiceTurn`) has no page calling it yet,
  so this path is verified by tests only. Common Voice was evaluated, not used for training (H).
- **Career:** six curated domains, Bangladesh study routes, roles to explore, chapters from the student's own books,
  dated sources; no salaries or forecasts; labelled exploratory.
- **Measurement:** `compareScores` reports observed change with an interval and comparability checks (>= 5 items each,
  difficulty within 0.5, >= 1 day apart) and states it is not causal. No page calls `scoreChange` yet (tests only). No real students: no improvement figure exists.

## H. Data sources

| Source | Checked | Decision |
|---|---|---|
| NCTB textbooks | owner-supplied PDFs; permission pending | primary; unchanged rules |
| OpenStax | licensing help page states CC BY-NC-SA 4.0 for its books | not imported; could supplement English-language explanations with attribution after a per-book licence check |
| Khan Academy API | the public API was decommissioned; the current API is internal, not open to registration (Khan support forum) | not integrated |
| Common Voice | CC0; Bengali included (Bengali.AI partnership, 2022) | candidate for speech evaluation only; no training without a quality and suitability review |
| UCI ML Repository | per-dataset licences | not used: unrelated datasets can't show IntelliHorizon's effect, and student-risk models are out of scope |
| arXiv API | metadata CC0; max 1 request / 3 s, one connection; no serving of e-prints | not integrated; not a curriculum source |
| BBS Labour Force Survey 2022 (via The Daily Star, 14 Jun 2023) | employment shares | cited in the Career Navigator |

## I. Testing (this session)

Final run on the last commit (type-check and unit tests on the sandbox; end-to-end suites on a fresh local Postgres
per suite, with a production build of the app):

| Suite | Result | Mock or live |
|---|---|---|
| Type-check | clean | - |
| All unit suites (`bun test tests/*.unit.test.ts`), including agents (20), adaptive (17), skills (32), local-llm (8) | 352/352 | deterministic code live; teaching/vision agents and the local server are test doubles |
| workflows.pg (`tests/run-pg-unit.sh`) | 11/11 | real local Postgres, real recordAttempt |
| e2e.coach | 16/16 | browser + server + Postgres; mock AI providers |
| e2e.intellitutor (regression gate, with the agent check in the live path) | 35/35 | mock AI providers |
| e2e.grade910 | 17/17 | mock AI providers |
| e2e.quiz (both new workflow hook sites) | 48/48 | mock AI providers |
| e2e.universe | 67/67 | mock AI providers |
| e2e.study | 39/39 | mock AI providers |
| e2e.offline | 25/25 | - |
| e2e.home (landing page unchanged) | 56/56 | - |
| e2e.a11y | 25/25 | - |
| e2e.security | 12/12 | - |
| e2e.csp (production-like security headers) | 10/10 | - |
| Earlier in this session, not rerun on the last commit: e2e.grade7 44/44, curriculum 29/29, start 16/16, accounts 54/54 | pass | mock AI providers |
| Local model benchmark: 6 models x 24 items | 144 requests, 0 errors (see E) | live local inference |
| Gateway check against Gemma 3 4B | 3 valid, 1 rejected by validation | live local inference |

## J. Remaining blockers and decisions

- Production: none of the database updates is applied (the earlier ones and `20261209130000_ai_ecosystem.sql`).
- Live AI: real Gemini/Groq runs were not approved, so every LLM path is verified on mocks only; vision photo reading
  needs a vision-capable provider.
- Cron: `CRON_SECRET` and a Vercel cron entry, if the owner wants workflows advanced without student traffic and the
  trace/step retention to run (otherwise those tables grow without limit).
- Local model: none good enough in Bangla on CPU; benchmark the M4 Mac (Metal) and larger models before choosing.
- Class 9-10 group structure (Science / Business / Humanities) for subject lists.
- Career content needs a teacher's review before students rely on it.
- Repository is public: no textbook pages are in it; keep it that way or make it private (earlier recommendation).

## K. Release readiness

| Capability | Classification |
|---|---|
| Agent framework, deterministic agents, traces | COMPLETE AND VERIFIED (local) |
| Teaching and maths-vision agents | IMPLEMENTED BUT REQUIRES LIVE CREDENTIALS |
| Live tutor answer check (intent + quality) | COMPLETE AND VERIFIED (mock providers) |
| Workflow engine and A-F | COMPLETE AND VERIFIED (local Postgres) |
| Scheduled advancing without traffic | IMPLEMENTED BUT REQUIRES LIVE CREDENTIALS (`CRON_SECRET`) |
| Learner profile, adaptive difficulty | COMPLETE AND VERIFIED (local) |
| Bloom activities | PARTIALLY IMPLEMENTED (answers confirm Remember and Apply only) |
| Score-change measurement | IMPLEMENTED, engine-tested; no page shows it yet |
| Score improvement for real students | BLOCKED (no real-student evaluation exists) |
| Local inference gateway | COMPLETE AND VERIFIED (fake and live local server) |
| A local model for Bangla tutoring tasks | NOT IMPLEMENTED (no candidate met the bar) |
| Claude Skills | IMPLEMENTED BUT REQUIRES HUMAN REVIEW (auto-discovery not run) |
| Handwritten maths from photos | IMPLEMENTED BUT REQUIRES LIVE CREDENTIALS (vision provider) |
| Voice | PARTIALLY IMPLEMENTED (browser speech; voice agent engine-tested, no page calls it; server-side speech not built) |
| Career Navigator | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| Production deployment | BLOCKED (owner approvals) |
