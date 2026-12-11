# IntelliHorizon: final project readiness (prepared 10 Dec 2026, for 13 Dec 2026)

## 1. Executive summary

**Status: code-complete for the requested changes and locally integration-verified on mock AI providers.
Release-blocked**, and not "release-ready", for four reasons:

1. **Five production migrations, not four, need approval.** The fifth (`20261210120000_bangla_medium_only.sql`)
   implements the Bangla-Medium-only scope. It is the only one that changes existing rows: it moves any
   English Version profiles to Bangla Medium (class kept).
2. **The landing page still advertises "Bangla Version + English Version"**, because the brief forbids landing-page
   edits. Changing it needs your approval.
3. **The tutor regression gate (`e2e.intellitutor`) was not rerun** after this phase's tutor edits. Its Class 7
   fixture couldn't be moved into the test sandbox (section 7).
4. Push/deploy, a one-off live AI check (no real Gemini/Groq call has been made), and optionally `CRON_SECRET`.

What was done:
- Curriculum is now NCTB **Bangla Medium only**, Classes 6-10. Classes 9-10 offer the **Science group only**. The
  English subject stays.
- One data-quality defect fixed: formula OCR in Higher Mathematics, Physics and Chemistry is now held for review.
- Rate limits added to four functions, the Bloom label made honest, non-formatting lint cleaned.
- Results: type-check clean; unit 366/366; Postgres 15/15 (workflows + the scope migration on real rows);
  24 end-to-end suites pass (CSP in both modes). Not verified: the tutor gate, and the paid-provider
  `multi`/`eval` suites (section 9).

## 2. Branch and commit

- Branch **`feature/final-release`**, built on GitHub `main` (`687f9bf`), so it imports into `~/ih-push` directly.
  Final commit: see the README in the source package.
- History note: the cloud workspace was reset on 10 Dec. The previous branch's base commit (`78ed9f8`,
  release/2026-12-09) existed only there and in no package on the owner's computer, so it was lost. The first commit
  on this branch (`24dab68`) restores the exact source tree of `feature/ai-ecosystem` @ `35d13d7` from the 9 Dec
  package, and the work below sits on top. Per-commit history before 35d13d7 is in the earlier bundle, which needs the
  lost base commit to import. The earlier packages (`ec2eba6f`, `0f2f4326`) and every bundle on the owner's
  computer were checked; none contains it.

## 3. Completed in this phase

| Area | Change | Evidence |
|---|---|---|
| Curriculum scope | English Version removed from signup, profile validation (server refuses `nctb-english`), onboarding `/start` (medium step removed), Learning Library, `/sky`, admin book registration, tutor prompts and routing, labels, help FAQ, meta text; medium type narrowed to `"bangla"` | `tests/curriculum-scope.unit.test.ts` (14), e2e start 13/13, curriculum 30/30, grade7 43/43 |
| Humanities / Business Studies | Never seeded or selectable (verified). Class 9-10 notes now say "Science group only". No new tutor refusal triggers were added (a first attempt did, and it was reverted because the tutor gives no lesson for an "unsupported subject") | unit tests |
| Data migration | `20261210120000_bangla_medium_only.sql`: removes English Version placeholder offerings; moves `nctb-english` profiles to Bangla Medium (keeps class) | grade910 17/17, grade7 counts |
| Landing page | **Untouched** (`Home.tsx`, `routes/index.tsx` unchanged). It keeps its own frozen copy of the old scope values, so it still advertises "Bangla Version + English Version" (see section 11) | home 56/56 |
| Formula OCR | `math_unverified` hold now covers Higher Mathematics, Physics and Chemistry, not only Mathematics | unit test |
| Security | hourly limits on `voiceTurn`, `exploreCareers`, `scoreChange`, `markChapterDone` | code review, coach 16/16 |
| Bloom | Coach shows "Suggested next Bloom level" (a suggestion, not a measured level) | coach 16/16 |
| Lint | 13 `any` errors in the agent/workflow code annotated with reasons; non-formatting lint is clean | eslint |
| Docs | this report, `PRODUCTION-MIGRATION-PLAN.md`, `RELEASE-CHECKLIST.md`; curriculum skill states the scope | - |

## 4. Feature completion matrix

Labels: **LV** = locally verified by an end-to-end suite (browser + server + local Postgres, mock AI);
**IV** = implemented, not fully verified; **BL** = blocked by an external dependency. None is production-verified.
Auth and student ownership are enforced by the shared `guard()` / session checks on every server function (security
suite 12/12).

