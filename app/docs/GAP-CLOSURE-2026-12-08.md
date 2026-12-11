# Final engineering report: gap closure, 8 December 2026

Covers gaps G01–G23 from `AUDIT-2026-12-08.md`. All work is local and committed locally. Nothing was pushed or deployed,
no production migration was applied, and no production account was created or deleted.

## A. Executive summary

Built and tested today (locally, mock AI): question versions, duplicate detection and filters; passage search and
safe bulk reject; subtopics and reviewed prerequisites; a complete সৃজনশীল model-test engine with a database publish
guard and rubric self-marking; provider health ranking; error monitoring with request ids and redaction; offline chapter
reading tested with a real disconnection; a strict nonce CSP in Report-Only; backup export/restore tooling with a
drill; a CI workflow that actually parses plus migration validation; automated accessibility checks; honest evidence
labels; email verification removed. Not done: streaming (G20). Blocked: Classes 9–10 and English Version books
(G08/G09). Most content gaps now need people (reviewers) rather than code.

### How this was tested

| Kind | Used? | What it means |
| --- | --- | --- |
| Mock AI | Yes, every end-to-end run | local stand-in providers (`tests/mock-ai.mjs`, `tests/mock-providers.mjs`) |
| Real AI | **No** | no paid or free provider was called in this work |
| Local DB | Yes | fresh Postgres 17 from all migrations per suite; holds the seed curriculum (18 passages), not production's 9,168 |
| Staging | **No** | none exists |
| Production | Read-only | Supabase project and organisation plan only |

Every "verified" below means verified locally with mock AI. Regression results are in section F.

### Revalidation of the audit

- G02, G01, G06: more existed than the audit implied (passage review with original OCR, history and per-word
  confirmation; question review with checks and a database publish guard; circuit breaker and fallbacks).
- G13: the CI workflow existed but was **invalid YAML** since commit 8db3e5c, so GitHub never ran it.
- G16: the audit said "no embedding key". Wrong: the embedder falls back to the Gemini key; production reports
  `no_index` (the index was never built).
- G22: photo reading was built and gated on a vision-capable model; Gemini counts as one by default, so it may already
  be on in production. Unverified.
- G23: the enforced CSP allows inline scripts, as stated.

## B. Gap-by-gap results

**G03.** Excluded by product decision — email verification is not required.

Done: sign-up sends no verification email; no page asks a student to confirm their email; the "resend confirmation"
control and the unconfirmed-email badge were removed; `/verify-email` accepts only email-change links.

Kept, and separately documented here because they **depend on email**: password reset and changing one's email.
Production has no email provider, so a student who forgets their password cannot reset it there, and email changes are
switched off. Both pages say so honestly ("IntelliHorizon can't send emails yet…"). Fixing that needs an email
provider key (owner decision; a credential). Nothing gates any feature on a confirmed email.


Format: original state → work completed → implementation → tests → limitations → **status**.

**G01 Question bank.** Original: review workflow, checks and a DB publish guard existed; no versions, duplicates,
filters or topic mapping. Work: version history (original snapshot before the first edit, then every edit and review
action), exact and near-duplicate detection (exact duplicates block review and publishing), filters (class, subject,
chapter, type, origin incl. AI drafts, text) with totals and paging, topic mapping limited to the same chapter.
Implementation: `question_versions` table; `learning/questionbank.ts`; `admin.functions.ts`; `admin/Review.tsx`.
Tests: unit (5), e2e `gaps` G01 group. Limitations: still 22 published questions in production; questions must be
written and reviewed by people. Numeric/short/MCQ types existed; structured questions are G15. **IMPLEMENTED BUT
REQUIRES HUMAN REVIEW**

**G02 Passage review.** Original: queue, original OCR kept, corrections, history, confirmation steps existed. Work: text
search, "OCR confidence at most" filter, least-confident-first ordering, bulk reject (max 50, reason required, only
unreviewed or OCR-corrected passages, one history row each, audited). No bulk approve, by design. Tests: e2e `gaps`
G02. Limitations: 9,152 production passages still need a person to compare them with the page. **IMPLEMENTED BUT
REQUIRES HUMAN REVIEW**

