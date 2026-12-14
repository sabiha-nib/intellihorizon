// /docs: schedule, Markdown subset, diagrams, export, the live API inventory and the default content's honesty rule.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { cropSquare } from "../src/components/docs/photo";
import { DEFAULT_SECTIONS, defaultContent } from "../src/lib/docs/defaults";
import { layout, parseDiagram } from "../src/lib/docs/diagram";
import { liveMarkdown, toMarkdown } from "../src/lib/docs/export";
import { parseInline, parseMarkdown, plainText, safeHref } from "../src/lib/docs/markdown";
import { availability, checkConfig, defaultConfig, dhakaLabel, dhakaLocalToIso, isoToDhakaLocal, type DocsConfig } from "../src/lib/docs/schedule";
import type { LiveData } from "../src/lib/docs/types";

const cfg = (p: Partial<DocsConfig>): DocsConfig => ({ ...defaultConfig(new Date("2026-12-14T00:00:00Z")), ...p });

describe("schedule", () => {
  test("Dhaka local time converts both ways (UTC+6)", () => {
    expect(dhakaLocalToIso("2027-06-10T00:00")).toBe("2027-06-09T18:00:00.000Z");
    expect(isoToDhakaLocal("2027-06-14T17:59:59.000Z")).toBe("2027-06-14T23:59");
    expect(dhakaLocalToIso("2027-02-30T10:00")).toBeNull();
    expect(dhakaLocalToIso("nonsense")).toBeNull();
    expect(dhakaLabel("2027-06-09T18:00:00.000Z")).toBe("10 Jun 2027, 00:00 (Dhaka)");
  });

  test("default window is 10 June 00:00 to 14 June 23:59 Dhaka, of the next June that hasn't ended", () => {
    const d = defaultConfig(new Date("2026-12-14T00:00:00Z"));
    expect([d.enabled, d.mode, d.start, d.end]).toEqual([true, "window", "2027-06-09T18:00:00.000Z", "2027-06-14T17:59:59.000Z"]);
    expect(defaultConfig(new Date("2027-06-12T00:00:00Z")).start).toBe("2027-06-09T18:00:00.000Z");
    expect(defaultConfig(new Date("2027-06-15T00:00:00Z")).start).toBe("2028-06-09T18:00:00.000Z");
  });

  test("window: closed before, open inside (both ends inclusive), closed after", () => {
    const c = cfg({});
    expect(availability(c, new Date("2027-06-09T17:59:59Z"))).toMatchObject({ open: false, reason: "not_yet", opensAt: c.start });
    expect(availability(c, new Date("2027-06-09T18:00:00Z"))).toMatchObject({ open: true, closesAt: c.end });
    expect(availability(c, new Date("2027-06-14T17:59:59Z")).open).toBe(true);
    expect(availability(c, new Date("2027-06-14T18:00:00Z"))).toMatchObject({ open: false, reason: "ended" });
  });

  test("master switch off wins over any schedule; always-on ignores dates", () => {
    expect(availability(cfg({ enabled: false, mode: "always" }), new Date())).toMatchObject({ open: false, reason: "disabled" });
    expect(availability(cfg({ mode: "always", start: "x", end: "y" }), new Date())).toMatchObject({ open: true, reason: "always" });
  });

  test("duration mode ends start + hours later", () => {
    const c = cfg({ mode: "duration", start: "2027-01-01T00:00:00.000Z", durationHours: 24 });
    expect(availability(c, new Date("2027-01-01T23:59:00Z")).open).toBe(true);
    expect(availability(c, new Date("2027-01-02T00:00:01Z"))).toMatchObject({ open: false, reason: "ended", closedAt: "2027-01-02T00:00:00.000Z" });
  });

  test("validation", () => {
    expect(checkConfig(cfg({ end: "2027-06-01T00:00:00.000Z" }))).toBe("end_before_start");
    expect(checkConfig(cfg({ mode: "duration", durationHours: 0 }))).toBe("duration_invalid");
    expect(checkConfig(cfg({ start: "" }))).toBe("start_invalid");
    expect(checkConfig(cfg({}))).toBeNull();
    expect(availability(cfg({ end: "2027-06-01T00:00:00.000Z" }), new Date()).open).toBe(false);
  });
});

