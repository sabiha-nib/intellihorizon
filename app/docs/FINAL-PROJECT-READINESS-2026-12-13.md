# IntelliHorizon: final project readiness for 13 Dec 2026 (updated 11 Dec 2026)

Part A is the product transformation done on 11 Dec 2026 on branch `claude/vigilant-volta-3mhrbb` (base `2c80778`).
Part B, unchanged below, is the 10 Dec report for the curriculum-scope phase; where they differ, Part A is current
(TopicWise, ConceptConnect and the Sky lab listed in Part B have since been removed from the student product).

# Part A: 11 Dec 2026 product transformation

## A1. Status

**Implemented and locally verified. Not production-verified. Release-blocked** on owner decisions only:

1. **Five migrations still unapproved** (`PRODUCTION-MIGRATION-PLAN.md`). This phase adds **no new migration**.
   The dashboard's syllabus completion and the chapter "completed" marks read `wf_outputs` (migration #4); without
   it they show "Completion tracking isn't switched on here yet, so no percentage is shown" on the dashboard, and simply no completed marks elsewhere, instead of failing or inventing numbers.
2. **Landing page** still says "Bangla Version + English Version" (wording change needs your approval). The only
   landing edit made: two feature-list entries that linked to removed pages (TopicWise, the concept lab) were
   taken out so the landing page has no dead links.
3. Not pushed, not deployed, no real AI provider called, no production data touched.
4. Tutor regression gate (`e2e.intellitutor`) and the legacy wrangler e2e suites were not rerun (harness paths are
   gone in this workspace; section A5).

## A2. What changed