**G04 Release package.** Work: `docs/operations.md` (commits, migrations, environment, order, rollback); branch
`release/2026-12-08` built from 687f9bf with 71eb770 and 0076ab6 squashed so the removed experimental code never enters
published history; backup ref `backup/pre-release-squash`; `git diff main release/2026-12-08` is empty. Limitations:
not pushed (needs approval). **PARTIALLY IMPLEMENTED**

**G05 Production verification.** Original: practice, quiz, revision and XP never exercised in production (0 attempts).
Work: a checklist (headers, CSP, sign-up, tutor, offline, model test, monitoring, photo reading, advisors) using one
synthetic account created only with approval. Implementation: `docs/operations.md`. Tests: not run. Limitations:
everything in it is unproven until it runs. **REQUIRES PRODUCTION VERIFICATION**

**G06 Provider management.** Original: timeouts, a circuit breaker, fallbacks, usage logging existed. Work: per-model
health from the last 30 minutes (healthy / degraded / down / cooling down after a rate limit, p50/p95 latency);
fallback order puts unhealthy models last; a rate-limited model is skipped for 60 s; admin health table. Implementation:
`ai/health.ts`, `orchestrator.server.ts`, `admin/Monitoring.tsx`. Tests: unit (5); e2e shows the health table loads.
Limitations: no real provider was exercised; the Gemini model order is an owner decision. **REQUIRES PRODUCTION
VERIFICATION**

**G07 Error monitoring.** Original: no error monitoring or alerting. Implementation: `observability.ts`,
`monitor.server.ts`, `api/monitor.functions.ts`, `client-errors.ts`, `server.ts`, `admin/Monitoring.tsx`, table
`app_errors`. Work: a request id on every response (`X-Request-Id`, kept if a well-formed one comes in);
server, SSR, AI and database errors and uncaught browser errors recorded in `app_errors` with severity, source, route
and fingerprint, redacted (emails, phone numbers, keys, tokens, UUIDs, Bangla text) and capped; grouped in Admin → AI
providers; optional alert webhook (`ALERT_WEBHOOK_URL`, https, once per error per 10 minutes). Tests: unit (2); e2e
`gaps` G07 (request id, a browser error lands redacted, staff see it). Limitations: alerting is off until the owner sets
a webhook; no external monitoring service. **IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS**

**G08 Classes 9–10, G09 English Version.** No books supplied; nothing was generated. `docs/content-ingestion.md` lists
exactly what's needed and the existing OCR → pack → import pipeline. **BLOCKED BY MISSING DATA** (both)

**G10 Curriculum links.** Original: topics, objectives, formulas, misconceptions existed for one chapter. Work:
subtopics (one level, same chapter), prerequisites between topics of the same book with a written reason and optional
evidence passage, loop check, review steps, audit; students see only reviewed links between reviewed topics.
Tests: e2e `gaps` G10. Limitations: no links were authored (that needs evidence and a reviewer). **IMPLEMENTED BUT
REQUIRES HUMAN REVIEW**

**G11 Evidence labels.** Original: tutor copy said "checked textbook passages" where OCR text may be used.
Implementation: `tutor/evidence.ts`, `AiExplanation.tsx`, `Tutor.tsx`, `modules.ts`, `REVIEWED_VISIBLE` in
`retrieval.server.ts`, `studio.functions.ts`. Work: tutor answers say when cited text is unreviewed OCR and summarise source quality;
"checked" wording removed where text may be OCR; IntelliSummary and MemoryCards use reviewed text only. Tests: e2e
`intellitutor`. Limitations: the landing page still says "checked textbook passages" (3 places); not changed because
the landing page must not be modified. **COMPLETE AND VERIFIED** (outside the landing page)