| Feature | Route | Status | Suite (this session) |
|---|---|---|---|
| IntelliTutor (Bangla/Banglish/English, follow-ups, no-book fallback) | `/tutor` | LV on mocks; **regression gate not rerun**; live model BL | start, curriculum, grade7, grade910, conversations, gaps |
| PersonaShift (tutor personas/styles) | `/tutor` | IV | (covered inside the tutor suites, not on its own) |
| Learning Library | `/learn`, `/books`, `/subjects` | LV | curriculum, grade7, grade910 |
| TopicWise | `/topics` | LV | gaps, quiz |
| IntelliQuiz | `/quiz` | LV | quiz 48/48 |
| HorizonPath | `/path` | LV | universe, quiz |
| SmartRevision | `/revision` | LV | quiz |
| Learning Twin | `/twin` | LV | studio 46/46 |
| KnowledgeMap | `/knowledge-map` | LV | universe, quiz |
| ConceptConnect | `/concepts` | LV | studio |
| FormulaVault | `/formulas` | LV | studio |
| ExamArena / model tests | `/exam-arena`, `/model-test` | LV | study, gaps |
| Learning Analytics | `/insights`, `/progress` | LV | universe, grade7 |
| IntelliXP (XP, leaderboard) | `/leaderboard`, `/achievements` | LV (leaderboard); achievements IV | study |
| MemoryCards | `/cards` | LV | studio |
| SmartNotes | `/notes` | LV | studio |
| IntelliSummary | `/summary` | LV | studio |
| Explain It Back | in practice/chapter pages | LV | coach, universe (practice) |
| Reflection | `/reflect` | LV | studio |
| Multimodal Desk (photo/PDF/voice inputs) | tutor inputs | LV on mock vision; live photo reading needs a vision-capable model: BL | inputs 20/20 |
| Mistake Replay | `/mistakes`, `/coach` | LV | quiz, study, coach |
| Weak Spots | practice/gaps | LV | gaps 36/36 |
| Learning Coach | `/coach` | LV (next steps, Mistake Replay, interventions, chapter-done → Workflow C, working checker, Career Navigator) | coach 16/16 |
| Voice agent, score-change measurement | server functions only | IV: engine-tested, no page calls them | unit |

## 5. Four-pillar verification

| Pillar | Verified locally | Not verified / limits |
|---|---|---|
| 1 Agents | registry, zod contracts, plans, parallel steps without record overwrite, retries, budgets, permissions, content-free traces, ownership (agents 20, coach e2e) | teaching/vision agents on mocks only |
| 2 Workflows | idempotency, retries and dead-letter, concurrency claim, approvals, one intervention per chapter, chapter-done trigger from the UI (workflows.pg 11/11, coach e2e) | scheduled advancing needs `CRON_SECRET` + cron entry (owner) |
| 3 Local LLM | loopback-only gateway, health check, privacy mode, task allow-list (local-llm 8) | benchmark (9 Dec, 6 models, 4-core CPU sandbox): no model good enough for Bangla, all ≤ 1/5 on Banglish. **Not selected; not a replacement for Gemini/Groq.** Optional and off by default |
| 4 Skills | 14 skills, 32 structure/trigger checks; index in `.claude/skills/README.md`; security skill exercised on the 9 Dec diff | auto-discovery in a separate Claude Code session not run |

## 6. Curriculum scope and validation

Bangla Medium only; Classes 6-8 keep their eight subjects; Classes 9-10 = Bangla 1st/2nd, English 1st/2nd,
Mathematics, Higher Mathematics, Physics, Chemistry, Biology, BGS, ICT. Class 10 uses the Class 9-10 books (stored
once at grade 9). Class 9-10 data: 12 books, 236 chapters, no duplicate or overlapping chapters, BGS chapter 4 starts
on printed page 45 (re-checked 10 Dec). **Not verified:** the importer on all 3,186 pages. It was exercised on a sample
earlier; maths OCR contains unreadable formulas, and those passages now stay hidden until a reviewer confirms them.
No Class 9-10 text is imported in production.

## 7. Tutor quality

The fallback behaviour (answer from general knowledge, labelled, never with an invented citation) and the language
cases are covered by unit tests (`intellitutor.unit`, `phase4/5/9.unit`) and by the conversations, gaps, curriculum and
grade suites on mock providers. Tutor code changed this phase only where English Version was removed (prompt line,
keyword order for English Version students). **The full regression gate `e2e.intellitutor`
(Pluto/dwarf planet, Banglish, Bangla, English, follow-ups, missing passages, provider failure) last passed 35/35 on
9 Dec and was not rerun this session.** Its fixture (the Class 7 text pack) is on the owner's computer, and neither
the computer's session shell nor this workspace could transfer it to the test sandbox. Rerun before release. Route: the owner uploads the pack from their own Terminal (one `curl` command), then
`scripts/content/import-pack.ts` builds the SQL and the suite runs here.

