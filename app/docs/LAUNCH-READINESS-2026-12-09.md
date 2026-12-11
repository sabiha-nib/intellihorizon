# Launch readiness report (9 December 2026 milestone)

Prepared 8 December 2026, evening (Dhaka). Everything here is local, read-only against production, or a plan.
Nothing was pushed, deployed, migrated or changed in production, and no production account was created or deleted.

Test kinds used, kept separate throughout:

| Kind | Used today? | Notes |
| --- | --- | --- |
| Mock AI | Yes | local doubles: `tests/mock-ai.mjs` (single provider) and `tests/mock-providers.mjs` (Gemini, Groq, Anthropic and OpenAI wire formats) |
| Real Gemini / real Groq | **No new calls** | production's own request log from 7 Dec was read (read-only) as evidence; no request was sent today |
| Local DB | Yes | fresh Postgres 17 per suite; real Class 7 Science OCR text loaded for tutor and retrieval tests |
| Staging | No | none exists |
| Production | Read-only SQL and env-var names | no writes |

## A. Executive summary

IntelliTutor no longer refuses answerable questions: the Pluto failure in the production log (7 Dec, 14:26) was a
retrieval gate, fixed in 687f9bf (deployed) and closed further today (a class with no books now gets a labelled
general explanation; prompts now require the real reason in why-questions). A permanent 7-case launch regression
(Pluto, Banglish, Bangla, English, follow-up, missing evidence, Gemini timeout → Groq) runs against the real app
workflow with mock AI. The stricter nonce CSP was tested in **enforced** mode on public and signed-in pages with no
violations and can be switched on (`CSP_STRICT=enforce`). A daily encrypted backup workflow and a verified
export → encrypt → decrypt → restore round trip are ready, but **no production backup exists yet**.

The biggest launch risks are not code: no backups, the two migrations not applied, the primary Gemini model timing out
in production (64% of its calls on 7 Dec), 9,152 of 9,168 passages unreviewed, 22 practice questions in total, no
textbook licence recorded, Vercel Preview pointing at the production database, and CI never having run.

## B. Revalidated G01–G23 matrix

Rechecked against the working tree (`main`, commits listed in `docs/operations.md`) and production (read-only).

| Gap | Status now | Evidence |
| --- | --- | --- |
| G01 Question bank | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | tooling tested (e2e `gaps`); production: 22 published, 14 drafts |
| G02 Passage review | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | tooling tested; production: 16 of 9,168 reviewed |
| G03 | Excluded by product decision — email verification is not required. | password reset still needs email (no provider) |
| G04 Release | PARTIALLY IMPLEMENTED | release branch + bundle; not pushed |
| G05 Production verification | REQUIRES PRODUCTION VERIFICATION | plan in `docs/operations.md`; not run |
| G06 Providers | REQUIRES PRODUCTION VERIFICATION | fallback tested with Gemini+Groq doubles; production log shows the primary model failing |
| G07 Monitoring | IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS | recording verified locally; no webhook, no test alert received |
| G08 Classes 9–10 | BLOCKED BY MISSING DATA (in this release) | books supplied 8 Dec; implemented on `feature/class-9-10`, not in this release |
| G09 English Version | BLOCKED BY MISSING DATA | no books |
| G10 Curriculum links | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | no links authored |
| G11 Evidence labels | COMPLETE AND VERIFIED (outside the landing page) | e2e `intellitutor` |
| G12 Backups | IMPLEMENTED BUT REQUIRES EXTERNAL CREDENTIALS | workflow ready; needs a read-only role and two secrets |
| G13 CI/staging | PARTIALLY IMPLEMENTED | CI never run on GitHub; no staging |
| G14 Synthetic accounts | Not touched | needs separate approval |
| G15 Creative questions | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | engine tested; 0 reviewed questions |
| G16 Semantic search | PARTIALLY IMPLEMENTED | code and evaluation ready; index empty (0 embeddings) |
| G17 DB advisors | REQUIRES PRODUCTION VERIFICATION | migration tested locally twice |
| G18 Accessibility | PARTIALLY IMPLEMENTED | automated checks only |
| G19 Offline | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | works; production packs are outlines until licence recorded |
| G20 Streaming | NOT IMPLEMENTED | by design, see section F |
| G21 Lint | PARTIALLY IMPLEMENTED | 0 errors in `src`/`tests`; formatting debt |
| G22 Photos | REQUIRES PRODUCTION VERIFICATION | mock vision only |
| G23 CSP | IMPLEMENTED BUT REQUIRES HUMAN REVIEW | enforce mode tested locally; owner switch |