**G12 Backup and recovery.** Verified read-only: the organisation is on the **Free plan**; Supabase's docs say daily
backups are for Pro, Team and Enterprise and PITR is a paid add-on, so production has no backup we can rely on.
Work: read-only export, restore that refuses Supabase hosts and checks checksums, and a drill. Tests: local drill (run 2: 3/3; every table's checksum identical after restore, and the Supabase-URL refusal). Limitations: never run against production (needs its database URL and
approval); no schedule or off-site storage yet. **IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS**

**G13 CI and staging.** Original: a CI file existed but was invalid YAML, so nothing ran; no staging. Work: CI fixed
and a migrations job added; staging plan written. Implementation: `.github/workflows/ci.yml`, `docs/operations.md`. Tests: YAML parses; the
migration re-run and the RLS/grants check pass locally. Limitations: never run on GitHub; e2e suites not in CI; no
staging project. **PARTIALLY IMPLEMENTED**

**G15 Creative questions.** Work: stems with parts ka–gha, levels, marks, model answers and rubrics; drafts → reviewed →
published with a database trigger that refuses anything else; papers by subject and chapters with question count,
"answer any N" and a server-side timer; answers saved as you go and after refresh; submit; self-marking against the
reviewed rubric with partial credit; results by level; past papers. Sources are textbook exercise, teacher-written or
AI draft, never "board question"; results say "not an official board mark". Tests: unit (6), e2e `gaps` G15.
Limitations: no reviewed questions exist; marking is self-marking, not teacher or AI marking. **IMPLEMENTED BUT
REQUIRES HUMAN REVIEW**

**G16 Semantic search.** Hybrid (keyword + embeddings, reciprocal-rank fusion, fail-closed) already existed. Work: an
evaluation harness using reviewed learning outcomes as queries. Local lexical baseline on 12 queries: hit@1 0.92,
hit@3 0.92, MRR 0.92 (tiny set; outcomes are printed in their own chapters, so this is a smoke test). No embeddings
were made up. Limitations: the production index isn't built (a production write, ~9k free-tier calls, needs
approval); no semantic evaluation yet. **PARTIALLY IMPLEMENTED**

**G17 Database advisor fixes.** Original: 9 functions with a mutable `search_path`, 15 unindexed foreign keys,
`rate_events` without a primary key. Implementation: `20261208140000_hardening_exams_curriculum.sql`. Limitations: not
applied; the advisors must be re-run after applying. Work: additive migration: fixed `search_path` on the flagged functions, 15 foreign-key
indexes, a primary key for `rate_events`. Tests: fresh Postgres 17, run twice, and the CI re-run step reproduced;
a date function result checked unchanged. **REQUIRES PRODUCTION VERIFICATION**

**G18 Accessibility.** Automated (Chromium, DOM rules, axe not available): language, one main landmark, headings,
accessible names, image alt, labelled fields, no positive tabindex, 24px targets, no sideways scroll at 320px, a
visible skip link; 8 pages at 320px and 1280px. It found and fixed: the public header's menu button pushed off a 320px
screen, no `main` on Help, small chapter links. Manual: none done — no screen reader, no real devices, no colour
contrast measurement. **PARTIALLY IMPLEMENTED**

**G19 Offline reading.** Work: explicit "Save for offline"; IndexedDB storage with content version, 30-day expiry and
class/medium/curriculum; library page cached with the app shell; storage used; out-of-date and expired copies flagged;
remove one or all; cleared on sign-out; class/medium/curriculum checked offline against the last known profile. Tests:
e2e `offline` with real disconnection (browser offline and server stopped). Limitation that needs an owner decision:
the book's own text is packed only when its licence is recorded as permitted; every production book is
`permission_pending`, so production packs today are outlines (outcomes, reviewed topics, formulas), and the control
says "Outline saved for offline". **IMPLEMENTED BUT REQUIRES HUMAN REVIEW**

**G20 Streaming.** Not done. Each tutor answer is checked on the server before it's shown (valid structure, citations
that point at retrieved passages, grounding level); streaming would show text before that check. Safe alternative:
show the found sources first, then the checked answer (needs the tutor call split in two). **NOT IMPLEMENTED**

