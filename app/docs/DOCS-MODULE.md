# /docs: pitch deck, technical documentation and live system view

`/docs` is a public page that combines a YC-style pitch (12 sections), a technical write-up (14 sections) and live figures
read from the running system. Admins control who can see it and edit every word at `/docs/admin`.

## Access and schedule

| Setting | Effect |
|---|---|
| Master switch off | Closed whatever the schedule says |
| Between two dates | Open from start to end (inclusive), entered in Dhaka time (UTC+6) |
| For a duration | Open from start for N hours |
| Always | Open while the switch is on |

- **Default:** open 10 June 00:00 to 14 June 23:59, Dhaka time, of the next June that hasn't ended. Today (14 Dec 2026)
  that is **10–14 June 2027**, so the page is closed until then unless an admin opens it.
- **Quick actions:** *Open now for 24 hours*, *Close now* and *Use judging window*. Changes take effect on the next
  request.
- **When closed:** the public gets "Not available" with **HTTP 403** (`src/server.ts` maps the page's marker to the status),
  plus `noindex`. `/api/docs.md` returns 403 too.
- **Admins** always see the page, with an "Admin preview" banner while the public can't.
- **Roles:** the app has one admin role. "Admin / Super Admin" in the brief both map to it.

## Content, drafts and versions

- **Storage:** everything lives in the existing `app_settings` table (`docs:config`, `docs:draft`, `docs:published`,
  `docs:history`). **No migration is needed.**
- **Sections:** each is Markdown in a small, safe subset (`src/lib/docs/markdown.ts`): headings, lists, tables, notes,
  code and `mermaid` flowcharts. HTML is shown as text. Links must be http(s), mailto, site paths or anchors.
- **Editor:** a Markdown editor with a formatting toolbar and a side-by-side preview rendered by the same component as
  the public page. It is **not** a contentEditable WYSIWYG.
- **Editing:** sections can be reordered (drag and drop, or arrow buttons for keyboard users), hidden, retitled, moved
  between pitch and technical, added and deleted.
- **Draft and publish:** *Save draft* never changes the public page. *Publish* creates a new version. The last 15
  versions are kept, and any of them, or the original default, can be loaded back into the draft.
- **Audit:** publishing and every visibility change are written to the audit log.

## Team

- **Fields:** name, role, email and an optional photo for each member.
- **Photos:** the browser centre-crops each photo to a square and resizes it to 256 × 256 (WebP, or JPEG as a fallback).
  Every card then gets the same frame. Members without a photo get their initials.
- **Starts empty:** no names or emails were invented. Add the real team before the judging window.

## Live data (the plugin point)

A section embeds live data with a line such as `::: live features`. The blocks are registered in
`src/components/docs/LiveBlocks.tsx`. To add one, add an entry there; the editor's menu and the Markdown export pick it
up.

| Block | Source |
|---|---|
| `stats` | Aggregate counts from Postgres (accounts excluding judge demos, active learners over 7 days, answers, tutor conversations, AI requests, books, chapters, passages, published questions) |
| `features` | 14 features; *live* only if the feature's data store answers, with a real row count |
| `apis` | Every `createServerFn` export and HTTP route, read from the deployed source at build time; access is detected from each function's guard |
| `events` | Workflow events and audit actions over the last 30 days; AI requests by outcome over 7 days |
| `providers`, `deploy` | Configured AI providers; Vercel commit, environment and number of applied migrations |
| `team` | The team grid |

- **Caching:** figures are cached on the server for 60 seconds.
- **Failures:** a query that fails, for example because a table isn't migrated yet, shows "unavailable", never 0.
- **Privacy:** only aggregates are shown. No names, emails or answers of students.

## Export and sharing

| Option | What it does |
|---|---|
| *Download Markdown* | Live blocks become a dated snapshot table, and diagrams stay as `mermaid` blocks (GitHub renders them) |
| `/api/docs.md` | Shareable Markdown link; follows the same schedule |
| *Save as PDF* | The browser's print dialog, with a print stylesheet that hides navigation and switches to dark text. No server-side PDF |
| *Copy link*, `#anchors` | Copies the page link. Every section has an anchor, for example `/docs#architecture` |
| *Present the pitch* | Full-screen slides of the pitch sections; arrow keys, Esc to close |

## Tests

- `tests/docs.unit.test.ts` (23 tests) covers:
  - schedule boundaries and the Dhaka time conversion
  - the Markdown subset and link safety
  - diagram parsing and layout
  - export
  - the API inventory
  - photo cropping
  - a check that the default text states no metric of its own
- `tests/e2e.docs.mjs` (36 checks) runs against a local build with a throwaway database:
  - 403 while closed, then the admin preview
  - *Open now*, team photo resize, edit, drag reorder, *Save draft* vs *Publish*, version history
  - search, the presentation deck, both Markdown exports, print
  - the phone layout without overflow
  - *Close now*, then the audit entries

## Known limits

- **Market size:** no figure is given, because none had a source. Add BANBEIS figures with a citation in the editor.
- **Business model:** the tiers are labelled as hypotheses.
- **Diagrams:** a Mermaid flowchart subset (`flowchart LR/TD`, `[box]`, `([round])`, `[(db)]`, `{decision}`, `-->`,
  `-.->`, `|label|`), rendered as SVG without the Mermaid script. Lines it doesn't understand are listed under the
  diagram.
