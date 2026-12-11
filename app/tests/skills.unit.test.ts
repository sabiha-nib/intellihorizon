// Structure, trigger and reference checks for the project skills in /.claude/skills (Claude Code project skills).
// What this can't check: that a live Claude Code session discovers and follows them; see docs/AI-ECOSYSTEM.md.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const DIR = join(ROOT, ".claude", "skills");
const names = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const parse = (name: string) => {
  const raw = readFileSync(join(DIR, name, "SKILL.md"), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const front: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) { const k = line.match(/^([a-z_-]+):\s*(.*)$/); if (k) front[k[1]] = k[2]; }
  return { raw, front, body: m?.[2] ?? "" };
};
const REQUIRED = ["## Inputs", "## Procedure", "## Outputs", "## Quality checks", "## Safety", "**Scope:**"];
const STOP = new Set("the and for with when use a an to of or in on any is it its from into that this be are not before after by as at".split(" "));
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 -]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));

describe("project skills", () => {
  test("the fourteen AI-DLC skills exist", () => {
    expect(names).toEqual(["ih-ai-evaluation", "ih-ai-feature-implementation", "ih-automated-testing", "ih-codebase-intelligence", "ih-educational-quality", "ih-incident-reliability", "ih-local-llm-engineering", "ih-multi-agent-engineering", "ih-product-discovery", "ih-rag-curriculum", "ih-release-engineering", "ih-security-privacy", "ih-system-architecture", "ih-workflow-automation"]);
  });
  for (const n of names) {
    test(`${n}: frontmatter on line 1, name matches folder, description and trigger within limits, all sections`, () => {
      const { raw, front, body } = parse(n);
      expect(raw.startsWith("---\n")).toBe(true);
      expect(front.name).toBe(n);
      expect(n).toMatch(/^[a-z0-9-]+$/);
      expect(n.startsWith("anthropic-skills")).toBe(false);
      expect((front.description ?? "").length).toBeGreaterThan(60);
      expect(`${front.description} ${front.when_to_use ?? ""}`.length).toBeLessThanOrEqual(1536);
      expect(/[<>]/.test(front.description)).toBe(false);
      for (const s of REQUIRED) expect(body).toContain(s);
      expect(raw.split("\n").length).toBeLessThan(500);
    });
    test(`${n}: every repository path it names exists`, () => {
      const { body } = parse(n);
      const paths = [...body.matchAll(/`((?:app\/)[A-Za-z0-9_./*\-<>]+)`/g)].map((m) => m[1]).filter((p) => !/[*<>]/.test(p));
      for (const p of paths) expect({ p, exists: existsSync(join(ROOT, p)) }).toEqual({ p, exists: true });
    });
  }
  test("triggers don't overlap: no two skills share most of their description words", () => {
    const d = names.map((n) => ({ n, w: words(`${parse(n).front.description} ${parse(n).front.when_to_use}`) }));
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
      const inter = [...d[i].w].filter((x) => d[j].w.has(x)).length;
      const jac = inter / (d[i].w.size + d[j].w.size - inter);
      expect({ pair: `${d[i].n}/${d[j].n}`, ok: jac < 0.35 }).toEqual({ pair: `${d[i].n}/${d[j].n}`, ok: true });
    }
  });
  test("the release skill can only be started by a person (it has side effects)", () => {
    expect(parse("ih-release-engineering").front["disable-model-invocation"]).toBe("true");
  });
  test("every skill carries the non-negotiable safety rules", () => {
    for (const n of names) { const b = parse(n).body; for (const s of ["Home.tsx", "KnowledgeSpy", "email verification", "explicit approval"]) expect(b).toContain(s); }
  });
});