**G21 Lint.** The 7 non-formatting errors left are fixed (control-character regexes documented, a `require` replaced,
an empty catch explained); 0 errors with the formatting rule off. New files are Prettier-formatted; old files weren't
mass-reformatted. **PARTIALLY IMPLEMENTED**

**G22 Photo reading.** Original: the audit called it not implemented; it was built and gated on a vision-capable
model. Work: none needed beyond revalidation. Implementation: `api/upload.functions.ts`, `AskInputs.tsx`. Existing: preview, a privacy notice, transcription with `[…]` for unreadable parts and a list of
best guesses, the student confirms or edits before sending, no image stored, 30-day retention of words, a repeat photo
isn't processed twice. No made-up confidence numbers. Tests: e2e `inputs` with a mock vision model. Limitation:
whether it's on in production is unverified. **REQUIRES PRODUCTION VERIFICATION**

**G23 Strict CSP.** Work: a per-request nonce on every script the server renders; a strict policy (nonce +
strict-dynamic, no inline scripts, `object-src 'none'`) sent as `Content-Security-Policy-Report-Only`; the enforced
policy is unchanged. Tests: e2e `csp` (nonces match, fresh per response, incoming header ignored, no Report-Only
violations on 7 pages). Limitations: checked on signed-out pages and on the local Node server only; on Vercel, if the
header can't be set the page falls back to today's policy (safe). Enforcing it is a later step. **PARTIALLY
IMPLEMENTED**

G14 (18 synthetic production accounts) was out of scope and untouched.

## C. New functionality

- Admin, Question review: filters, totals, paging, version history, duplicate warnings and blocking, topic mapping.
- Admin, Passage review: text search, confidence filter and sort, bulk reject with a reason.
- Admin, Topics: subtopics; prerequisites with reason, evidence passage, loop check, review. Students: "Learn these
  first" and subtopics on topic pages (reviewed only).
- Admin, Creative questions: authoring with parts, levels, marks, model answers, rubrics; review and publish.
- Students, `/model-test`: board-format practice papers, timer, autosave, submit, rubric self-marking, results by level.
- Admin, AI providers: model health and recent errors. Server: request ids, error recording, optional alert webhook.
- Students: "Save for offline" on chapters and the `/offline` library.
- Security: per-request script nonces and a strict Report-Only CSP.
- Ops: `db-export.mjs`, `db-restore.mjs`, backup drill, retrieval evaluation harness, CI migrations job.

## D. Educational data status

No educational content was added or changed today, in production or in seed data.

| Production (read-only audit, 8 Dec morning) | Count |
| --- | --- |
| Textbook passages | 9,168 (16 checked, 9,152 unreviewed OCR) |
| Published questions | 22, all Class 7 Mathematics ch. 2; 14 AI drafts awaiting review |
| Topics / objectives / formulas / concept links | 4 / 12 / 2 / 1 (one chapter) |
| Creative questions, prerequisite links | 0 / 0 (tables not yet in production) |
| Embeddings | 0 |
| Classes with books | 6, 7, 8 (Bangla Medium); none for 9–10; no English Version |
| Books with recorded NCTB permission | 0 (all `permission_pending`) |

## E. Security and reliability

Verified locally: strict nonce CSP in Report-Only with zero violations on 7 pages (enforced policy unchanged); request
ids; redacted error logging; RLS on every table and no browser-role grants (incl. the new tables); creative questions
and questions can't be published without review (database triggers); prerequisite loop prevention; offline library
cleared on sign-out; restore refuses production hosts; provider health ordering.
Remaining risks: no production backups (Free plan); no password reset in production (no email provider); CSP still
enforces inline scripts until the strict policy is promoted; alerting off without a webhook; e2e tests not in CI; no
staging; landing page overstates verification.

## F. Testing

