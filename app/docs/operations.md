# Operations: CI, staging, backups, release and production verification

Written 8 Dec 2026 for gaps G04, G05, G12 and G13. Nothing here has been run against production. Every step that
changes production needs the owner's explicit approval first.

## CI (G13)

`.github/workflows/ci.yml` has two jobs:

| Job | What it checks |
| --- | --- |
| `verify` | `bun install --frozen-lockfile`, lint (reported, not blocking), `tsc --noEmit`, unit tests, production build, and a scan that no secret-like string reaches the browser bundle |
| `migrations` | every file in `supabase/migrations` applies to an empty Postgres 17, the 8 Dec migrations re-run cleanly, every table has row-level security and the `anon`/`authenticated` roles have no grants |

What this changes: the workflow file that was in the repository since commit 8db3e5c was **not valid YAML** (an unquoted
colon in a step name, line 28), so GitHub could not run it. That is why "no CI runs on push" was true. It's fixed, and
the file now parses.

Limits, stated plainly:
- **This workflow has never run on GitHub.** It was validated locally (YAML parses; the RLS/grant query returns 0/0 on
  the local test database). The first push will be its first run.
- The browser end-to-end suites (`tests/e2e.*.mjs`) are **not** in CI. They hard-code paths in the build sandbox
  (Playwright location, a wrangler-compatible SQL helper, `/tmp/wr`). Making them portable is the next CI step.
- To make CI a gate, protect `main` in GitHub settings and require both jobs (owner action).

## Staging (G13)

There is no staging environment. Recommended, using what already exists and adds no cost:
1. A second Supabase project on the Free plan (`intellihorizon-staging`), migrated with `node scripts/pg-migrate.mjs`.
2. Vercel Preview deployments (already produced for pull requests) pointed at it through Preview-scoped environment
   variables: `DATABASE_URL` (staging), and no AI keys, or the free-tier keys only.
3. Seed staging with synthetic accounts only.
Creating the project and the Vercel variables is an owner action; it was not done.

## Backups and recovery (G12)

What was verified (read-only, 8 Dec 2026):
- The project `euqgaomlegamcawafkuq` (ap-south-1, Postgres 17) belongs to an organisation on the **Free plan**
  (`get_organization` → plan `free`).
- Supabase's backup documentation says: "We automatically back up all Pro, Team, and Enterprise Plan projects on a daily
  basis", recommends that free-tier projects "regularly export their data", and offers point-in-time recovery only as a
  paid add-on. **So production currently has no backup we can rely on.** Whether Supabase keeps any internal snapshot
  for Free projects is unverified.

| Item | Current state |
| --- | --- |
| Backup frequency | None automatic (Free plan). Only manual exports with `db-export.mjs`, none taken yet |
| Retention | None until exports are stored somewhere |
| Recovery-point objective | Unbounded today. With a daily scheduled export: up to 24 hours of data loss |
| Recovery-time objective | Not measured on production-sized data. Estimated a few hours (new project, migrations, restore, switch `DATABASE_URL`) |
| Point-in-time recovery | Not available on Free (paid add-on) |
| Storage (files) | Avatars and uploaded books live in Supabase Storage when `SUPABASE_URL`/service key are set, otherwise in Postgres. Files in Postgres are in the export; files in Supabase Storage are **not** and need their own copy. Which one production uses was not checked |
| Recovery verification | Drill passes locally; never run against a production copy |

What was built and tested locally:
- `scripts/db-export.mjs`: read-only logical export (one NDJSON file per table, a manifest with row counts, SHA-256s and
  the applied migrations), in a single REPEATABLE READ READ ONLY transaction.
- `scripts/db-restore.mjs`: restores an export into a **disposable** database built from the same migrations. It refuses
  any Supabase host, checks every file's checksum before writing, restores in one transaction, resets identity sequences
  and compares row counts.
- `tests/backup-drill.mjs`: export → fresh database → restore → re-export → every table's checksum identical. Passed
  locally: 63 tables, 576 rows, plus the refusal check.

Not done (needs approval or a credential): running the export against production, scheduling it, choosing off-site
encrypted storage, and a restore drill into a staging project. Exports contain personal data: store them encrypted
and delete them on a schedule. Upgrading to Pro (daily backups, 7-day retention) is a purchase and is the owner's call.

Recovery runbook (when needed): create a new project, run migrations, run `db-restore.mjs` against it, point a Vercel
Preview at it, verify, then switch production's `DATABASE_URL`. Never restore over the live database.

## Release package (G04)

