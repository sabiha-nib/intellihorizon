---
name: ih-security-privacy
description: Review IntelliHorizon for security and privacy: authentication, authorisation, student data isolation, secrets, logging, file handling and data sent to AI providers.
when_to_use: Use before a release, when adding an endpoint or table, or when handling uploads or student text.
---

# Security Privacy

**Scope:** Review and fixes in code; no production credential changes.

## Inputs
- The change set (`git diff`) or the area.

## Procedure
1. Every server function: origin check, signed-in user, ownership filter (`user_id = ?`) on every query, rate limit where abuse is possible.
2. New tables: `ih_app` grants, RLS enabled, `REVOKE ALL ... FROM anon, authenticated`.
3. Secrets: only from `bindings()`; never in code, logs, traces or client bundles. Vercel secrets are never decrypted.
4. Logs and traces hold ids and timings, not student text or prompts.
5. Uploads: size limit, magic-byte sniffing, retention. AI providers receive only what the task needs.
6. Run `node tests/e2e.security.mjs` and `tests/e2e.csp.mjs` against a local server.

## Outputs
Findings ranked by severity with file:line, and fixes with tests.

## Quality checks
- Report a suspected exposure to the owner immediately; don't test against production.

## Safety
Never push, deploy, apply production migrations, change production configuration, delete production records or incur API charges without the owner's explicit approval in chat. Never touch `app/src/components/home/Home.tsx` (the landing page). Never reintroduce KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy or Study Momentum Engine. Never add email verification. Never invent NCTB text, questions, answers or page numbers.