Run 2, one clean pass on the final code (commit `e1d66f8` on main; the release branch has the same tree):
- Unit: 270/270. TypeScript: no errors. ESLint (formatting rule off): 0 errors, 45 warnings.
- End to end, 23 suites, 867/867 checks: gaps 35, study 39, quiz 48, universe 67, studio 46, intellitutor 25, ai 26,
  curriculum 29, grade7 44, content 27, inputs 20, start 16, layout 5, accounts 54, security 12, csp 7, a11y 25,
  offline 25, home 55, theme 172, judge 31, multi 39, eval 20.
- Backup drill: 3/3.

Run 1 was not one clean pass: it found two test failures caused by this work (a topic-row locator made ambiguous by
the new prerequisite picker, and a label clash with the new passage search), both fixed before run 2. Run 1's logs for
the judge, multi and eval suites were lost when the build sandbox moved, so their run-1 result isn't recorded.

Also: `tsc --noEmit` 0 errors; production build succeeded (every e2e run builds and serves it). ESLint with the
formatting rule off: `src` and `tests` 0 errors / 45 warnings; the whole repository (`eslint .`, as CI runs it) 9 errors /
181 warnings, all 9 in the vendored `packages/` (fnf, quanta), not touched. Prettier: new files formatted; the
repository-wide formatting debt remains. Real AI: none. Staging: none. Production: none.

## G. External blockers

| Needs | For |
| --- | --- |
| Human reviewers | 9,152 passages (G02); questions and creative questions (G01, G15); topic links (G10) |
| Textbooks | Classes 9–10 and English Version PDFs (G08, G09) |
| NCTB permission recorded | book text in offline packs (G19) and whole-chapter text |
| Credentials | `ALERT_WEBHOOK_URL` (G07); production DB URL for exports (G12); an email provider for password reset (owner decision) |
| Infrastructure | staging Supabase project and Preview env vars (G13); Supabase Pro or scheduled exports (G12) |
| Approvals | push, migrations, deploy, embedding index build (G16), production export, one verification account (G05), deleting the 18 synthetic accounts (G14) |
| Owner decisions | landing-page wording; Gemini model order; enforcing the strict CSP |
| Devices | screen readers and physical phones (G18) |

## H. Release readiness

Branch `release/2026-12-08` (same tree as `main`; 71eb770 and 0076ab6 squashed; backup ref `backup/pre-release-squash`).
Migrations: `20261208120000_learning_modules.sql`, `20261208140000_hardening_exams_curriculum.sql` (additive,
re-runnable, RLS, no browser grants). Environment: nothing required; optional `ALERT_WEBHOOK_URL`. Because Vercel deploys
`main` on push, apply the migrations **before** pushing `main`. Full order, rollback and the production verification
plan are in `docs/operations.md`.

## I. Final completion matrix

| Gap | Status |
| --- | --- |
| G01 | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| G02 | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| G03 | Excluded by product decision — email verification is not required. |
| G04 | PARTIALLY IMPLEMENTED |
| G05 | REQUIRES PRODUCTION VERIFICATION |
| G06 | REQUIRES PRODUCTION VERIFICATION |
| G07 | IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS |
| G08 | BLOCKED BY MISSING DATA |
| G09 | BLOCKED BY MISSING DATA |
| G10 | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| G11 | COMPLETE AND VERIFIED (outside the landing page) |
| G12 | IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS |
| G13 | PARTIALLY IMPLEMENTED |
| G14 | Out of scope; untouched (needs separate approval) |
| G15 | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| G16 | PARTIALLY IMPLEMENTED |
| G17 | REQUIRES PRODUCTION VERIFICATION |
| G18 | PARTIALLY IMPLEMENTED |
| G19 | IMPLEMENTED BUT REQUIRES HUMAN REVIEW |
| G20 | NOT IMPLEMENTED |
| G21 | PARTIALLY IMPLEMENTED |
| G22 | REQUIRES PRODUCTION VERIFICATION |
| G23 | PARTIALLY IMPLEMENTED |