## 8. Security review (changed files and new queries)

Server functions: origin + session (`guard()`), per-user filters, admin functions behind `requireAdmin()`. New tables:
`ih_app` grants, RLS, revoke from anon/authenticated. Uploads: size, magic-byte and hourly limits (photo path
included). Rate limits now on every coach function. Cron: bearer secret ≥ 16 chars, constant-time compare, 404 when
unset. Retention deletes only agent traces older than 30 days and step records of succeeded/cancelled runs older than
180 days; active, waiting, failed and dead runs are never touched. Traces hold counts and ids, not student text
(asserted in coach e2e). CSP: strict nonce policy passes in Report-Only and enforced modes. Open: none blocking.

## 9. Test results (final code, local)

| Check | Result | Mock or live |
|---|---|---|
| Type-check | clean | - |
| Lint | 0 non-formatting errors after fixes; 10,667 prettier formatting warnings (existing long-line style) | - |
| Unit (20 files) | 366/366 on the final source | deterministic; AI doubles |
| Postgres: workflows + scope migration | 15/15 (11 + 4) | real local Postgres 17 |
| e2e start / curriculum / grade7 / grade910 | 13/13 · 30/30 · 43/43 · 17/17 | mock AI |
| e2e coach / quiz / study / studio / gaps / conversations | 16/16 · 48/48 · 39/39 · 46/46 · 36/36 · 14/14 | mock AI |
| e2e ai (incl. provider outage and timeout) / fallback (Gemini → Groq, provider failure) | 26/26 · 7/7 | mock providers, production-like routing |
| e2e content / inputs (photos, PDFs, voice fallback) / judge | 27/27 · 20/20 · 31/31 | mock AI / mock vision |
| e2e universe / home (landing) / offline / a11y / accounts / layout / theme | 67/67 · 56/56 · 25/25 · 25/25 · 54/54 · 5/5 · 172/172 | - |
| e2e security / csp (Report-Only) / csp (enforced) | 12/12 · 11/11 · 10/10 | - |
| e2e multi, eval (admin evaluation of paid providers) | **not reliably verified**: 33/39 and a timeout under a reconstructed config; the original multi-provider test config was lost, and this phase changed no provider code | mock providers |
| e2e intellitutor (tutor regression gate) | **not run** (fixture unavailable, section 7) | - |

Environment note: the test harness (local Postgres, runner, configs, fixtures) was rebuilt on 10 Dec after the
workspace reset. Some failures came from settings in the lost configs (timeouts, judge limits, provider keys); they
were matched to the tests' own comments, not to the results.

## 10. Real versus mocked

Every AI path (tutor, checker, vision, embeddings) is verified only against local mock providers. No real Gemini or
Groq request was made (not approved). Local-model results are from real local inference (9 Dec benchmark).

## 11. Production blockers and decisions for the owner

1. **Approve the five migrations** (`PRODUCTION-MIGRATION-PLAN.md`); #5 changes existing English Version profiles.
2. **Landing page:** it still says "Bangla Version + English Version" and shows an English Version card. Changing it
   needs your approval (the brief forbids landing-page edits); it is a two-line data change once approved.
3. Rerun `e2e.intellitutor` (needs the Class 7 pack in the test environment) before release.
4. Push, preview, merge, deploy (`RELEASE-CHECKLIST.md`).
5. One low-cost live AI check (~6 requests).
6. Optional: `CRON_SECRET` + daily cron for workflow advancing and retention.
7. **Business Studies questions:** naming Accounting, Finance and Banking or Business Entrepreneurship makes the
   tutor reply "not offered" with no lesson. That behaviour predates this phase and was kept. Under "curriculum-grounded,
   not curriculum-restricted" you may prefer a labelled general-knowledge answer instead. That is a small change,
   but it changes tutor behaviour, so it needs your decision.

## 12. Known limitations

No real-student learning-improvement figure exists. Score-change measurement is built (baseline vs later answers,
with an interval and comparability checks, never causal) but no page shows it yet. Bloom: answers confirm only Remember
and Apply; higher levels are suggestions. Voice: browser speech plus a server agent with no page calling it. Career
Navigator content needs a teacher's review. Class 9-10 text is not imported. Formula OCR needs human review. The
repository is public (no textbook pages committed).

## 13. Recommended next action

Approve the five migrations together with the push (#5 must ship with the code). Separately, decide on the landing-page wording and the Business Studies behaviour (section 11), and run the tutor gate.
