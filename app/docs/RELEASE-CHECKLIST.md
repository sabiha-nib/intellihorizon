# Release checklist (branch `claude/vigilant-volta-3mhrbb`, based on the feature/final-release work)

Nothing here has been done in production. Every step marked **owner** needs the owner's explicit approval in chat.
Variable values are never written in this repository.

## 1. Environment variables (Vercel → intellihorizon → Settings → Environment Variables, Production, Sensitive)

| Variable | Needed for | Status to check |
|---|---|---|
| `DATABASE_URL` | everything | already set (per DEPLOY.md) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | tutor (main provider) | already documented in DEPLOY.md; confirm present |
| `GROQ_API_KEY`, `GROQ_MODEL` | independent checker for maths/translation (optional) | optional |
| `EDU_ADMIN_TOKEN` | unlocking admin on an account | confirm present |
| `AI_DAILY_LIMIT`, `JUDGE_AI_TOTAL_DAILY`, provider `*_DAILY_LIMIT` | cost caps | keep the DEPLOY.md values |
| `CRON_SECRET` (≥ 16 chars, new) | `/api/cron/workflows`: advances delayed/retrying workflow runs **and runs retention** (agent traces 30 days, finished workflow steps 180 days) | **new, owner**. Without it the route returns 404, workflows still advance on students' own requests, and the trace and step tables grow without limit |
| `ALERT_WEBHOOK_URL` (optional, new) | alert when a workflow run is dead-lettered | optional |
| `LOCAL_LLM_*` | local model gateway | **leave unset in production**; loopback-only, for a self-hosted machine |
| `CSP_STRICT=enforce` (optional) | enforce the strict nonce CSP instead of Report-Only | only after Report-Only shows no violations |

## 2. Cron (owner)

Add to `app/vercel.json` (not committed, because it changes production behaviour):

```json
{ "crons": [{ "path": "/api/cron/workflows", "schedule": "0 3 * * *" }] }
```

Vercel Hobby allows a daily cron. Vercel sends `Authorization: Bearer $CRON_SECRET`. The route compares it in constant time.

## 3. Database prerequisites (owner)

Apply the five migrations in `docs/PRODUCTION-MIGRATION-PLAN.md`, back up first, and run verification queries A-E.
Code must not be deployed before this.

## 4. Provider configuration

- No provider or model is changed by this branch.
- Real Gemini/Groq calls were **not** made in this work (not approved). Every AI path is verified only against local
  mock providers. Before announcing the release, run the low-cost live check (§6, step 4) once, with approval.
- The local LLM gateway is off unless `LOCAL_LLM_BASE_URL` points at a loopback address; no model met the Bangla
  bar (see `LOCAL-LLM-BENCHMARK.md`).

## 5. Security checks before deploy

- [ ] `bun test tests/*.unit.test.ts` and `tests/run-pg-unit.sh` pass on the release commit.
- [ ] `e2e.security` and `e2e.csp` pass locally (needs the wrangler harness; not available in the 11 Dec workspace).
- [ ] Update `e2e.quiz`, `e2e.studio`, `e2e.gaps` for the removed `/topics` and `/concepts` pages before using them as a gate.
- [ ] No secrets in the diff (`git diff main...feature/final-release | grep -iE "api_key|secret|password"` shows only
      variable names and test placeholders).
- [ ] Repository visibility decided (it is public; no textbook pages are committed).

## 6. Deployment sequence (owner)

1. Back up the database; apply migrations (§3); verify.
2. Push `feature/final-release`, open a pull request into `main`, wait for the private preview and CI.
3. Smoke-test the preview (below). Merge to `main`; Vercel deploys production.
4. Live AI check (approval needed, ≈ 6 tutor requests on the free tier): one Bangla, one Banglish, one English
   question on Class 7 Science; one follow-up; one question with no textbook passage; one maths photo if a vision
   model is configured.
5. Set `CRON_SECRET` and the cron entry if wanted; call the route once with the header and expect `{"ok":true}`.

## 7. Smoke tests (preview, then production)

- [ ] Landing page loads unchanged.
- [ ] Sign up → class choice shows Classes 6-10, Bangla Medium only; no English Version anywhere.
- [ ] Class 9 student sees Physics, Chemistry, Biology, Higher Mathematics and the common subjects; no Humanities or
      Business Studies subjects.
- [ ] Tutor answers a Bangla, a Banglish and an English question; a question outside the books is answered and
      labelled as general knowledge, with no invented citation.
- [ ] Practice/quiz answer → Learning Coach shows next steps; "done with this chapter" responds.
- [ ] Admin → AI providers tab shows agent and workflow health.
- [ ] Dashboard: full name in the greeting; a new student sees "Ready for your next lesson?" (no random chapter);
      syllabus completion shows a number (not "Completion tracking isn't switched on", which would mean migration #4 is missing).
- [ ] Theme toggle switches light/dark across the signed-in app, survives a reload, and the landing page is unchanged.
- [ ] `/topics`, `/concepts`, `/sky`, `/tomorrow` return 404; no menu links to them.
- [ ] A Class 7 Mathematics answer-key chapter (উত্তরমালা) does not appear in the subject page.
- [ ] FormulaVault: class filter defaults to the student's class; cards say "page not yet verified" unless they are
      database formulas checked against the book.
- [ ] IntelliTutor: send, see the answer, force an error (e.g. offline) and use Retry.

## 8. Rollback

- Code: Vercel → Deployments → previous production deployment → Promote to Production (instant).
- Database: see "Rollback considerations" in `PRODUCTION-MIGRATION-PLAN.md`. The additive tables can stay under old
  code. Migration #5 (English Version profiles → Bangla Medium) is one-way unless the ids are saved first.
