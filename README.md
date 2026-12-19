<div align="center">

# IntelliHorizon

**Expand the horizons of human learning.**

An AI learning companion for Bangladeshi secondary students. It teaches from the NCTB textbooks a student actually uses, cites the page, and says plainly when the books don't cover something.

Bangla Medium · Classes 6–10 · NCTB curriculum

[Live app](https://intellihorizon.vercel.app) · [Live docs and pitch](https://intellihorizon.vercel.app/docs) · [Docs as Markdown](https://intellihorizon.vercel.app/api/docs.md) · [MCP discovery](https://intellihorizon.vercel.app/api/mcp)

</div>

---

## Contents

1. [What it is](#1-what-it-is)
2. [Principles](#2-principles)
3. [Features](#3-features)
4. [System architecture](#4-system-architecture)
5. [Request lifecycle: how an answer is built](#5-request-lifecycle-how-an-answer-is-built)
6. [AI layer: IntelliCore](#6-ai-layer-intellicore)
7. [Agents and workflows](#7-agents-and-workflows)
8. [Curriculum and content pipeline](#8-curriculum-and-content-pipeline)
9. [Data model](#9-data-model)
10. [Public interfaces: HTTP routes and MCP servers](#10-public-interfaces-http-routes-and-mcp-servers)
11. [The /docs module](#11-the-docs-module)
12. [Security and privacy](#12-security-and-privacy)
13. [Design system](#13-design-system)
14. [Repository layout](#14-repository-layout)
15. [Getting started](#15-getting-started)
16. [Testing](#16-testing)
17. [Deployment and operations](#17-deployment-and-operations)
18. [Status, limitations and roadmap](#18-status-limitations-and-roadmap)
19. [Team](#19-team)

---

## 1. What it is

IntelliHorizon is one full-stack web application. A student picks their class and subject, then:

- asks the tutor questions in Bangla, English or Banglish;
- practises with published questions;
- revises on a spaced schedule;
- reviews their own mistakes.

Every explanation rests on approved passages from that student's own NCTB textbooks. When the textbook evidence is missing, the tutor says so. When a check on an answer fails, the student sees that it failed rather than a confident guess.

| | |
|---|---|
| **Audience** | Students in Classes 6–10, Bangla Medium, NCTB curriculum |
| **Scope** | English Version was removed from scope on 10 Dec 2026. Classes 9 and 10 share one set of books. |
| **Hosting** | Vercel (region `bom1`, Mumbai) and Supabase Postgres (`ap-south-1`) |
| **Shape** | One TanStack Start app with typed server functions. There is no separate backend service. |

Production figures on 14 Dec 2026, read from the live database:

| Accounts | Textbooks | Chapters | Passages | Published questions | Checked formulas | Checked topics |
|---:|---:|---:|---:|---:|---:|---:|
| 19 | 39 | 589 | 9,168 | 22 | 2 | 4 |

The `/docs` page shows these figures live.

## 2. Principles

1. **The textbook is the evidence.** Models write explanations, but they don't decide what is true. Citations are checked against the passages actually retrieved. Arithmetic is checked exactly. Two models agreeing never promotes a claim.
2. **Abstain honestly.** If no approved passage is found, the tutor makes no model call and says the topic isn't in the student's books. General-knowledge text is always labelled as such.
3. **Grading is deterministic.** XP, mastery, streaks and grading run in pure, unit-tested code on the server. No model grades a student.
4. **Evidence over estimates.** Mastery needs repeated correct answers over time. Readiness is shown as separate visible factors, never as one blended percentage.
5. **Nothing unreviewed reaches students.** Passages, questions, formulas, topics and concept links all go through a review lifecycle first.
6. **Secrets stay on the server.** Provider keys never reach the browser, logs, API responses or the admin page. Tests and CI check this.

## 3. Features

### For students

| Module | Route | What it does |
|---|---|---|
| **IntelliTutor** | `/tutor` | Grounded explanations with page citations. Takes Bangla, English, Banglish and mixed input. Personas and "ask differently" styles, a step-by-step working checker, doubt detection, read-aloud. |
| **Learning Library** | `/learn`, `/subjects/…`, `/books/…` | Class → subject → book → chapter, with honest availability labels. |
| **Practice** | `/practice` | Chapter practice with an adaptive level (Foundation → Challenging) and session summaries. |
| **IntelliQuiz** | `/quiz` | Daily Five, quick, chapter, topic, mistake replay, weak spots, and exam simulation with a time limit enforced on the server. |
| **Model tests (CQ)** | `/model-test` | Creative-question exams with structured parts. |
| **SmartRevision** | `/revision` | Spaced review boxes; each item says why it is due. |
| **Mistake Replay** | `/mistakes` | Revisit wrong answers with the verified answer and the named misconception. |
| **KnowledgeMap** | `/knowledge-map` | Six node states, with the evidence and next step for each. |
| **HorizonPath** | `/path` | A recommended route through chapters. |
| **FormulaVault** | `/formulas` | Checked formulas with page and provenance. |
| **MemoryCards** | `/cards` | SM-2 flashcards. Definition cards quote the book verbatim. |
| **SmartNotes** | `/notes` | Private notes. |
| **IntelliSummary** | `/summary` | Extractive summaries: book sentences only, each with its page. |
| **ExamArena** | `/exam-arena` | Readiness shown as four visible factors. |
| **Learning Twin** | `/twin` | Per-topic evidence. "This isn't right about me" starts a check; it never edits evidence. |
| **Learning Coach** | `/coach`, `/plan` | Weekly plan and next steps, built from graded attempts. |
| **Reflection** | `/reflect` | Self-reflection prompts. They are never used as evidence. |
| **Insights and progress** | `/insights`, `/progress`, `/mastery`, `/achievements` | Activity, mastery evidence, XP ledger and achievements. |
| **Family sharing** | `/share`, `/family` | An expiring, revocable code (stored only as a hash) gives a read-only progress summary. |
| **Offline** | PWA | A service worker and saved pages for low-connectivity use. |

### For owners and reviewers

| Module | Route | What it does |
|---|---|---|
| **Content Studio** | `/admin` | Import text packs, review OCR against the page image, review questions, formulas, topics and concept links. AI question drafts (QuestionGen). Semantic index. Audit log. |
| **AI providers** | `/admin` | Per-provider calls, errors, latency, tokens, estimated cost, spend against caps, and the dispute queue. |
| **Provider evaluation** | `/admin` | Fixed cases run under each provider, each pair and production routing, with automatic checks and human scoring. |
| **Judge demo** | `/judge` | An isolated 24-hour demo student per sign-in, with its own AI limits. |
| **Docs editor** | `/docs/admin` | Edit, schedule and publish the live pitch and technical documentation. |

## 4. System architecture

### 4.1 Context

```mermaid
flowchart LR
  student([Student / browser PWA])
  admin([Owner / reviewer])
  agent([External AI agent / MCP client])

  subgraph Vercel["Vercel · bom1"]
    app["IntelliHorizon<br/>TanStack Start (Nitro, Node 22)"]
    cdn[(Static assets · CDN)]
  end

  subgraph Supabase["Supabase · ap-south-1"]
    pg[(Postgres 17<br/>role ih_app, RLS on)]
    store[(Storage · private files)]
  end

  llm{{Model providers<br/>Anthropic · Gemini · OpenAI · Groq · OpenRouter}}
  mail{{Resend · email}}
  gh[(GitHub<br/>source + CI)]

  student -->|HTTPS| cdn
  student -->|server functions| app
  admin -->|server functions| app
  agent -->|JSON-RPC over HTTP| app
  app -->|pooled TLS| pg
  app --> store
  app -.->|HTTPS, server-side keys| llm
  app -.-> mail
  gh -->|manual deploy of main| Vercel
```

The browser never talks to Supabase. Every query runs on the server as the least-privilege role `ih_app`, and the app's own authentication decides what each user can see. The public `anon` and `authenticated` API roles have no access to any table.

### 4.2 Inside the application

```mermaid
flowchart TB
  subgraph Client["Browser · React 19"]
    routes["File-based routes<br/>src/routes/*"]
    comps["Components<br/>universe · home · admin · docs · ui"]
    sw["Service worker<br/>offline pages"]
  end

  subgraph Server["Server · TanStack Start"]
    fns["Server functions (createServerFn, zod-validated)<br/>src/lib/api/*.functions.ts"]
    http["HTTP route handlers<br/>src/routes/api/*"]
    guard["Guards: session · role · same-origin · rate limit"]

    subgraph Domain["Domain services · src/lib"]
      cur["curriculum/<br/>registry · retrieval · semantic · quality"]
      learn["learning/<br/>rules · engine · quiz · adaptive · studio"]
      tutor["tutor/<br/>language · banglish · working · algebra"]
      ai["ai/<br/>orchestrator · providers · grounding · crosscheck"]
      agents["agents/<br/>framework · registry · supervisor"]
      wf["workflows/<br/>engine · definitions · hooks"]
      docs["docs/<br/>store · live · export · schedule"]
      mcp["mcp/<br/>catalog · protocol · servers"]
      authm["auth/<br/>crypto · session · account · judge"]
    end

    db["db/pg-d1.server.ts<br/>D1-shaped adapter + SQL translation"]
  end

  routes --> fns
  fns --> guard --> Domain
  http --> Domain
  Domain --> db --> PG[(Postgres)]
  ai -.-> LLM{{Providers}}
```

**Server functions** are grouped by module:

`admin` · `auth` · `coach` · `cq` · `docs` · `judge` · `learner` · `learning` · `monitor` · `provider-eval` · `quiz` · `review` · `search` · `studio` · `study` · `topics` · `tutor` · `universe` · `upload`

Each validates its input with zod and runs its guards before touching data.

**The database adapter.** `src/lib/db/pg-d1.server.ts` exposes a D1-shaped API (`DB.prepare(sql).bind(...).first() / .all() / .run()`) over a pooled Postgres client. It translates the app's SQLite-dialect SQL with `src/lib/db/translate.ts`, which is unit-tested. This let the server code move from Cloudflare D1 to Postgres without a rewrite.

### 4.3 Technology stack

| Layer | Technology |
|---|---|
| UI | React 19, TanStack Router (file-based), Tailwind CSS v4, Radix and Base UI primitives, Material Symbols |
| Server | TanStack Start on Nitro, Node 22 on Vercel Functions, `createServerFn` with zod 4 |
| Data | Supabase Postgres 17. SQL migrations in `app/supabase/migrations`, tracked in `ih_migrations`. Postgres full-text search. |
| Files | Supabase Storage when configured, otherwise a private `app_files` table |
| AI | One orchestrator over Anthropic, Gemini, OpenAI, Groq and OpenRouter. An optional loopback-only local model. Embeddings for hybrid retrieval. |
| Email | Resend (optional) for verification and password reset |
| Tooling | Bun (install, unit tests), Vite, TypeScript, Playwright (end-to-end), ESLint, Prettier |
| CI and CD | GitHub Actions quality gate. Vercel deploys. |

## 5. Request lifecycle: how an answer is built

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant UI as Browser
  participant T as tutor.functions ask()
  participant I as Intent + language
  participant R as Retrieval (STUDENT_VISIBLE)
  participant O as Orchestrator
  participant P as Provider(s)
  participant Q as Grounding + crosscheck
  participant DB as Postgres

  S->>UI: Question (Bangla / English / Banglish)
  UI->>T: server function (session cookie, same-origin)
  T->>T: auth, rate limit, daily AI cap
  T->>I: detect language, Banglish terms, intent, subject
  I-->>T: scope (class, version, subject, book, chapter)
  T->>R: keyword + semantic search in scope
  R->>DB: approved passages only
  DB-->>R: ranked passages
  alt no approved evidence
    T-->>UI: "Not in your books" (no model call)
  else evidence found
    T->>O: task class, passages, learner context
    O->>P: primary (with retry and fallback)
    opt high-impact or maths
      O->>P: verify / collaborate with a second provider
    end
    P-->>O: draft answer(s)
    O->>Q: validate citations, quotes, pages, arithmetic
    Q-->>O: corrected / disputed / rejected
    O-->>T: labelled blocks and source cards
    T->>DB: tutor_messages, ai_requests (metadata only)
    T-->>UI: answer with page citations and trust labels
  end
```

What the validator does (`src/lib/ai/grounding.ts`, `crosscheck.ts`):

- removes citations to records that weren't retrieved;
- drops quotations that don't appear word for word in the cited passage;
- marks any block that names the wrong printed page as "unverified";
- labels check questions as AI-made practice;
- rejects the whole reply if it needed four or more corrections.

If an answer can't be supported by the evidence, it is withheld as `disputed` and queued in `ai_disputes` for a person to review.

On a timeout, an outage, a rate limit or an invalid reply, the student still gets the textbook passages and an honest note.

## 6. AI layer: IntelliCore

```mermaid
flowchart LR
  q[Task] --> cls[Classify<br/>tutoring · conceptual · math · image_homework ·<br/>translation · socratic · mcq_generation · high_impact · explain_back]
  cls --> route[Route from configured providers<br/>primary · verify · collaborate]
  route --> gen[Generate<br/>time budget, retries, fallback,<br/>vision only to vision-capable models]
  gen --> val[validateExplanation]
  val --> coord[coordinate&#40;&#41;<br/>exact arithmetic first,<br/>then textbook evidence settles disagreements]
  coord -->|supported| ok([Answer])
  coord -->|unsupported| disp([Withheld · ai_disputes])
  gen -. cache .-> cache[(ai_cache)]
  gen -. metadata .-> log[(ai_requests)]
```

| Concern | Where | Notes |
|---|---|---|
| Provider adapters | `src/lib/ai/providers.ts` | Anthropic Messages, Gemini generateContent, OpenAI Responses, plus OpenAI-compatible Groq and OpenRouter. Free-tier metadata, price table, cost estimates. |
| Orchestration | `src/lib/ai/orchestrator.server.ts` | Task routing (`AI_ROUTING`), verification (`AI_VERIFY`), collaboration (`AI_COLLABORATE`), retries, answer cache, spending caps |
| Grounding | `src/lib/ai/grounding.ts` | Citation ids, quotation fidelity, page numbers, response policy |
| Cross-checks | `src/lib/ai/crosscheck.ts` | Task classification, exact arithmetic checks, disagreement handling |
| Local model | `src/lib/ai/local.server.ts` | Optional. Loopback-only, so text never leaves the machine. |
| Evaluation | `src/lib/ai/eval-cases.ts`, `provider-eval.functions.ts` | Fixed cases, automatic checks, human scoring thresholds. Runs against local test doubles are labelled as not real-model results. |
| Retrieval | `curriculum/retrieval.server.ts`, `curriculum/semantic.server.ts` | Postgres full-text search plus embeddings, fused with reciprocal-rank fusion over the same `STUDENT_VISIBLE` set. A meaning-only match counts only at similarity ≥ 0.6, and is always marked partial. |
| Cross-language | `curriculum/glossary.ts`, `tutor/banglish.ts` | Rewrites English and Banglish questions into Bangla search terms with a reviewed glossary, and shows the rewrite |

**Cost and abuse controls:**

- per-student daily request limits (`AI_DAILY_LIMIT`);
- daily and monthly estimated-spend caps (`AI_DAILY_BUDGET_USD`, `AI_MONTHLY_BUDGET_USD`); at 80 % of the daily cap, second opinions are skipped;
- separate judge-demo limits;
- an answer cache (`AI_CACHE_SECONDS`).

This is retrieval-augmented generation, not GraphRAG. The knowledge map links topics, but retrieval doesn't walk the graph yet.

## 7. Agents and workflows

### 7.1 Agent framework (`app/src/lib/agents`)

A small custom framework:

- a **registry** of agents and tools, each with zod input and output contracts;
- a **supervisor** that runs plans within budgets;
- **traces** stored in `agent_runs`.

Deterministic agents wrap the product's existing, tested code. LLM agents go through the orchestrator.

| Agent | Kind | Responsibility |
|---|---|---|
| `intent` | deterministic | Language, Banglish, intent, subject, book and search terms; keeps the original text |
| `retrieval` | deterministic | Approved NCTB passages in the student's class, version and subject; says when evidence is weak. Never writes text. |
| `teaching` | LLM | Explains at the student's level from retrieved passages; general knowledge is clearly labelled |
| `quality` | deterministic | Checks citations, arithmetic and labels before a student sees an answer |
| `assessment` | deterministic | Exact grading against the answer key; names known misconceptions |
| `profiling` | deterministic | Per-topic mastery with evidence count, confidence, trend and recurring mistakes |
| `adaptive` | deterministic | Next activity: difficulty one step at a time, next Bloom level |
| `math_vision` | LLM | Reads handwritten maths from a photo and checks each step exactly. Unclear symbols are shown back, never guessed. |
| `voice` | deterministic | Cleans speech transcripts; splits Bangla and English segments for read-aloud |
| `career` | deterministic | Exploratory, age-appropriate pathways; every fact carries a dated source |

Tools: `curriculum.retrieve`, `math.check_working`, `math.check_algebra`, `math.arithmetic_errors`, `rules.grade`, `career.catalog`.

### 7.2 Workflow engine (`app/src/lib/workflows`)

An app-native, event-driven engine with:

- typed triggers and fixed actions;
- parallel steps, delays and retries;
- idempotency.

Its state lives in `wf_events`, `wf_runs`, `wf_steps` and `wf_outputs`. Runs advance on students' own requests, and optionally on a schedule through `GET /api/cron/workflows`, which needs `CRON_SECRET`.

```mermaid
flowchart LR
  att([assessment_submitted]) --> A[A · Assessment → adaptation]
  A -->|estimate below threshold| B[B · Learning-gap intervention]
  A -->|wrong answer| D[D · Mistake Replay]
  A -->|criteria met| C[C · Chapter completion]
  day([daily]) --> E[E · Adaptive revision]
  thr([tutor thread ends]) --> F[F · Tutor session intelligence]
```

XP is never awarded inside a workflow. Workflows only verify that `recordAttempt` recorded it exactly once.

## 8. Curriculum and content pipeline

```mermaid
flowchart LR
  pdf[/NCTB PDF/] --> ocr[Text extraction, then OCR where needed]
  ocr --> norm[Bangla normalisation<br/>maths markup]
  norm --> seg[Passage segmentation]
  seg --> qual{Quality warnings<br/>low OCR confidence · unchecked maths ·<br/>unbalanced markup · duplicate · no page}
  qual --> draft[(draft passages)]
  draft --> rev[Content Studio review<br/>side-by-side page image]
  rev --> pub[(published / approved)]
  pub --> idx[Search + embedding index]
  idx --> tutor([Tutor, practice, summaries])
  ocr -. recorded in .-> jobs[(import_jobs)]
  rev -. history .-> audit[(passage_reviews, audit_log)]
```

**Registry.** `src/lib/curriculum/registry.ts` and `nctb-structure.ts` hold subjects, books and chapters. Chapter metadata is compiled from public NCTB datasets (CC BY 4.0) and attributed on each chapter page.

**Two trust fields on every passage:**

- `review_status`: extracted → `ocr_corrected` → `checked` (word by word against the page) → `teacher_reviewed`, or `rejected`;
- `publish_status`: `draft` → `approved` → `published` → `withdrawn`.

**Student visibility.** One SQL predicate, `STUDENT_VISIBLE`, decides what students see. Students never see rejected or withdrawn text. Mathematics can be marked checked only with an explicit "every expression matches the printed page" confirmation.

**Imports are idempotent.** `scripts/content/import-pack.ts` validates each book against the registry and writes SQL that is safe to run twice. Re-imports never overwrite reviewed or published passages.

**Other visibility rules:**

- Questions reach students only when `status='published'`; a database trigger enforces this.
- Formulas, topics and concept links need `review_status` of `checked` or `teacher_reviewed`.

Teacher review is not an NCTB endorsement, and publishing is not copyright permission. Copyright status is tracked separately in `textbooks.license_status`.

## 9. Data model

About 60 tables, all with row-level security on. Grouped by domain:

```mermaid
erDiagram
  users ||--o| profiles : has
  users ||--o{ sessions : "signs in"
  users ||--o{ attempts : answers
  users ||--o{ xp_events : earns
  users ||--o{ tutor_threads : asks
  tutor_threads ||--o{ tutor_messages : contains
  curricula ||--o{ curriculum_versions : versions
  subjects ||--o{ subject_offerings : "offered as"
  subjects ||--o{ textbooks : has
  textbooks ||--o{ chapters : has
  textbooks ||--o{ source_pages : has
  chapters ||--o{ passages : has
  passages ||--o{ passage_reviews : reviewed
  passages ||--o| passage_embeddings : embedded
  chapters ||--o{ questions : has
  questions ||--o{ attempts : graded
  questions ||--o{ question_versions : versions
  chapters ||--o{ topics : has
  topics ||--o{ topic_prerequisites : requires
  quiz_sets ||--o{ quiz_responses : has
  users ||--o{ review_state : schedules
  wf_events ||--o{ wf_runs : triggers
  wf_runs ||--o{ wf_steps : runs
```

| Domain | Tables |
|---|---|
| Identity and access | `users`, `profiles`, `learners`, `sessions`, `email_tokens`, `rate_events`, `admin_bootstrap`, `demo_access`, `share_grants`, `audit_log` |
| Curriculum | `curricula`, `curriculum_versions`, `subjects`, `subject_offerings`, `textbooks`, `chapters`, `objectives`, `source_pages`, `passages`, `passage_reviews`, `passage_embeddings`, `import_jobs` |
| Knowledge | `topics`, `topic_prerequisites`, `formulas`, `concept_links`, `explanations`, `evidence` |
| Assessment | `questions`, `question_versions`, `attempts`, `quiz_sets`, `quiz_responses`, `cq_exams`, `cq_items`, `cq_parts`, `cq_responses` |
| Learning state | `learning_sessions`, `chapter_activity`, `review_state`, `xp_events` (`UNIQUE(user, kind, ref)`, so a replayed event pays nothing), `user_achievements`, `study_goals`, `plan_tasks`, `leaderboard_members` |
| Study tools | `cards`, `card_reviews`, `notes`, `reflections`, `saved_items`, `twin_feedback`, `uploads`, `app_files` |
| Tutor and AI | `tutor_threads`, `tutor_messages`, `ai_requests` (metadata only), `ai_cache`, `ai_disputes`, `ai_eval_runs`, `ai_eval_results`, `agent_runs` |
| Workflows | `wf_events`, `wf_runs`, `wf_steps`, `wf_outputs` |
| Platform | `app_settings` (including `docs:*`), `app_errors`, `ih_migrations` |

The schema lives in `app/supabase/migrations/*.sql`. These files are additive and re-runnable where possible. The legacy D1 migrations are kept in `app/migrations/` for history.

## 10. Public interfaces: HTTP routes and MCP servers

Most of the app is reached through typed server functions. A few plain HTTP routes exist:

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Liveness and database check |
| `/api/docs.md` | GET | The published `/docs` content as Markdown, including the deployed commit |
| `/api/avatar` | GET, POST, DELETE | The signed-in user's private profile photo (type-sniffed, size-limited) |
| `/api/cron/workflows` | GET | Advances due workflow runs. Needs `Authorization: Bearer $CRON_SECRET`; returns 404 without it. |
| `/api/mcp` | GET | MCP discovery: lists the servers, their tools and endpoints |
| `/api/mcp/{server}` | POST, OPTIONS | MCP endpoint (Streamable HTTP, stateless JSON-RPC 2.0) |
| `/robots.txt`, `/sitemap.xml` | GET | Crawling |

### 10.1 Five MCP servers

IntelliHorizon runs five public, **read-only** [Model Context Protocol](https://modelcontextprotocol.io) servers, so any MCP client can use the curriculum as a tool.

| Server | Endpoint | Tools |
|---|---|---|
| **curriculum** | `/api/mcp/curriculum` | `list_subjects`, `list_textbooks`, `list_chapters`, `get_chapter` |
| **practice** | `/api/mcp/practice` | `list_questions`, `check_answer` |
| **formulas** | `/api/mcp/formulas` | `search_formulas`, `get_formula` |
| **knowledge-map** | `/api/mcp/knowledge-map` | `list_topics`, `get_topic` |
| **docs** | `/api/mcp/docs` | `get_docs_outline`, `get_docs_section`, `get_live_stats` |

```mermaid
flowchart LR
  client([MCP client]) -->|POST JSON-RPC| route["/api/mcp/$server"]
  route --> http["http.server.ts<br/>64 KB limit · 300 req / 10 min per client · CORS"]
  http --> proto["protocol.ts<br/>initialize · ping · tools/list · tools/call<br/>batches ≤ 20 · zod → JSON Schema"]
  proto --> impl["servers.server.ts<br/>read-only SQL, same visibility rules as students"]
  impl --> pg[(Postgres)]
```

- **Protocol versions:** `2025-06-18`, `2025-03-26` and `2024-11-05`.
- **Transport:** notifications get `202`, `GET` on a server endpoint gets `405` (no SSE stream), and an unknown server gets `404`.
- **Data rules:**
  - The servers apply the same visibility rules as the student app.
  - They never return passage text or any account data; a unit test checks the SQL for this.
  - `check_answer` grades with the same `grade()` function the app uses.
  - The `docs` tools respect the `/docs` open and closed schedule.

The official `@modelcontextprotocol/sdk` client connects to all five servers.

**Try it:**

```bash
curl -s https://intellihorizon.vercel.app/api/mcp/curriculum \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_subjects","arguments":{"grade":7}}}'
```

To use it from an MCP client, add a remote HTTP server with the URL `https://intellihorizon.vercel.app/api/mcp/<server>`.

## 11. The /docs module

`/docs` is a live pitch deck and technical document in one page.

**Content and editing:**

- Content is stored in `app_settings` under `docs:config`, `docs:draft`, `docs:published` and `docs:history`.
- Admins edit at `/docs/admin`: draft, preview, publish, version history and restore, and hide or show each section.
- The team section (name, roles, photos) is edited there too.

**Live blocks.** A directive such as `::: live providers` in a section is filled from the database and the deployed code at render time. Live figures are cached for 60 seconds. Available blocks:

- curriculum counts;
- configured providers;
- the server-function inventory (read from the source at build time);
- events;
- the deployed commit.

**Visibility.** It is controlled by a schedule: always open, closed, or a time window in Asia/Dhaka. When it is closed, `/docs`, `/api/docs.md` and the `docs` MCP tools all say so.

**Output.** Diagrams render as plain SVG with no extra script. The same content is exported as Markdown at `/api/docs.md`.

## 12. Security and privacy

| Area | Implementation |
|---|---|
| Passwords | PBKDF2-SHA-256, 100,000 iterations, per-user salt, NFKC-normalised input. Constant-time comparison. |
| Sessions | Random tokens stored only as hashes. Cookie `edu_sid` (httpOnly, Secure, SameSite=Lax). |
| Writes | Same-origin check on every state-changing server function |
| Rate limits | Sign-in, sign-up, password reset, AI calls and MCP are bucketed in `rate_events`. Client IPs are hashed. |
| Roles | `student`, `judge-demo` (a student with limits that can never become admin) and `admin`. Admin comes only from a one-time owner code (hash stored) or the `EDU_ADMIN_TOKEN` secret, never at sign-up, and every attempt is audited. |
| Headers | Nonce-based CSP, `frame-ancestors 'none'`, `object-src 'none'`, HSTS with preload, and the other security headers in `security-headers.server.ts` |
| Database | Least-privilege role `ih_app`; RLS on every table; no public API-role access; TLS to Postgres |
| Secrets | Vercel Sensitive environment variables, read only on the server. CI fails if a secret-like string appears in the browser bundle. |
| AI data | Providers receive the question and the retrieved passages only. `ai_requests` stores metadata, not message text. |
| Uploads | Homework photos are validated, re-encoded on the device, confirmed by the student and not stored. Files are private and expire. |
| Student data | No personal data is needed to learn. Answers, notes and tutor conversations are private to the account and deleted with it. Family sharing is read-only, expiring and revocable. |

## 13. Design system

**Palette.** Eight colours, defined as tokens in `app/src/styles.css`:

| Name | Hex |
|---|---|
| Charcoal | `#191d23` |
| Slate | `#57707a` |
| Sage | `#7b919c` |
| Grey | `#989daa` |
| Mauve | `#c5bac4` |
| Mist | `#dedcdc` |
| Pale | `#fce7f3` |
| Rose | `#f9a8d4` |

**Typefaces:** Montserrat (display), Open Sans (body), Playfair Display (accent) and Hind Siliguri (Bangla).

**Themes and motion.** Light and dark themes. Motion uses transform and opacity only and is switched off under `prefers-reduced-motion`.

**Design files.** The Figma file *IntelliHorizon /docs design* holds the tokens, text styles and core components.

The full specification is in `app/docs/DESIGN-SYSTEM.md`.

## 14. Repository layout

```text
.
├── README.md                  ← you are here
├── DEPLOY.md                  owner guide: GitHub → Vercel → Supabase
├── .github/workflows/ci.yml   typecheck · unit tests · build · secret scan
└── app/
    ├── src/
    │   ├── routes/            pages (file-based) and api/* HTTP handlers
    │   ├── components/        universe · home · admin · docs · auth · ui
    │   ├── lib/
    │   │   ├── api/           server functions, one file per module
    │   │   ├── ai/            orchestrator, providers, grounding, crosscheck, eval
    │   │   ├── agents/        agent framework, registry, supervisor
    │   │   ├── workflows/     workflow engine and definitions A–F
    │   │   ├── curriculum/    registry, retrieval, semantic, quality, glossary, scope
    │   │   ├── learning/      rules, engine, quiz, adaptive, studio, topics
    │   │   ├── tutor/         language, Banglish, working and algebra checkers
    │   │   ├── auth/          crypto, sessions, accounts, judge demo, email
    │   │   ├── docs/          /docs store, live blocks, export, schedule
    │   │   ├── mcp/           MCP catalog, protocol, server implementations
    │   │   ├── db/            Postgres adapter, SQL translation, storage
    │   │   └── career/        sourced career pathway catalogue
    │   └── styles.css         design tokens
    ├── supabase/migrations/   Postgres schema and seeds (authoritative)
    ├── migrations/            legacy D1 migrations (history)
    ├── scripts/               content import, DB export and tooling
    ├── tests/                 *.unit.test.ts · *.pg.test.ts · e2e.*.mjs · mocks
    ├── docs/                  design, audits, readiness, migration plan, operations
    └── public/                PWA manifest, service worker, offline page
```

## 15. Getting started

**Prerequisites:** Bun ≥ 1.1, Node 22 and Postgres 16 or newer.

```bash
cd app
bun install
```

```bash
export DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/intellihorizon
```

Apply every file in `supabase/migrations/` in order. Then build and run:

```bash
NITRO_PRESET=node-server bunx vite build
```

```bash
PORT=3000 node .output/server/index.mjs
```

For a dev server with hot reload, use this instead:

```bash
bun run dev
```

**Environment variables.** Only `DATABASE_URL` is required.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection (required) |
| `EDU_ADMIN_TOKEN` | Second way to unlock admin (32+ characters) |
| `ANTHROPIC_*`, `GEMINI_*`, `OPENAI_*`, `GROQ_*`, `OPENROUTER_*` | `_API_KEY` and `_MODEL` turn a provider on. Optional `_MAX_TOKENS`, `_TIMEOUT_MS`, `_EFFORT`, `_VISION`, `_PRICE_IN`, `_PRICE_OUT` and `_BASE_URL`. |
| `AI_ROUTING`, `AI_VERIFY`, `AI_COLLABORATE`, `AI_RETRIES`, `AI_CACHE_SECONDS` | Orchestration |
| `AI_DAILY_LIMIT`, `AI_DAILY_BUDGET_USD`, `AI_MONTHLY_BUDGET_USD`, `JUDGE_AI_DAILY_LIMIT`, `JUDGE_AI_TOTAL_DAILY` | Limits and spending caps |
| `EMBED_API_KEY`, `EMBED_MODEL`, `EMBED_BASE_URL`, `EMBED_MIN_SIM` | Semantic retrieval |
| `RESEND_API_KEY`, `EMAIL_FROM`, `APP_ORIGIN` | Email |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase Storage for files |
| `CRON_SECRET` | Turns on `/api/cron/workflows` |

With no AI provider configured, the tutor still works: it quotes approved textbook passages only, and says so.

The full reference is in `app/README.md` and `DEPLOY.md`.

## 16. Testing

| Suite | Command | Covers |
|---|---|---|
| Unit | `bun test tests/*.unit.test.ts` | Learning rules, grading, adaptive logic, grounding, crosscheck, providers, SQL translation, curriculum registry, `/docs`, MCP protocol and catalog, agents, palette |
| Postgres | `tests/run-pg-unit.sh` | Workflows and the scope migration against a real database |
| End-to-end | `node tests/e2e.<suite>.mjs` | Playwright against a built server with mock AI providers: accounts, tutor, Banglish, quiz, studio, content, judge, security, CSP, accessibility, offline, theme, `/docs` and more |
| AI evaluation | `node tests/eval.ai.mjs` | Fixed cases; writes `tests/eval-report.json` |
| Types and build | `bunx tsc --noEmit` and `bunx vite build` | Type safety and the production bundle |

The end-to-end suites use local doubles (`tests/mock-ai.mjs`, `tests/mock-providers.mjs`). Results from those doubles are never reported as real-model results.

**CI.** `.github/workflows/ci.yml` runs on every push to `main` and on every pull request:

1. lint (reported only);
2. typecheck;
3. unit tests;
4. a production build;
5. a scan that fails if a secret-like string reaches the browser bundle.

## 17. Deployment and operations

```mermaid
flowchart LR
  dev[Feature branch] -->|pull request| ci[GitHub Actions CI]
  ci -->|green| main[main]
  main -->|deploy| vercel[Vercel production<br/>intellihorizon.vercel.app]
  vercel --> supa[(Supabase Postgres)]
  mig[supabase/migrations] -. owner-approved, backed up first .-> supa
```

- **Vercel project** `intellihorizon`: root directory `app`, Bun install, functions in `bom1`. Preview deployments are private.
- **Database changes** are applied only with the owner's explicit approval and a fresh backup. Each step is in `app/docs/PRODUCTION-MIGRATION-PLAN.md`.
- **Monitoring:**
  - `/api/health`;
  - `app_errors` (server and client errors);
  - `ai_requests` (provider metrics);
  - `agent_runs` and `wf_runs` (traces);
  - the admin monitor.
- **Runbooks:** `app/docs/operations.md`, `RELEASE-CHECKLIST.md` and `LAUNCH-READINESS.md`.

## 18. Status, limitations and roadmap

**Known limitations**, stated plainly:

- **Migrations.** All 13 database migrations are applied in production. The latest is `20261210120000_bangla_medium_only.sql`, checked on 19 Dec 2026.
- **Content depth.** The question bank (22 published questions, all Class 7 Mathematics), checked formulas, topics and concept links are still small. The OCR text packs for Classes 6–8 are in progress, and Mathematics OCR needs human correction.
- **Load testing.** The app is sized for a pilot of hundreds of concurrent students, but it has not been load-tested beyond local runs.
- **Rights.** NCTB's written permission to redistribute textbook text has not been received, so the repository stays private.
- **Removed on purpose (13 Dec 2026):** the TopicWise and ConceptConnect student pages. Their data, the admin review tools and the topic evidence used by Learning Twin and ExamArena are kept.
- **Not built:** teacher and class views, school licensing and billing, matching and multi-select question types.

| Horizon | Focus |
|---|---|
| 0–3 months | Finish the Class 6–8 text packs, grow the reviewed question bank beyond Class 7 Mathematics, pilot with judges |
| 3–9 months | Teacher and class views, a school pilot, offline packs per chapter |
| 9+ months | Other curricula and languages on the same curriculum layer |

## 19. Team

**Team Estrella**

| Member | Role |
|---|---|
| **Sabiha Akter Nib** | Team Leader · Backend Engineer |
| **Angel am Misty** | UI/UX Designer · Frontend |
| **Maisha Akther Jerin** | Researcher · Domain Expert |

---

<sub>IntelliHorizon (formerly Educerro). Some internal names keep the old name on purpose so existing records and deployments keep working: the cookie `edu_sid`, the `edu_*` storage keys, `EDU_ADMIN_TOKEN` and the `educerro_*` content formats. Curriculum structure metadata is derived from public NCTB datasets (CC BY 4.0). Textbook content belongs to NCTB.</sub>
