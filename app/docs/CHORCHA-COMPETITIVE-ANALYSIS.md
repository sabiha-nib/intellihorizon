# Chorcha competitive analysis

*19 Dec 2026. Written for the IntelliHorizon team. Scope: what a Bangladeshi student can see of Chorcha from public pages, and what it means for IntelliHorizon (Bangla Medium, Classes 6–10).*

## 1. How this was researched, and its limits

- **Chorcha's own sites could not be read.** `chorcha.net`, `dev.chorcha.net` and the Google Play listing were not reachable from the research environment (blocked by its network policy). Nothing here comes from inside the Chorcha app, and no account was created.
- **Sources used** (public listings and press, read through web search):
  - App Store, "Chorcha" (seller Raihan Ul Islam): https://apps.apple.com/app/chorcha/id6450657679
  - App Store, "Chorcha: Practice & Learn" (seller CHORCHA TECH LTD): https://apps.apple.com/us/app/chorcha-practice-learn/id6757952628
  - The Business Standard feature: https://www.tbsnews.net/node/1199821
  - APKCombo listing: https://apkcombo.com/chorcha-practice-learn/com.chorcha.ai/
  - SourceForge mirror of the Android listing: https://sourceforge.net/app/chorcha-practice-learn/android/
- **What this means.** Feature descriptions below are Chorcha's own marketing claims, not verified behaviour. Usage numbers disagree between sources and are quoted only as claims. No Chorcha content (questions, explanations, images, text) was copied into IntelliHorizon.

## 2. What Chorcha says it offers

| Area | Claim (source) | Notes |
|---|---|---|
| Audience | SSC, HSC and university/medical admission students (App Store, TBS) | Mostly older students than IntelliHorizon's Classes 6–10 |
| Quick practice | One-question-at-a-time MCQ practice (App Store) | |
| Exams | Subject-, chapter- and topic-wise exams (App Store, APKCombo) | |
| Model tests | Free model tests before HSC and admission exams, with a leaderboard and prizes for the top three (TBS) | Live, scheduled events |
| Board questions | Board questions from the past five to seven years (listings) | IntelliHorizon has no licensed board-question set; see section 4 |
| AI | "Chorcha AI" for doubt-solving, said to follow NCTB books and cite the author's book; tracks weak topics and suggests practice (listings) | |
| Motivation | Points, badges, leaderboard (listings, TBS) | |
| Scale | 100k+ students and 3M+ exams; 2M+ students and 1M+ questions; 400k monthly active users and 1.5M attempts; 312k questions | The figures conflict between sources; none is verified |
| Team | Built by RUET students (TBS) | |
| Battles | Not found in any source read | Not assumed to exist |

## 3. Where IntelliHorizon already stands

IntelliHorizon already had several of these before this work:

- **AI doubt-solving grounded in the textbook.** IntelliTutor answers from NCTB Bangla Medium passages, with page citations.
- **Weak-topic tracking.** MasteryEngine, Weak Spots, Misconception Radar and SmartRevision (spaced revision).
- **Points and streaks.** IntelliXP, levels and achievements; an opt-in, alias-only weekly leaderboard.
- **Timed exams.** ExamArena exams with deferred feedback and a server-measured timer.
- **Creative-question (সৃজনশীল) model tests.** These are self-marked against reviewed marking schemes.
- **Honest labelling.** Every question carries its origin (textbook exercise, IntelliHorizon-authored, AI-drafted), so a question is never passed off as an official board question.

## 4. Gaps this review found

1. **No browsable question bank.** Students could practise but could not look through the questions by chapter, type or difficulty.
2. **No custom mock exam.** An exam covered one chapter at a fixed length; students could not combine chapters or choose the number of questions and the time.
3. **No auto-submit.** When an exam's time ran out, the server refused late answers, but the student still had to press Submit.
4. **Thin answer review.** Results listed only the questions to revisit, not every answer against the correct one.
5. **No Mistake Book.** Mistake Replay retried the latest wrong answers, but there was no lasting record with history, and one right retry made a question disappear.
6. **No way from a question to the tutor.** IntelliTutor existed, but a question could not be sent to it in one step.
7. **Board questions.** IntelliHorizon has no rights-cleared board-question set. It will not label any question as a board question without a source that shows it is one.

## 5. Positioning

Chorcha is wide: many exams, admission tests and live events. IntelliHorizon is deep: one curriculum (Bangla Medium, Classes 6–10), and everything ties back to the student's own textbook and evidence of learning. The aim is not to copy Chorcha's catalogue. It is to make the practice loop complete inside IntelliHorizon:

**find a question → practise or sit an exam → review every answer → keep mistakes → ask the tutor → retry until steady.**

What was built is in `CHORCHA-FEATURE-MAPPING.md` and `CHORCHA-IMPLEMENTATION-REPORT.md`.