Local commits not yet on GitHub (production runs 687f9bf):
- bc1ec4c IntelliTutor fixes (disputed answers, English concept routing).
- 71eb770 + 0076ab6 learning modules, then the MillionX removal. 71eb770 contains the removed features in its history;
  the release branch `release/2026-12-08` squashes these two so that code is never published (see below).
- The 8 Dec gap-closure commits.

Database migrations to apply, in order (additive; tested on fresh local Postgres 17 twice and re-run):
1. `20261208120000_learning_modules.sql` (study_goals, leaderboard_members)
2. `20261208140000_hardening_exams_curriculum.sql` (advisor fixes, question versions, topic links, creative questions,
   app_errors)

Classes 9–10 (branch `feature/class-9-10`, after the 9 Dec release unless the owner decides otherwise):
3. `20261209120000_seed_grade9_10.sql` (4 subjects, 44 offerings for Classes 9 and 10, 12 books, 236 chapters;
   additive and idempotent). Order: this migration, then deploy the branch, then import one small book from the text
   pack (Admin → Books) and check it, then the rest. The deployed admin importer checks packs against the deployed
   registry, so the pack can't be imported before the code is live.

Environment changes: none required. Optional: `ALERT_WEBHOOK_URL` (https; error alerts). Owner decision, not done:
the Gemini model order (`GEMINI_MODEL`, fallbacks).

Order of release (each step needs the owner's go-ahead). Vercel deploys production automatically when `main` is
pushed, so **the database goes first** and `main` is pushed last:
0. **Before pushing any branch:** Vercel's Preview environment currently uses the production `DATABASE_URL`, so a
   preview deployment would read and write production. Point Preview at a staging database (or remove `DATABASE_URL`
   from Preview) first.
1. Push the release branch and open a pull request into `main` (CI runs on pull requests, not on branch pushes); Vercel
   builds a private preview. Fix anything red.
2. Take an export of production (`backup.yml` run, or `db-export.mjs`) and restore it into a scratch database to prove it.
3. Apply migration 1, then 2, then re-run the database advisors. The code now in production (687f9bf) keeps working:
   both migrations only add tables, columns, indexes and policies.
4. Fast-forward `main` to the release branch and push it; Vercel deploys. Run the production verification below.
   Then, before setting `CSP_STRICT=enforce`: on the deployed site, check that the `Content-Security-Policy-Report-Only`
   header has a nonce and that every `<script>` in the page source carries the same nonce (if the nonce doesn't reach
   the page on Vercel, enforcing would block every script). Then set it, redeploy, and check the console on a few pages.
5. Rollback: redeploy 687f9bf from Vercel; the schema can stay.

## Production verification plan (G05)

Run after the release, with the owner, using one synthetic account created for the purpose (approval needed to create
it) and deleted afterwards. The 18 earlier synthetic accounts are left alone; they need a separate approval.

| Area | Check | Pass when |
| --- | --- | --- |
| Headers | `curl -I` the home page | enforced CSP unchanged; `Content-Security-Policy-Report-Only` present with a nonce; `X-Request-Id` present |
| CSP | open home, sign-in, a chapter, the tutor in Chrome with DevTools | no "[Report Only]" violations |
| Sign-up | create the synthetic account | no email-confirmation step or prompt anywhere |
| Tutor | ask one question in Bangla, one in English | answer cites sources; unreviewed sources say so |
| Offline | save a chapter, turn on airplane mode, open /offline | the chapter opens; text is included only if the book's licence is recorded as permitted |
| Model test | admin publishes one reviewed creative question; student sits and self-marks it | result shows, labelled self-marked and not a board mark |
| Monitoring | Admin → AI providers | provider health table and the recent-errors list load |
| Photo reading | send one homework photo | either the transcription with […] for unsure parts, or the "not switched on" message |
| IntelliQuiz | start a quiz on the one published chapter, answer, finish | score saved; attempts row for the test account only |
| Practice and Spaced Revision | finish a Learning Session; open Revision | due items appear for the test account |
| XP and achievements | after the above | XP ledger entries once each; first achievement granted |
| Timed exam | start and submit a short timed exam | timer enforced on the server; result stored |
| Learning Plan | set study goals; open the weekly plan | plan renders from the goals |
| Offline answer queue | go offline mid-quiz, answer, reconnect | answers sent once, counted once |
| Real student records | before/after counts | unchanged for every account except the test account |
| Database | advisors | the 9 search_path warnings, 15 unindexed foreign keys and the rate_events primary-key warning are gone |
