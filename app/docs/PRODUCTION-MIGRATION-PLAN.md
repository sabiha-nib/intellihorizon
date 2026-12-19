> **Update, 19 Dec 2026:** all five migrations below are now applied in production. A read-only check of `ih_migrations` shows 13 applied, and the latest is `20261210120000_bangla_medium_only.sql`. This plan is kept for the record.

# Production migration plan (preparation only)

**Status: NOT APPLIED. Nothing in this document has been run against production.** Each step needs the owner's
explicit go-ahead in chat. Checked read-only on 9 Dec 2026: production's latest applied migration is
`20261207120000_seed_grade6.sql`; GitHub `main` is at `687f9bf`.

Five migrations are pending, in this order. The first four were already awaiting approval. The fifth comes from the
13 Dec scope change (Bangla Medium only).

| # | File | What it changes | Kind | Depends on |
|---|---|---|---|---|
| 1 | `20261208120000_learning_modules.sql` | New tables `study_goals`, `leaderboard_members` (+ index, RLS) | additive | `users` |
| 2 | `20261208140000_hardening_exams_curriculum.sql` | Fixed `search_path` on functions; new `question_versions`, `cq_exams`, `cq_items`, `cq_parts`, `cq_responses`, `topic_prerequisites`, `app_errors`; publish-guard trigger; FK indexes | additive, re-runnable | baseline tables |
| 3 | `20261209120000_seed_grade9_10.sql` | 4 subjects (Higher Math, Physics, Chemistry, Biology), 12 Class 9-10 books stored at grade 9, 236 chapters, offerings for Classes 9 and 10 (includes 22 English Version placeholder rows that #5 removes) | seed, idempotent (`ON CONFLICT DO NOTHING`) | `subjects`, `textbooks`, `chapters`, `subject_offerings` |
| 4 | `20261209130000_ai_ecosystem.sql` | New `agent_runs`, `wf_events`, `wf_runs`, `wf_steps`, `wf_outputs` (+ indexes, `ih_app` grants, RLS, revoke from anon/authenticated); nullable `attempts.latency_ms`, `attempts.hint_used` | additive | `users`, `attempts` |
| 5 | `20261210120000_bangla_medium_only.sql` | `DELETE FROM subject_offerings WHERE medium = 'english'` (placeholders, no books); `UPDATE profiles SET curriculum = 'nctb-bangla' WHERE curriculum = 'nctb-english'` | **data change** | #3 |

The app code on `feature/final-release` needs all five. Deploying the code first would break the Learning Coach,
workflows, weekly plan and Class 9-10 pages, because their tables would not exist.

## Preconditions

1. Owner approval in chat, naming these five files.
2. A fresh backup: Supabase dashboard → Database → Backups (or `node app/scripts/db-export.mjs`), taken minutes
   before the run.
3. Confirm nothing newer has been applied (query A below returns `20261207120000_seed_grade6.sql` as the latest).
4. Record the English Version profile count first (query B). Migration #5 moves those students to Bangla Medium,
   and they keep their class. This is the one step that changes existing rows. Apply it together with the code:
   the new code has no English Version, so it must not meet `nctb-english` profiles. If you want to contact those
   students first, do it before the whole release.

## Verification queries (read-only)

```sql
-- A. Applied migrations
SELECT name FROM ih_migrations WHERE name >= '20261201' ORDER BY name;
-- B. Before #5: who is affected
SELECT COUNT(*) FROM profiles WHERE curriculum = 'nctb-english';
-- C. After #1, #2, #4: tables exist
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'
  AND table_name IN ('study_goals','leaderboard_members','question_versions','cq_exams','app_errors',
                     'agent_runs','wf_events','wf_runs','wf_steps','wf_outputs') ORDER BY 1;          -- expect 10 rows
-- D. After #4: RLS on the new tables
SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('agent_runs','wf_events','wf_runs','wf_steps','wf_outputs');
-- E. After #3 and #5: Class 9-10 seed and Bangla Medium only
SELECT (SELECT COUNT(*) FROM textbooks WHERE grade = 9) AS books9,                                  -- 12
       (SELECT COUNT(*) FROM chapters c JOIN textbooks t ON t.id = c.textbook_id WHERE t.grade = 9) AS chapters9, -- 236
       (SELECT COUNT(*) FROM subject_offerings WHERE grade IN (9, 10)) AS offerings910,             -- 22
       (SELECT COUNT(*) FROM subject_offerings WHERE medium <> 'bangla') AS non_bangla,             -- 0
       (SELECT COUNT(*) FROM profiles WHERE curriculum = 'nctb-english') AS english_profiles;       -- 0
```

## Safe execution sequence

1. Back up (precondition 2). Run queries A and B and record the results.
2. Apply with the repository's runner, which records each file in `ih_migrations` and skips files already applied:
   `DATABASE_URL=<owner connection string> node app/scripts/pg-migrate.mjs app/supabase/migrations`
3. Run queries C-E. Every expected value must match.
4. Only then deploy the code (see `RELEASE-CHECKLIST.md`).

All five were applied in order to a fresh local Postgres 17 database for every end-to-end suite in this session
(`pg-migrate.mjs --fresh`); the seed and scope counts in E are asserted by `tests/e2e.grade910.mjs`. Migration #5's
`UPDATE` is tested on real rows by `tests/scope-migration.pg.test.ts`. An English Version profile moves to Bangla
Medium, keeps its class and gets an ISO timestamp. Other profiles are untouched, and a re-run changes nothing.

## Rollback considerations

- #1, #2 and #4 are additive. If the code is rolled back, the old code ignores the new tables and columns, so they
  can stay. Dropping them is optional and loses any rows written since.
- #3 is a seed. Its rows are only read by the new code; old code shows Classes 9-10 as before.
- #5 cannot be undone automatically: the `nctb-english` profile ids are not kept. To make it reversible, save them
  first: `CREATE TABLE _pre_bangla_only AS SELECT user_id FROM profiles WHERE curriculum = 'nctb-english';`
  The deleted offerings are placeholders and can be re-created from `20261120070100_seed_curriculum.sql`.
- Full restore: the backup from precondition 2.

## Update, 11 Dec 2026 (product transformation)

- **No new migration.** The five above are still the complete list, still unapproved, still not applied.
- All 13 repository migrations were applied in order to a fresh local Postgres 16 database again on 11 Dec;
  `tests/*.pg.test.ts` pass (15/15).
- New code that depends on migration #4 (`wf_outputs`): dashboard syllabus completion, chapter "completed" marks in
  the library, subject and chapter pages, KnowledgeMap completion ring. Each catches the missing table and shows
  "Completion tracking isn't switched on here yet" (dashboard) or no completed marks (elsewhere) rather than failing
  or guessing. It is still not a supported state:
  deploy the code only after the migrations.
- Possible later cleanup migrations (not written, not needed for this release):
  1. delete the answer-key rows seeded as chapters (উত্তরমালা / অনুশীলনীর উত্তর / Answer key; 6 rows). The code
     already hides them (`src/lib/curriculum/answer-key.ts`), so this is cosmetic;
  2. drop the ConceptConnect `concept_links` data and admin tool if the owner no longer wants it.