## C. IntelliTutor: root cause and results

**Root cause (from production's own log).** On 7 Dec at 14:26 the Banglish Pluto question got `status: not_found`
and no explanation: lexical search on Latin-script words found nothing in the Bangla book, and nothing was generated
without a passage. After 687f9bf (Banglish → Bangla terms, general knowledge when evidence is missing), the same
question three more times produced `partial` + an AI answer (Chapter 12 passages, unreviewed). The last production
answer corrected the misconception and named the dwarf-planet classification, but gave only a vague reason ("doesn't
meet certain conditions"), and it came from the fallback model after the primary Gemini model failed.

**Fixed today.**
- A student whose class or version has no books (`no_books`) now gets a labelled general explanation instead of
  nothing. Retrieval is evidence, not a gate.
- Both tutor prompts now require the specific reason or criterion for why/how questions (Pluto: it hasn't cleared
  its orbital neighbourhood), in words for the student's class.
- Loading is announced to screen readers.

**Permanent regression (mock AI, real app workflow, real Class 7 Science OCR text), all passing:**

| # | Case | Checks |
| --- | --- | --- |
| 1 | Pluto (Banglish, Class 7 Science ch. 12) | understood, answered in Bangla from ch. 12 evidence, not refused; model told class + "correct the wrong idea first" + orbital-neighbourhood criterion; every cite is a retrieved passage |
| 2 | "Newton er third law ta easy kore bujhao." | taught in Bangla, not refused |
| 3 | "সালোকসংশ্লেষণ কীভাবে ঘটে?" | grounded in Science, taught |
| 4 | "Why does the Moon not fall onto Earth?" | taught in English, not refused |
| 5 | "Accha, tahole eta keno hoy?" after 3 | continues the topic; model given the previous question |
| 6 | Evidence unavailable | general explanation, no source/page/chapter claimed, labelled "isn't from any textbook" |
| 7 | Gemini hangs (production settings: 3-model Gemini chain, Groq, `AI_RETRIES=0`; 3 s timeout in the test) | Groq answers; each Gemini model tried once (3 timeouts, 10.3 s in the test → about 36 s + Groq with production's 12 s timeout, inside the 58 s client limit); after repeated failures the next question goes straight to Groq (0 Gemini calls, 1.4 s); both down → honest message, passages still shown |

What mock tests cannot show: the quality of a real model's explanation. That needs real-provider runs (section K).

## D. Textbook dataset and retrieval

Production corpus (read-only, 8 Dec): 27 textbooks (Classes 6, 7, 8; Bangla medium; 9 books each), all `indexed`,
all chapters with page ranges, **all licences `permission_pending`**.

| Measure | Value |
| --- | --- |
| Passages | 9,168 (4.81 M characters, average 525) |
| Reviewed by a person | 16 (Class 7: Maths 7, Bangla 1st paper 7, Science 2) |
| OCR confidence < 70 / < 80 | 85 / 304 |
| Passages with > 2% unreadable marks (…) | 258 |
| Tiny passages (< 60 characters) | 15 |
| Embeddings | 0 (table `passage_embeddings` exists) |
| Published questions | 22 (Class 7 Maths ch. 2); 14 AI drafts |

Retrieval evaluation (local DB, real Class 7 Science OCR text, the tutor's lexical steps, no model, no embeddings;
33 student-style queries; expected chapter computed from the book, not hand-labelled — `docs/retrieval-eval-2026-12-09.json`):

| Form | n | hit@1 |
| --- | --- | --- |
| Bangla | 8 | 1.00 |
| English | 8 | 1.00 |
| Banglish | 8 | 1.00 |
| Misspelt Banglish | 6 | 1.00 |
| Paraphrase (no textbook words) | 3 | 0.33 |

The expected chapter comes from the same Bangla term that the Bangla queries contain, so the Bangla row is close to
circular; the informative rows are English, Banglish and misspelt (which need the rewrite steps) and the three
paraphrases. Paraphrases are the weak spot. In the app, a no-result query goes to the model's "understand" step and then to a
general answer; semantic search is the proper fix.

**Semantic index plan (not run; needs approval).** Provider: `gemini-embedding-001` through the existing Gemini key
(`GEMINI_TIER=free` in production), 256 dimensions (Matryoshka slice), 16 passages per request → about 573 requests for
the whole corpus. Cost: $0 on the free tier (rate limits apply and were not verified); at the paid price of $0.15 per
1 M input tokens the whole corpus is well under $1. Storage ≈ 21 MB of JSON vectors (Free plan: 500 MB). Index the
same passages students can already retrieve (unreviewed OCR included, still labelled as such). Limitation: search
loads every vector in the student's class into memory per question (up to ~3,500 × 256 floats); acceptable for a pilot,
pgvector before scale. Proposed test batch: Class 7 Science ch. 12 (about 40 passages, 3 requests), then the same 33 queries through
the tutor's hybrid path (the harness covers the lexical steps only today; a hybrid run needs the index), report,
then decide on the rest.

## E. Provider integration status

Production configuration (names and plain values only; secrets not read): `GEMINI_MODEL=gemini-3.6-flash`,
`GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.8-flash`, `GEMINI_TIMEOUT_MS=12000`, `AI_RETRIES=0`,
`GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_TIER=free`, budgets `AI_DAILY_BUDGET_USD=3`, `AI_MONTHLY_BUDGET_USD=25`.
Keys present: Gemini (production + development, **not preview**), Groq (production only).

Real calls in production's log since 1 Dec (made during earlier live testing; none today):

| Model | ok | failed | p50 / p95 (ok) |
| --- | --- | --- | --- |
| gemini-3.6-flash (primary) | 7 | 16 timeouts, 2 rate-limited | 7.6 s / 22.8 s |
| gemini-3.5-flash-lite | 17 | 9 errors (+5 "insufficient") | 2.4 s / 8.6 s |
| gemini-3.8-flash | 5 | 12 errors, 11 timeouts | 9.6 s / 20.4 s |
| groq openai/gpt-oss-120b | 29 | 0 | 2.2 s / 3.6 s |

Found and fixed today while testing this: when Gemini hung, the student waited for every Gemini model as author and
then once more for Gemini as reviewer; a provider that already failed in a request is no longer asked to review it.
Health ranking now moves a hanging model to the back after three failures, so later students go straight to Groq.
Recommendation (owner config change): make `gemini-3.5-flash-lite` the primary and drop 3.8 from the chain (or let
Groq author first), because the first students after Gemini starts hanging still wait about 36 seconds.

## F. Feature-by-feature verification (local, mock AI)

| Feature | Verified locally by | Production |
| --- | --- | --- |
| IntelliTutor ask, follow-up, history, rename, delete, isolation, failure recovery | `intellitutor` (35), `conversations` (13), `fallback` (6) | answers seen in log; new code not deployed |
| Streaming | not built: answers are checked on the server before display; streaming would show unchecked text. Loading state and screen-reader announcement instead. No user "cancel" (58 s client timeout). | n/a |
| IntelliQuiz, Practice | `quiz`: "the graded answer is recorded once, server-side, with XP"; "re-sending the same answer twice adds no attempt and no XP"; "after signing in again, practice history and progress are still there" | 0 attempts ever recorded |
| Spaced Revision | `quiz`: "Smart Revision has scheduled every answered question" | not exercised |
| XP and achievements | `universe`: "XP ledger has one row per rewarded event"; "an achievement was granted from the record"; `study`: leaderboard "shows their real weekly XP" | not exercised |
| Timed exams | `quiz`: "timed at 90 s per question with deferred feedback"; "submitting a timed-out exam still grades what was saved"; `study`: "a refresh during the exam keeps the saved answers and the timer" | not exercised |
| Learning Plans | `study` E group: goals saved; pace from the real chapter count; no day over the daily minutes; isolation between students | not exercised |
| Offline answer queue | `study` J group: kept on the device and labelled; submit refused while only on the device; "sent once and confirmed by the server" | not exercised |
| Model tests (creative questions, rubric self-marking) | `gaps` | tables not created yet |
| Progress tracking | `quiz`, `study`, `universe` | not exercised |
| Offline reading | `offline` (25, real disconnection) | outline-only (licences pending) |
| Homework photos | `inputs` (mock vision) | Gemini vision on by default; unverified |

## G. Security

Verified locally: RLS on every table and no browser-role grants (incl. new tables); sessions and rate limits
(`security`, `accounts`); upload validation by file signature (`inputs`); redacted error logs; per-request nonces on
every server-rendered script; **strict CSP enforced with no violations** on 7 public pages and 11 signed-in pages incl.
the tutor, quiz, model test and offline save (`csp`, enforce mode); HSTS, nosniff, frame DENY intact.
Risks: Vercel **Preview uses the production `DATABASE_URL`**, so any preview deployment reads and writes production;
no backups; password reset impossible without an email provider; landing page advertises "Classes 6–10 | Bangla Version
+ English Version" while only Classes 6–8 Bangla medium have books (landing page unchanged by instruction).

## H. Backup and recovery

No backup of production exists today. Ready: `scripts/db-export.mjs` (read-only), `scripts/db-restore.mjs` (refuses
Supabase hosts), `.github/workflows/backup.yml` (daily 03:17 Dhaka, AES-256 encrypted artifact kept 30 days; inactive
until secrets exist). Verified locally: export → tar → gpg encrypt → decrypt → fresh database → restore, every row
count matching (63 tables); an export that sees no users or passages now fails instead of reporting success. Files: uploads are stored in Postgres (no Supabase Storage keys configured), so the export
covers them. The GitHub repository is **public**, so workflow artifacts are downloadable by anyone signed in to GitHub (protected only by the passphrase): make it private first. Row-level security hides every row from a plain SELECT-only role, so the backup role needs `BYPASSRLS` (e.g. `CREATE ROLE ih_backup LOGIN PASSWORD '…' BYPASSRLS; GRANT USAGE ON SCHEMA public TO ih_backup; GRANT SELECT ON ALL TABLES IN SCHEMA public TO ih_backup;`). Minimum before public launch: create that role, set `BACKUP_DATABASE_URL` and
`BACKUP_PASSPHRASE`, run the workflow once, restore that artifact into a scratch database. Data-loss exposure today:
everything since the project was created.

## I. CI, staging, deployment

CI: valid workflow with unit, typecheck, build, secret scan and migration jobs; **never run on GitHub**; browser e2e
not in CI. Staging: none; Preview shares production's database (fix before pushing any branch). Deployment: Vercel
builds `main` to production on push.

## J. Tests (all mock AI, local database)

**Run 2, one clean pass on the final code:**
- Unit: 271/271. TypeScript: 0 errors. ESLint on `src` and `tests` (formatting rule off): 0 errors, 45 warnings.
  Production build: succeeded (every e2e batch builds and serves it). Prettier: repo-wide formatting debt remains.
- End to end: 927/927 checks in 27 suite runs:

| Suite | Checks | Suite | Checks | Suite | Checks |
| --- | --- | --- | --- | --- | --- |
| gaps | 36 | study | 39 | quiz | 48 |
| universe | 67 | studio | 46 | intellitutor (incl. 7 launch cases) | 35 |
| conversations | 14 | ai | 26 | curriculum | 29 |
| grade7 | 44 | content | 27 | inputs | 20 |
| start | 16 | layout | 5 | accounts | 54 |
| security | 12 | csp (report-only) | 11 | a11y | 25 |
| offline (real disconnection) | 25 | home | 55 | theme | 172 |
| judge | 31 | multi (3 providers) | 39 | eval | 20 |
| fallback (Gemini chain + Groq) | 7 | csp (enforced) | 10 | conversations (CSP enforced) | 14 |

- Backup drill: 4/4 (round trip identical; empty export refused; Supabase restore refused). Encrypted round trip
  (export → gpg → decrypt → restore) checked once by hand.
- Migrations: applied to a fresh Postgres 17 for every suite; newest two re-run cleanly; RLS on, no browser grants.
- Retrieval evaluation: section D.

**Run 1** (same code except the last two fixes) failed twice: the fallback test (it found the reviewer-wait problem,
fixed in `ec04402`), and once the conversations test in enforced-CSP mode, where the thread wasn't found after
renaming. It passed on every later run (3 times) and the cause wasn't identified; treat it as a possible flake to
watch.

Real Gemini, real Groq, staging and production tests: **none today.**

## K. Missing credentials, data and approvals

- Approvals: push; apply the two migrations; deploy; real-provider test runs (a few free-tier calls); embedding test
  batch then full index; production export; one synthetic verification account; deleting the 18 synthetic accounts.
- Credentials/config (owner): backup role + two secrets; `ALERT_WEBHOOK_URL` + one test alert; Preview
  `DATABASE_URL` pointing at a staging database; Gemini model order; `CSP_STRICT=enforce`; an email provider if password
  reset is wanted.
- Data/people: reviewers for passages and questions; reviewed creative questions; NCTB permission; Class 9–10 and
  English Version books.

## L. Recommended launch scope

A controlled launch (invited students and teachers), not a public one:
- Classes 6, 7 and 8, Bangla medium, the 27 supplied NCTB books.
- IntelliTutor across those books, with sources labelled "scanned text, not yet reviewed" and general explanations
  labelled as such.
- Practice/IntelliQuiz only where published questions exist (Class 7 Mathematics chapter 2, 22 questions).
- Offline outlines; photo reading only after a production check.
- Not available: Classes 9–10, English Version, model tests (no reviewed questions), semantic search (until indexed).
  Students in Classes 9–10 or English Version who sign up anyway get general-knowledge tutor answers, labelled "isn't
  from any textbook", and no textbook features.
- Operational controls: daily backup running, alert webhook confirmed, the Gemini order fixed, CSP enforced, Preview
  separated from production, daily review of `app_errors` and AI usage.

## M. Release and deployment

Release branch `release/2026-12-09`: 687f9bf (production) + bc1ec4c + one squashed learning-modules commit (71eb770
and 0076ab6 combined, so the removed MillionX code never enters published history) + the 18 commits since; its tree is
identical to local `main`; no file of the removed features exists in it. Backup ref: `backup/pre-release-squash`.

Migrations, in order: `20261208120000_learning_modules.sql`, `20261208140000_hardening_exams_curriculum.sql`.
Environment: nothing required. Optional: `ALERT_WEBHOOK_URL`, `CSP_STRICT=enforce` (after the nonce check),
`GEMINI_MODEL=gemini-3.5-flash-lite`. Repository secrets for backups: `BACKUP_DATABASE_URL`, `BACKUP_PASSPHRASE`.

Order (each step needs the owner's go-ahead):
1. Point Vercel Preview's `DATABASE_URL` away from production (or remove it from Preview).
2. Make the GitHub repository private if backups will be stored as workflow artifacts; create the `BYPASSRLS` read-only
   backup role; set the two secrets; run the Backup workflow; restore the artifact into a scratch database.
3. Apply the two migrations to production; re-run the Supabase advisors.
4. Push `release/2026-12-09` and open a pull request into `main`; CI runs; Vercel builds a preview (now on a separate
   database). Fix anything red.
5. Merge (Vercel deploys production). Run the production verification plan in `docs/operations.md` with one approved
   synthetic account.
6. Then: Gemini model order, nonce check and `CSP_STRICT=enforce`, alert webhook and one test alert.
Rollback: redeploy 687f9bf in Vercel; the schema can stay (both migrations are additive).

## N. Classification

**READY AFTER SPECIFIC APPROVALS** — for the controlled launch scope in section L only; **not** for a public launch
of Classes 6–10 and both mediums. Evidence: the code paths in scope pass locally (section J), but production has no
backup, the migrations aren't applied, the new code hasn't run against real providers, CI has never run, and the
content for practice and model tests is thin.