describe("markdown subset", () => {
  test("blocks", () => {
    const b = parseMarkdown("## Title\n\nOne\ntwo\n\n- a\n- b\n\n1. x\n2. y\n\n> note\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```mermaid\nflowchart LR\n a --> b\n```\n\n::: live stats\n\n```ts\ncode\n```");
    expect(b.map((x) => x.t)).toEqual(["h", "p", "ul", "ol", "note", "table", "diagram", "live", "code"]);
    expect(b[0]).toMatchObject({ level: 3, id: "title" });
    expect(b[1]).toMatchObject({ v: [{ t: "text", v: "One two" }] });
    expect(b[7]).toMatchObject({ name: "stats" });
  });

  test("inline formatting and safe links only", () => {
    expect(parseInline("**b** *i* `c` [x](/judge)")).toEqual([
      { t: "strong", v: [{ t: "text", v: "b" }] }, { t: "text", v: " " }, { t: "em", v: [{ t: "text", v: "i" }] }, { t: "text", v: " " },
      { t: "code", v: "c" }, { t: "text", v: " " }, { t: "link", href: "/judge", v: [{ t: "text", v: "x" }] },
    ]);
    expect(parseInline("[bad](javascript:alert(1))")[0]).toEqual({ t: "text", v: "bad" });
    for (const h of ["javascript:alert(1)", "//evil.example", "data:text/html,x", "vbscript:x"]) expect(safeHref(h)).toBeNull();
    for (const h of ["https://a.b/c", "/docs", "#team", "mailto:a@b.co"]) expect(safeHref(h)).toBe(h);
  });

  test("HTML in the editor stays text", () => {
    const b = parseMarkdown("<script>alert(1)</script>");
    expect(b).toEqual([{ t: "p", v: [{ t: "text", v: "<script>alert(1)</script>" }] }]);
  });

  test("plain text for search covers tables and lists", () => {
    expect(plainText("- Alpha\n\n| Beta | Gamma |\n|---|---|\n| d | e |")).toContain("Gamma");
  });
});

describe("diagrams", () => {
  test("parses shapes, labels, dotted edges and chains", () => {
    const d = parseDiagram("flowchart LR\n  ui([Browser]) -->|calls| api[API] --> db[(Postgres)]\n  api -.-> llm{Model?}");
    expect(d.errors).toEqual([]);
    expect(d.nodes.map((n) => [n.id, n.shape, n.label])).toEqual([["ui", "round", "Browser"], ["api", "box", "API"], ["db", "db", "Postgres"], ["llm", "decision", "Model?"]]);
    expect(d.edges).toEqual([
      { from: "ui", to: "api", label: "calls", dotted: false },
      { from: "api", to: "db", label: "", dotted: false },
      { from: "api", to: "llm", label: "", dotted: true },
    ]);
  });

  test("layout ranks by longest path and marks cycle-closing edges as returns", () => {
    const L = layout(parseDiagram("flowchart LR\n a --> b\n b --> c\n c --> a\n a --> c"));
    const rank = Object.fromEntries(L.nodes.map((n) => [n.id, n.rank]));
    expect(rank).toEqual({ a: 0, b: 1, c: 2 });
    expect(L.edges.filter((e) => e.back).map((e) => `${e.from}>${e.to}`)).toEqual(["c>a"]);
    for (const n of L.nodes) { expect(n.x + n.w).toBeLessThanOrEqual(L.width); expect(n.y + n.h).toBeLessThanOrEqual(L.height); }
  });

  test("every default diagram parses cleanly", () => {
    for (const s of DEFAULT_SECTIONS) for (const b of parseMarkdown(s.body)) if (b.t === "diagram") expect(parseDiagram(b.src).errors).toEqual([]);
  });

  test("unknown lines are reported, not dropped silently", () => {
    expect(parseDiagram("flowchart TD\n a --> \n ???").errors.length).toBe(2);
  });
});

const live: LiveData = {
  generatedAt: "2026-12-14T06:00:00.000Z", cachedForSeconds: 60,
  counts: [{ label: "Registered accounts", value: 12 }, { label: "Chapters", value: null }],
  features: [{ name: "IntelliTutor", route: "/tutor", status: "live", metric: "3 conversations" }],
  apis: [{ name: "getDocs", method: "GET", module: "docs", auth: "public" }], httpRoutes: [{ path: "/api/health", methods: ["GET"] }],
  events: [{ type: "audit: docs_published", n: 2 }], ai: [{ provider: "gemini", status: "configured" }], aiRequests7d: [],
  deploy: { commit: "abc1234", env: "production", migrations: 9 },
};