| Area | Change | Evidence |
|---|---|---|
| Curriculum | Bangla Medium only, Classes 6–10, Science group (from the previous phase) kept. **Answer-key "chapters"** (উত্তরমালা, অনুশীলনীর উত্তর, Answer key: 6 rows in Classes 6–9 Mathematics and two English books) are no longer shown as lessons anywhere: library, subject, chapter page (404), practice, search, summaries, KnowledgeMap, dashboard "continue". One shared SQL filter, `src/lib/curriculum/answer-key.ts`. Rows are left in the database (already-applied seeds) | unit test; browser: answer-key chapter URL shows "not found" |
| Design system | Palette kept; restrained **sage** added for progress/completion/streak only (`--color-sage*`, dark and light values). Montserrat/Open Sans/Playfair kept; new hero type (`.ih-hello`) | screenshots |
| Light/Dark | Functional toggle in the top bar (desktop and phone), persisted in `localStorage` (`ih-theme`), defaults to the system setting, applied by a CSP-nonced inline script before first paint (no flash), covers the whole signed-in app. Landing page unaffected | browser: toggled, reloaded, persisted |
| Dashboard | Rebuilt: full-name greeting by local time; **Continue** never offers a random chapter (empty state "Ready for your next lesson?"); syllabus completion from verified chapter completions (definition shown); study streak from real activity with the rule written on the card (Bangladesh day, one missed day per 7 forgiven); progress by subject; recent assessments with a trend only after 3 results; focus items. Every card has an honest empty state | browser 18/18; helper unit tests |
| Learning Library | "Sky" concept lab removed (`/sky`, `/learn/fall|tree|share`, `/world/$subject`, `/tomorrow` and 11 unused components). Library is now NCTB subject → book → chapter browsing with verified completion counts and a plain 4-step learning loop. Chapter pages lead with "Learn this chapter with IntelliTutor" and say whether the tutor has the chapter text or will answer from general knowledge | browser |
| IntelliTutor | New layout: sticky conversation bar (rename, delete, new conversation, scope chip for book/chapter/persona/language), docked composer, clearer answer typography with math rendering, visible error with **Retry**. Intelligence, routing, evidence labels and tests untouched | unit suite; browser (mock provider) |
| TopicWise | Student pages removed (`/topics`, `/topics/$id`) and all links. Topic tables, admin TopicAdmin and topic server code kept (used by Twin, ExamArena, family view) | unit test: routes and nav |
| ConceptConnect | **Removed** from the student product: its links pointed at TopicWise pages, it was a flat list of a handful of reviewed links, and KnowledgeMap covers chapter relationships. Admin data/tables kept | unit test |
| KnowledgeMap | Real data only: per-book summary, curved chapter path with labels, verified-completion ring, mobile vertical list, keyboard focus. Still book order, no invented relations | browser |
| FormulaVault | Rebuilt: class/subject/chapter filters (default = student's class), search in Bangla or English, grouped by chapter, expandable symbols/units/conditions, honest badges. 103 curated chapter-mapped formulas + database formulas verified against the book. See `FORMULA-VAULT-COVERAGE.md` | 6 unit tests; browser |
| Wording | Leftover "your sky" copy in sign-in, sign-up, account and privacy mirror replaced with plain wording | grep |

## A3. Four pillars

- **Learn**: Library → chapter → IntelliTutor grounded on the chapter text (or labelled general knowledge).
- **Practise**: quiz and learning sessions unchanged; the no-lesson step now hands off to the tutor.
- **Track**: dashboard and KnowledgeMap read only recorded attempts, sessions and verified completions.
- **Coach**: Learning Coach unchanged; "Mark a chapter done" is the only way a chapter counts as completed
  (opened, ≥5 graded answers, estimate ≥ 0.6), checked server-side by workflow C.

## A4. Security review of this phase

- Every new query filters by the signed-in student's id from the session (`me.id`), never a client value:
  `syllabusProgress`, `recentAssessments`, `completedChapterIds`, KnowledgeMap completion, catalog/subject/chapter
  completion. Chapter and book ids are bound parameters.
- The theme boot script is a constant string with the request's CSP nonce; it reads only `localStorage` and
  `matchMedia`. No user data is rendered with `dangerouslySetInnerHTML`.
- FormulaVault content is static code; database formulas are rendered as text through MathText (no HTML).
- No secrets, keys or production identifiers were added. No new endpoint, table or permission.

## A5. Test results (11 Dec 2026, this workspace)

| Check | Result |
|---|---|
| `bunx tsc --noEmit` | clean |
| `bun test tests/*.unit.test.ts` | **382 pass, 0 fail** (21 files; includes 16 new in `release-1213.unit.test.ts`) |
| Postgres tests (`tests/*.pg.test.ts`) on a fresh local Postgres 16 with all 13 migrations | **15 pass, 0 fail** |
| ESLint, non-formatting rules (`--rule 'prettier/prettier: off'`) | clean. Prettier formatting differs repo-wide, as before |
| `vite build` (node-server preset) | passes |
| Browser walkthrough (built server + local Postgres + local mock AI, Chromium) | **18/18**: sign-up, full-name greeting, empty Continue state, theme toggle + persistence, library without Sky, answer-key chapter hidden, FormulaVault filters/badge/empty state, KnowledgeMap, `/topics` `/sky` `/concepts` `/tomorrow` return 404, tutor thread with composer, phone width without horizontal overflow, no console errors |
| Legacy e2e suites (`tests/e2e.*.mjs`) | **not run**: they need the old wrangler/D1 harness paths, which are not in this workspace. `e2e.quiz`, `e2e.studio`, `e2e.gaps` also still visit the removed `/topics` and `/concepts` pages and must be updated before they are used as a gate |
| Real AI provider | not called (not approved) |

Labels: implemented = all of A2; locally tested = rows above; integration-tested = browser walkthrough on local
Postgres with mock AI; **real-provider verified: no; production-verified: no.**

## A6. Owner decisions

1. Approve the five migrations (or not) — `PRODUCTION-MIGRATION-PLAN.md`.
2. Approve landing-page wording ("Bangla Version + English Version" → Bangla Medium only).
3. Approve pushing this branch, then a preview deploy, then the low-cost live AI check.
4. Optional later cleanup migrations (not written): delete the answer-key chapter rows; drop ConceptConnect tables
   if the admin tool is no longer wanted.

# Part B: 10 Dec 2026 report (curriculum scope phase)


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

## Addendum, 14 Dec 2026: app redesign, palette enforcement and NCTB data

- **Design system:** one design system for every signed-in and auth screen, limited to the 8-colour palette
  and the brand fonts. See `docs/DESIGN-SYSTEM.md`.
  - Enforced in source by `tests/palette.unit.test.ts`.
  - Checked at runtime: 38 routes × 2 themes, 0 off-palette colours.
  - Dead image-studio scaffold removed: 48 files plus unused CSS.
- **Pages restructured:**
  - Dashboard: the greeting is the heading; one main column plus a ruled side rail; no cards nested in cards.
  - Library: subjects as grouped rows.
  - Subject page: an inline stats rule; chapters as one ruled list.
  - Chapter page: NCTB topic outline, printed pages and textbook facts with attribution.
  - Tutor: a subject select replaces 13 pills.
  - Every page: quieter empty states; no glow or blur on the auth pages.
  - Other pages pick up the new tokens and components.
- **Landing page:** pixel-identical to the previous build in 6 viewport/theme combinations, and no landing file
  changed.
- **NCTB datasets:** see `docs/NCTB-DATASET-INTEGRATION.md`.
  - NCTB-MCP structure metadata integrated: 163 chapters, 458 topics.
  - BanglaEdu Bench used for validation: 28 of 28 Class 9-10 dev items resolve.
  - After the dataset hosts were allowed, the four Mendeley datasets were checked: all CC BY 4.0, metadata
    read, but scripted file downloads are blocked by Cloudflare.
  - NCTBench was downloaded and profiled (12,203 + 200 pairs). It is benchmark data only: it quotes NCTB text
    and covers other books.
  - nctb.gov.bd has a broken TLS certificate chain. NCTB.cloud is an independent mirror and was not used.
- **Not built, on purpose:** KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy and Study Momentum Engine are
  MillionX features (see README).
- **Unchanged:** production is still on `main` at `2c80778`, and the five pending migrations are still
  unapplied.
