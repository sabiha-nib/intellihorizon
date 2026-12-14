// The starting content of /docs. Admins edit every word of it in /docs/admin; this is only what a fresh install shows.
// Rule for this text: nothing here states a number. Every count on the page comes from a "::: live" block that reads
// the running system, so a reader can trust that figures are real. Claims that need outside evidence say so.
import type { DocsContent, DocsSection } from "./types";

const s = (id: string, part: DocsSection["part"], title: string, body: string): DocsSection => ({ id, part, title, body: body.trim(), hidden: false });

export const DEFAULT_SECTIONS: DocsSection[] = [
  s("problem", "pitch", "Problem", `
A Class 6–10 student in Bangladesh studies from NCTB textbooks, mostly in Bangla, often on a shared phone and a thin data plan. When they get stuck, the help on offer is either a private tutor they may not be able to pay for, or a general chatbot that answers confidently in English, ignores their textbook and gives the answer instead of the understanding.

- Answers that don't match the book the exam is set from.
- Weak Bangla, and no sense of Banglish (Bangla typed in Latin letters), which is how many students actually type.
- No memory of what the student already got wrong, so the same mistake comes back at exam time.
`),
  s("solution", "pitch", "Solution", `
IntelliHorizon is a study companion built on the student's own NCTB textbooks. It explains, quizzes, schedules revision and remembers mistakes, in Bangla first.

- **IntelliTutor** answers from the textbook passage and cites the page; when the book doesn't cover something it says so.
- **Practice and model tests** use the exercises printed in the book, with the book's answers.
- **Revision and mistakes** come back on a spaced schedule until the student gets them right.
- **A learning coach** turns activity into one next step, never a wall of widgets.
`),
  s("why-now", "pitch", "Why now", `
- Capable multilingual models with usable Bangla became affordable, with free tiers, in 2025–2026.
- NCTB publishes the textbooks the exams are set from, so answers can be checked against the book.
- Smartphones are now the default study device, even where laptops are rare.

> Claims about market adoption here need a cited source before external use. Add it in the editor.
`),
  s("demo", "pitch", "Product demo", `
The fastest way to judge the product is to use it.

1. Open [the judge demo](/judge) and sign in with the credential the team shared. A private Class 7 workspace opens.
2. Ask the tutor a question from a chapter in Bangla, English or Banglish, and check the page it cites.
3. Start a practice session from [Learn](/learn), answer a few questions, then open [Mistakes](/mistakes).
4. Open [Formulas](/formulas) to see the formula vault, with every formula tied to its chapter.
`),
  s("market", "pitch", "Market opportunity", `
**Who:** students in NCTB Classes 6–10, Bangla Medium, and the families who pay for their tutoring.

**Size:** the team should add enrolment figures from BANBEIS (Bangladesh Bureau of Educational Information and Statistics) with the year and a link. This page doesn't state figures without a source.

**Wedge:** the textbook every student already owns. No new syllabus to adopt.
`),
  s("business-model", "pitch", "Business model", `
These are hypotheses, not validated pricing.

| Tier | Who pays | What it covers |
|---|---|---|
| Free | Nobody | Textbook practice, revision, a daily tutor allowance |
| Student plan | Family | Higher tutor limits, model tests, offline packs |
| School licence | School | Class-wide access and teacher views (planned) |

Model costs are controlled per request: cached answers, free-tier providers first and per-user daily limits.
`),
  s("traction", "pitch", "Traction", `
These figures come from the production database when this page loads. They are not typed in.

::: live stats
`),
  s("competition", "pitch", "Competition", `
| | General chatbots | Coaching apps and video courses | IntelliHorizon |
|---|---|---|---|
| Answers from the NCTB book, with page | No | Partly, by hand | Yes |
| Bangla and Banglish input | Partly | Bangla only | Yes |
| Remembers each student's mistakes | No | Rarely | Yes |
| Works on a low-cost phone, offline pages | Partly | Video-heavy | Yes |
`),
  s("advantage", "pitch", "Unique advantage", `
- **Curriculum structure as data:** chapters, topics and page ranges for the NCTB books, cross-checked against public NCTB datasets.
- **Checked answers:** every tutor answer goes through grounding and arithmetic checks before the student sees it; disputed answers are withheld.
- **Provider-independent:** an orchestrator spreads work across several model providers and keeps working when one fails.
`),
  s("gtm", "pitch", "Go-to-market", `
1. **Judges and pilots:** a private demo workspace per judge, no sign-up needed.
2. **Student communities:** Class 9–10 exam season, starting with science and mathematics.
3. **Schools:** a free class pilot, then a school licence once teacher views exist.
`),
  s("team", "pitch", "Team", `
::: live team
`),
  s("vision", "pitch", "Vision", `
Every student in Bangladesh has a patient tutor that knows their book, speaks their language and remembers how they learn. Then the same curriculum layer is reused for other national curricula and languages.
`),

  s("overview", "tech", "Product overview", `
**What it does:** textbook-grounded tutoring, practice, model tests, spaced revision, a mistakes log, a formula vault, a knowledge map and a weekly plan for NCTB Classes 6–10, Bangla Medium.

**Target users:** students (primary), judges and pilot schools (demo access) and the content team (Content Studio).

**Core use cases:** ask about a chapter and get a cited answer; practise a chapter; prepare for an exam with a model test; fix repeated mistakes.
`),
  s("features", "tech", "Feature matrix", `
### Live now
Each row is checked against the running database when the page loads: a feature is *live* only if its route exists and its data store answers.

::: live features

### Upcoming and planned

| Feature | Stage | Status |
|---|---|---|
| Teacher and class views | Upcoming | Designed, not built |
| School licence and billing | Planned | Not started |
| Classes 6–8 full OCR text packs | Upcoming | In progress |
| English Version curriculum | Planned | Removed from scope on 10 Dec 2026 |
`),
  s("architecture", "tech", "Architecture", `
One TanStack Start application, served from Vercel. The browser calls typed server functions, and they call the services and Postgres. No separate backend service.

\`\`\`mermaid
flowchart LR
  ui([Browser: React 19 app]) -->|server functions| api[API layer: createServerFn]
  api --> auth[Auth and sessions]
  api --> learn[Learning engine]
  api --> tutor[IntelliTutor]
  tutor --> orch[AI orchestrator]
  orch -.->|HTTPS| llm[Model providers]
  auth --> db[(Postgres)]
  learn --> db
  tutor --> db
  api --> wf[Workflow engine]
  wf --> db
\`\`\`
`),
  s("dataflow", "tech", "Data flow", `
\`\`\`mermaid
flowchart LR
  input([Student question or answer]) --> proc[Normalise: Bangla, Banglish, maths]
  proc --> ret[Retrieve textbook passages]
  ret --> ai[Model answer through orchestrator]
  ai --> check{Grounding and arithmetic checks}
  check -->|passes| out([Answer with page citation])
  check -.->|fails| hold([Withheld, says why])
  out --> fb[Feedback, attempts, mistakes]
  fb --> proc
\`\`\`
`),
  s("stack", "tech", "Technology stack", `
| Layer | Technology |
|---|---|
| Frontend | React 19, TanStack Router, Tailwind CSS v4, a PWA service worker for offline pages |
| Backend | TanStack Start server functions on Node (Vercel), zod-validated inputs |
| Database | Postgres (Supabase), plain SQL migrations recorded in \`ih_migrations\` |
| AI | Anthropic, Gemini, OpenAI, Groq and OpenRouter through one orchestrator; Gemini embeddings for retrieval |
| Infrastructure | Vercel (hosting), Supabase (Postgres and storage), GitHub |

::: live providers
`),
  s("api", "tech", "API documentation", `
**Auth model:** a session cookie (httpOnly, Secure, SameSite=Lax) is issued at sign-in. Write calls also need a same-origin check. Admin functions need the admin role. Judge demo workspaces are students and can never become admins.

**APIs used:** model providers (HTTPS, server-side only, keys never reach the browser) and Postgres.

### Exposed server functions
This list is read from the deployed source code, so it can't go out of date.

::: live apis
`),
  s("mcp", "tech", "MCP servers", `
Five public, read-only [Model Context Protocol](https://modelcontextprotocol.io) servers let an AI assistant (Claude, an IDE agent or any MCP client) work with IntelliHorizon's curriculum directly. They speak Streamable HTTP (JSON-RPC over POST) and need no key.

::: live mcp

**What they never return:** textbook passage text (shown only to signed-in students in the app), account data or anyone's answers. Practice answers come back only after an attempt, through \`check_answer\`. The docs server follows the same visibility switch and schedule as this page.

**Connect:** add an endpoint as a remote MCP server in your client, for example \`claude mcp add --transport http intellihorizon-curriculum <site>/api/mcp/curriculum\`.
`),
  s("data", "tech", "Data layer", `
- **Sources:** NCTB textbooks (official PDFs, imported page by page and reviewed before students see them), and curriculum structure metadata compiled from public NCTB datasets (CC BY 4.0, attributed on each chapter page).
- **Parsing:** PDF text extraction, then OCR where needed, then Bangla normalisation, then passage chunking. Each step is recorded in \`import_jobs\`.
- **Storage:** Postgres for everything relational; uploaded files are stored privately with expiry.
- **Privacy:** no personal data is needed to learn; each student's answers, notes and tutor conversations are tied to their account and never shown to others; deleting an account removes them.
`),
  s("ai", "tech", "AI layer", `
- **Models:** several providers behind one orchestrator, with a fallback order and a time budget per request.
- **Retrieval:** hybrid search (keyword plus embeddings) over approved textbook passages, scoped to the student's class and subject. This is retrieval-augmented generation, not GraphRAG: the knowledge map links topics, but retrieval doesn't walk the graph yet.
- **Personalisation:** the reply's language, persona and study aid follow the student's settings; recent mistakes and the chapter in view shape the next step.
- **Explainability:** answers cite the textbook page; a check that fails is shown instead of a confident guess.
`),
  s("roadmap", "tech", "Product roadmap", `
| Horizon | Focus |
|---|---|
| Short term (0–3 months) | Apply pending database migrations, complete Class 6–8 text packs, pilot with judges |
| Mid term (3–9 months) | Teacher and class views, school pilot, offline packs per chapter |
| Long term (9+ months) | Other curricula and languages on the same curriculum layer |
`),
  s("performance", "tech", "Performance and scalability", `
- **Load expectation:** sized for a pilot (hundreds of concurrent students). Not yet load-tested beyond local runs.
- **Server rendering** with route-level code splitting; heavy pages are only downloaded when opened.
- **AI cost and latency:** answer cache, per-user and global daily limits, provider fallback with time budgets.
- **This page:** live figures are cached on the server for 60 seconds, and diagrams are plain SVG with no extra script.
`),
  s("security", "tech", "Security", `
- **Authentication:** PBKDF2 password hashes, rate-limited sign-in and sign-up, email verification, sessions stored by hash.
- **RBAC:** student, judge-demo (a student with limits) and admin. Admin is granted only by a one-time owner code or a server secret, never at sign-up, and every attempt is audited.
- **Data protection:** strict security headers and a nonce-based content security policy, no framing by other sites, same-origin checks on every write, and secrets only on the server.
`),
  s("analytics", "tech", "Analytics", `
KPIs the team tracks: weekly active learners, questions answered, tutor answers withheld by checks, revision completion and workflow failures.

::: live events
`),
  s("contributors", "tech", "Team and contributors", `
The people behind IntelliHorizon are listed in the [Team](#team) section of the pitch.
`),
  s("changelog", "tech", "Changelog", `
::: live deploy

| Date | Version | Change |
|---|---|---|
| 14 Dec 2026 | e183fba | NCTB datasets second pass; app redesign on the eight-colour system |
| 11 Dec 2026 | 2c80778 | Bangla Medium only, Classes 9–10, AI ecosystem (agents and workflows) |
| 7 Dec 2026 | 687f9bf | IntelliTutor understands Banglish; textbook as evidence |
| 5–6 Dec 2026 | 9e3d2f3 | Classes 6 and 8 books registered; OCR pack tooling |
| 4 Dec 2026 | 10f55c7 | Textbook intelligence for the full Class 7 dataset |
| 20 Nov 2026 | 8db3e5c | Vercel and Supabase hosting |
| 15–19 Nov 2026 | a95b4a7 | Grounded tutor, IntelliQuiz, TopicWise, Learning Twin |
`),
];

export function defaultContent(): DocsContent {
  return { teamName: "", team: [], sections: DEFAULT_SECTIONS.map((x) => ({ ...x })) };
}