describe("export", () => {
  test("Markdown export keeps order, drops hidden sections and snapshots live blocks", () => {
    const c = defaultContent();
    c.sections[1].hidden = true;
    c.team = [{ id: "a", name: "Ada | L", role: "Lead", email: "ada@example.com", photo: null }];
    const md = toMarkdown(c, live, "https://x.test/docs");
    expect(md.indexOf("## Problem")).toBeLessThan(md.indexOf("## Why now"));
    expect(md).not.toContain("## Solution");
    expect(md).not.toMatch(/^::: live/m);
    expect(md).toContain("| Registered accounts | 12 |");
    expect(md).toContain("| Chapters | unavailable |");
    expect(md).toContain("Ada \\| L");
    expect(md).toContain("```mermaid");
  });

  test("empty team says so", () => {
    expect(liveMarkdown("team", live, defaultContent())).toBe("_Team not added yet._");
  });
});

describe("default content", () => {
  test("has every pitch and technical section the brief asks for", () => {
    const ids = DEFAULT_SECTIONS.map((s) => s.id);
    for (const id of ["problem", "solution", "why-now", "demo", "market", "business-model", "traction", "competition", "advantage", "gtm", "team", "vision",
      "overview", "features", "architecture", "dataflow", "stack", "api", "data", "ai", "roadmap", "performance", "security", "analytics", "contributors", "changelog"]) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("states no metric of its own: figures come from live blocks", () => {
    const prose = DEFAULT_SECTIONS.filter((s) => s.id !== "changelog").map((s) => plainText(s.body)).join(" ");
    // Allowed numbers are facts, not metrics: classes, years, React 19, CC BY 4.0, roadmap months, the 60-second cache.
    const nums = (prose.match(/\b\d[\d,.]*\b/g) ?? []).filter((n) => !/^(6|7|8|9|10|19|2025|2026|0|3|5|4\.0|60)$/.test(n));
    expect(nums).toEqual([]);
    expect(DEFAULT_SECTIONS.find((s) => s.id === "traction")!.body).toContain("::: live stats");
  });

  test("every live block used by default content exists", () => {
    const src = readFileSync(join(import.meta.dir, "../src/components/docs/LiveBlocks.tsx"), "utf8");
    for (const s of DEFAULT_SECTIONS) for (const b of parseMarkdown(s.body)) if (b.t === "live") expect(src).toContain(`  ${b.name}: {`);
  });
});

describe("live API inventory", async () => {
  const { exposedApis, httpRoutes } = await import("../src/lib/docs/api-inventory");
  const dir = join(import.meta.dir, "../src/lib/api");
  const sources = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".functions.ts")).map((f) => [`../api/${f}`, readFileSync(join(dir, f), "utf8")]));

  test("finds every createServerFn export with its method", () => {
    const apis = exposedApis(sources);
    const total = Object.values(sources).reduce((a, s) => a + (s.match(/^export const \w+ = createServerFn/gm) ?? []).length, 0);
    expect(apis.length).toBe(total);
    expect(apis.find((a) => a.name === "getDocs")).toMatchObject({ method: "GET", module: "docs", auth: "public" });
  });

  test("classifies access from the guard", () => {
    const apis = exposedApis(sources);
    expect(apis.find((a) => a.name === "listBooks")?.auth).toBe("admin");
    expect(apis.find((a) => a.name === "publishDocs")?.auth).toBe("admin");
    expect(apis.find((a) => a.name === "judgeSignIn")?.auth).toBe("public");
  });

  test("lists HTTP routes", () => {
    const rdir = join(import.meta.dir, "../src/routes/api");
    const r = httpRoutes(Object.fromEntries(readdirSync(rdir).map((f) => [f, readFileSync(join(rdir, f), "utf8")])));
    expect(r).toContainEqual({ path: "/api/docs.md", methods: ["GET"] });
    expect(r).toContainEqual({ path: "/api/health", methods: ["GET"] });
  });
});

describe("photos", () => {
  test("centre-crops to a square", () => {
    expect(cropSquare(400, 300)).toEqual({ sx: 50, sy: 0, side: 300 });
    expect(cropSquare(300, 500)).toEqual({ sx: 0, sy: 100, side: 300 });
  });
});
