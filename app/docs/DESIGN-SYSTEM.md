# IntelliHorizon app design system (Dec 2026)

This covers every signed-in and auth screen. The landing page (`/`: `src/routes/index.tsx`,
`src/components/home/*`) is locked. It keeps its own styles and has not changed in any way: see "Landing lock" below.

Source of truth: the "IntelliHorizon app design system (Dec 2026)" section at the end of `src/styles.css`. Every
token is scoped to `.ih-app`, the wrapper rendered by `AppShell` (`src/components/universe/Shell.tsx`),
`AuthLayout`, and the 404 and error pages.

## Colour: eight colours, nothing else

| Token role | Dark (default) | Light |
|---|---|---|
| Canvas | `#191D23` charcoal | `#FCE7F3` pale pink |
| Surface (`sheet`, `lilac`) | slate `#57707A` at 10% / 16% | pale pink, charcoal at 6% |
| Hairline (`line`) | `#7B919C` at 24% | `#57707A` at 24% |
| Text (`ink`, `ink-mid`, `ink-low`) | `#DEDCDC`, `#C5BAC4`, `#989DAA` | `#191D23`, `#57707A`, `#57707A` |
| Primary action, focus, selection | `#F9A8D4` with a charcoal label | `#191D23` with a pale-pink label |
| Progress, completion | `#7B919C` | `#57707A` |
| "Try again" | `#C5BAC4` plus a written label | same |
| Navigation (sidebar, top bar, tab bar) | `#191D23` | `#191D23` |

Rules:
- **No other colour.** No green, red, yellow or blue, no `#fff` or `#000`, and no default Tailwind shade.
  Tints are one of the eight colours at 6, 10, 16, 24, 40 or 60% opacity.
- **Gradients only between palette colours** (`.ih-app-hero`: charcoal → slate tint → rose tint).
- **Status is never colour alone.** Correct, wrong and completed always come with a word or a ✓.
- **Contrast decided the roles.** Measured contrast ratios:
  - on charcoal: mist 12.4:1, mauve 9.0:1, rose 9.3:1, grey 6.2:1, sage-slate 5.1:1
  - on pale pink: charcoal 14.4:1, slate 4.5:1

  Slate reaches 4.5:1 only on pale pink, so light mode uses pale-pink paper rather than mist.

How it is enforced:
- `tests/palette.unit.test.ts` scans every app source file and the app stylesheet for off-palette hex and rgb
  values, numbered Tailwind shades and black or white utilities. It also fails if a class defined by the app
  stylesheet collides with a landing-page class.
- A runtime audit (Playwright, `walk`-style) signed in as a Class 9 student and read the computed `color`,
  `background-color`, border colours, SVG `fill` and `stroke`, and gradient stops of every visible element on 38
  routes in both themes. The result was 0 off-palette colours.
- Subject colours: `src/lib/curriculum/registry.ts`. Chart series: `StudyAids.tsx`.

## Type

- Montserrat for headings and strong labels; Open Sans for interface and body text.
- Playfair Display italic for at most one editorial word on a screen (the tutor's "understand").
- Bangla always renders in **Hind Siliguri**: none of the six brand families has Bengali glyphs, and Bangla
  readability comes first.
- `.math` falls back to the device's maths font (STIX Two, Cambria Math) for symbols the brand fonts lack. It is
  not a loaded web font.
- Two families per screen, three when the editorial word appears. Lato, Raleway and Merriweather are not used.

## Shape, depth, motion

- Radius: 8 for small controls, 12 for inputs, buttons and list rows, 16 for panels.
- Buttons are 44px tall: `.ih-cta` for the one primary action, `.ih-btn-quiet` for the rest.
- Pills only for small filter chips (`.ih-app .ih-pick`).
- Depth is a hairline. There are no shadows on panels, no glow, no blur and no glass. Menus and dialogs are
  opaque (`--ih-raised`).
- Motion: 150 or 240ms, opacity plus a 4px rise (`ih-enter`) and a bar fill (`ih-grow`). With
  `prefers-reduced-motion` or the in-app "Reduce" setting, nothing moves.

## Layout patterns

- **One panel level.** A panel never contains another panel. Lists inside a panel are ruled rows.
- **Ruled rails instead of card grids.** The dashboard's syllabus, streak, results and focus live in one side
  rail, divided by rules. The chapter page has a side rail for progress, actions and textbook facts.
- **Lists for collections.** The library groups subjects (Languages, Mathematics, Science, Society and
  technology) as rows that show books, status, chapters and completion. A subject's chapters are one ruled list.
- **Empty states (`.ih-empty`)** are a dashed outline with a specific title and sentence, and an action only
  when one exists. There is no decorative icon tile and no generic motivational line.
- **Skeletons match the real content:** library rows, chapter rows.

## Landing lock

- None of these files changed: `src/components/home/*`, `src/routes/index.tsx`, the global `@theme` and
  base layers.
- Fonts used only by the app are loaded inside the app shell, so the landing page `<head>` is unchanged.
- Pixel check: the original build (commit `7895ab2`) and the new build both ran on the same local stack.
  Each was captured full-page at 1440×900, 768×1024 and 390×844, in dark and light, with reduced motion.
  All six pairs are identical.
- Note: one 768px dark capture of the *original* build once came out 8,215 pixels different from its own
  other runs. That is renderer noise, not a change.

## Intentionally not built

The brief listed KnowledgeSpy, Blind Spot Mirror, Knowledge Autopsy and Study Momentum Engine. The repository
README marks these as MillionX features that IntelliHorizon must not contain, and `tests/e2e.study.mjs`
asserts that they are absent. They were not added.
