# Chorcha → IntelliHorizon feature mapping

*19 Dec 2026. Each Chorcha-style feature (from public claims; see `CHORCHA-COMPETITIVE-ANALYSIS.md`) is placed in one category:*

- **A. Already in IntelliHorizon:** keep it, no work needed.
- **B. Built now:** an improved version built inside existing modules.
- **C. Partly built:** what is done is said plainly.
- **D. Deferred:** feasible, not in this round.
- **E. Not built on purpose:** would break scope, honesty or a standing rule.

| Chorcha-style feature | Cat. | IntelliHorizon outcome | Where |
|---|---|---|---|
| Quick MCQ practice, one question at a time | A | IntelliQuiz quick practice (feedback after each answer) and DailyHorizon | `/quiz` |
| Chapter- and topic-wise exams | A | Chapter practice; topic practice inside IntelliQuiz (the TopicWise page stays removed, per 13 Dec) | `/quiz` |
| Question bank to browse | **B** | **Question Bank**: every published question for the student's class, filtered by chapter, type, difficulty, source and "your record"; text search; reveal answer on demand; select up to 30 and practise them | `/quiz/bank` |
| Custom mock exam | **B** | **Mock exam builder**: several chapters, 5–50 questions, standard or chosen time (1–180 min), type, difficulty; live count of what fits; exam size capped to what exists | `/quiz?mode=exam` |
| Exam timer, navigation, mark for review | A | Already in the player: question map, flags, server-measured time | `/quiz/:id` |
| Auto-submit on time-up | **B** | Submits once by itself at zero; the server still decides the time from its own start timestamp | `/quiz/:id` |
| Duplicate-submit prevention | A | `submitQuiz` is idempotent; XP is unique per attempt event | server |
| Results and detailed answer review | **B** | **Answer review** with views: to revisit, all, wrong, skipped, marked. Each shows your answer against the correct one, the explanation, the misconception, the source and the chapter | `/quiz/:id` |
| Retry wrong answers | **B** | "Retry the N I got wrong" builds a set from that exam only | `/quiz/:id` |
| Mistake book | **B** | **Mistake Book**: every question ever answered wrong, plus saved ones, with the full attempt history. Status: still wrong → right once → steady (two right in a row). One right retry is never counted as mastered | `/quiz/mistake-book` |
| Save a question | **B** | Save from the player, the review, the bank or the Mistake Book. Reuses the `saved_items` table, so saved questions also show on `/saved` | all of the above |
| AI doubt-solving | A + **B** | IntelliTutor already answered grounded in the textbook. New: an "Explain in IntelliTutor" link on every question sends the question, your answer and the correct answer | everywhere a question appears |
| Weak-topic tracking and suggestions | A | MasteryEngine, Weak Spots, Misconception Radar, SmartRevision; results recommend a next step | `/progress`, `/quiz` |
| Points, badges, streaks | A | IntelliXP, achievements, missions | `/achievements` |
| Leaderboard | A | Opt-in weekly board, alias and XP only; no public ranking of children by default | `/leaderboard` |
| Model tests (board-format) | A / C | Creative-question model tests exist; MCQ mock exams are now custom-built. Scheduled live model-test events with prizes: D | `/model-test`, `/quiz?mode=exam` |
| AI question generation | C | Kept as the admin pipeline: AI drafts → human review → publish. Published AI drafts are now labelled "AI-drafted, reviewed" (before this, they showed as IntelliHorizon questions). Unreviewed AI questions are not shown to students | admin, all question cards |
| Board questions (past 5–7 years) | E (for now) | Not added: there is no rights-cleared source. No question is labelled a board question without one | — |
| Battles / live duels | D | Not found in Chorcha's public material. Asynchronous challenges would need a new table and moderation; not built this round | — |
| Video lessons | E | IntelliHorizon has no licensed video content; nothing was fabricated | — |
| University / medical admission, HSC | E | Out of scope: Classes 6–10, Bangla Medium only | — |
| English Version content | E | Out of scope (owner decision) | — |
| Humanities / Business Studies, Classes 9–10 | E | Out of scope (owner decision) | — |
| User and question counts in marketing | E | IntelliHorizon shows only real counts from its own database | — |
