# Chorcha-informed practice features: implementation report

*19 Dec 2026. Branch `claude/vigilant-volta-3mhrbb`, committed locally only. Not pushed, merged or deployed. No production data, migrations or settings were touched, and no paid API was called.*

## 1. What was built

Everything was built inside IntelliQuiz. There are no new services and no new tables.

| Feature | Route | Main code |
|---|---|---|
| Question Bank | `/quiz/bank` | `questionBank`, `revealAnswer`, `toggleBookmark` in `src/lib/api/quiz.functions.ts`; `src/routes/quiz.bank.tsx`; `src/components/app/QuestionCard.tsx` |
| Mock exam builder | `/quiz?mode=exam` | `startQuiz` (`chapterIds`, `types`, `difficulty`, `minutes`, `strict`); `MockBuilder` in `src/routes/quiz.index.tsx` |
| Auto-submit at time-up | `/quiz/:id` | effect guarded by the `autoSubmitted` ref in `src/routes/quiz.$setId.tsx` |
| Answer review | `/quiz/:id` | `Results` in `src/routes/quiz.$setId.tsx` |
| Retry this exam's wrong answers | `/quiz/:id` | `startQuiz({ fromSetId })` |
| Mistake Book | `/quiz/mistake-book` | `mistakeBook`; `src/routes/quiz.mistake-book.tsx` |
| Explain in IntelliTutor | every question card, the player, the review | `AskTutor` / `ExplainLink` link to `/tutor?q=…` (at most 300 characters) |
| Entry points | nav (Practice and Progress), More page, ExamArena, IntelliQuiz home | `nav.ts`, `ModuleExplorer.tsx`, `exam-arena.tsx` |

New pure functions in `src/lib/learning/quiz.ts`:
- `filterPool`: chapter, type and difficulty filters.
- `examSeconds`: 90 s a question, or the chosen minutes clamped to 1–180.
- `questionOrigin`: provenance decides first, so AI drafts are labelled as AI.
- `mistakeStatus`: open → fixed_once → steady.

## 2. Behaviour and rules

- **Scope.** The bank, the builder counts and the IntelliQuiz home use only published questions for the student's own class (`bookGrade(profile.grade)`).
- **No answers in lists.** The bank never sends answers. An answer is fetched only when the student presses *Show answer*. That request:
  - records no attempt and gives no XP;
  - is rate-limited (300 an hour);
  - is refused while the question is in one of the student's own unfinished, unexpired mock exams, so the bank can't be used to look up a live exam answer.
- **Mock exam.**
  - The builder shows how many questions fit the chosen filters and caps the exam to that number.
  - With `strict: true`, the server returns `not_enough` together with the available count, instead of quietly making a shorter exam.
  - Time is `examSeconds(count, minutes)`. The server still measures time from its own `started_at`, with a 30-second grace, and refuses later answers.
  - Auto-submit fires once. Submitting was already idempotent.
- **Mistake Book.**
  - Attempt history is kept in full; a retry never overwrites earlier attempts.
  - Status needs two right answers in a row after the last mistake to become *Steady*, so one right retry is *Right once*, not mastered.
  - History marks use ✓ and ✕ as well as colour, because the app's palette deliberately has no red.
- **Saving.**
  - Reuses `saved_items` (kind `question`), deduplicated and capped at 2000 per student.
  - Rate-limited, with a same-origin check.
  - Saved questions also appear on the existing `/saved` page.
- **Ownership.** Every new query on `attempts`, `saved_items` or `quiz_sets` is filtered by `user_id = ?`. Retry-from-set only works on the student's own set.
- **Labelling.**
  - Every question card states its origin.
  - Published AI drafts were previously labelled "IntelliHorizon question". They now say "AI-drafted, reviewed before publishing (not an official question)".
  - Nothing is labelled a board question.

## 3. Database

- **No schema change and no migration.** Existing tables are reused: `questions`, `chapters`, `textbooks`, `attempts`, `quiz_sets`, `quiz_responses`, `saved_items`, `review_state`, `profiles`.
- The four migrations named in the brief were **not applied by this work**. A read-only check earlier showed production already lists all 13 migrations as applied; that was reported then and has not changed.

## 4. Tests and results

| Check | Result |
|---|---|
| Typecheck (`tsc --noEmit`) | clean |
| Production build (`vite build`, node-server preset) | succeeds |
| Unit tests (`bun test ./tests/*.unit.test.ts`) | **449 pass, 0 fail** (420 before; 29 new in `tests/chorcha.unit.test.ts`) |
| New browser suite `tests/e2e.chorcha.mjs` (local Postgres + built app) | **49 / 49 pass** |
| Existing browser suite `tests/e2e.docs.mjs` (regression) | 36 / 36 pass |
| Lint (`eslint`) on changed files | no rule errors beyond Prettier formatting and fast-refresh warnings; the repo already fails Prettier in untouched files, so only the new files were formatted |

What the browser suite checks:
- **Question Bank:** counts, origin labels, reveal, no attempt recorded on reveal, saving, empty states, practising a selection.
- **Mock exam:** the builder caps to what fits, shows the chosen time and stores `exam|600|deferred`; reveal is refused during an unfinished exam.
- **Results:** two wrong answers, then submit; answer review lists all 5; the explain link carries the question; retry builds from that exam only; the timer reaching zero auto-submits once.
- **Mistake Book:** shows the mistakes with history and status; the Saved view works; practising from it starts a set.
- **Isolation:** a second student's Mistake Book is empty, and they cannot open the first student's exam.
- **Layout:** no horizontal overflow on the bank, builder, Mistake Book and results, at tablet (820 px) and mobile (390 px), in light and dark.
- **Errors:** no page errors.

Visual check: I reviewed the screenshots at desktop, tablet and mobile in light and dark. One problem was found and fixed: the right/wrong history marks were hard to tell apart, because the theme's "wrong" colour is ink. Local data matches production (22 published Class 7 Mathematics questions in one chapter), so multi-chapter builder screens were exercised with one chapter only.

## 5. Not built, and why

- **Battles.** Not seen in Chorcha's public material. An asynchronous version would need a new table, matching and moderation for children. Deferred.
- **Video.** There is no licensed video. Nothing was made up.
- **Board-question archive.** There is no rights-cleared source. Questions keep their real origin labels.
- **Student-facing AI question generation.** Unreviewed AI questions are not shown to students. AI generation stays the admin path: draft → human review → publish.
- **Live model-test events with prizes.** Deferred. Mock exams are self-serve; the opt-in leaderboard is unchanged.
- **Leaderboard, streaks, XP.** Already present; unchanged.
- **Reveal-answer and XP.** Revealing gives no XP. A student can still reveal an answer and then practise that question for XP; XP is awarded once per question per practice set, so this is not blocked. Possible follow-ups: reduced XP for a question revealed in the last day, or showing "studied with answer" in the analytics.

## 6. Content depth (honest note)

The features work for any class and subject, but students see only what has been published. Today that is 22 Class 7 Mathematics questions. Other classes see clear empty states that point to IntelliTutor. Adding reviewed questions is what will make the bank and mock exams useful across Classes 6–10.
