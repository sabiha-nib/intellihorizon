// The app's colour rule: only IntelliHorizon colours (or one of them at a tint step) anywhere outside the landing page,
// which is frozen and keeps its own styles (src/components/home, src/routes/index.tsx). The eight core colours carry
// text and surfaces; the Horizon accents (sun, coral, sky, violet, mint and their deep tones) add colour to tiles,
// feedback, charts and badges.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const CORE = ["191d23", "57707a", "7b919c", "989daa", "c5bac4", "dedcdc", "fce7f3", "f9a8d4"];
export const ACCENTS = ["ffc94d", "ff8b6b", "6cb4ff", "a693f6", "52c79b", "8a5a00", "b23a1a", "1d5f9e", "5b3fc4", "17694a"];
// Skin tones and hair colours for built avatars (src/lib/auth/avatar-builder.ts) and nowhere else.
export const AVATAR = ["f6d3b5", "e9b48e", "c98c62", "9c6644", "6e4630", "3b2a20", "6b4226"];
// Premium calm (Dec 2026): white paper, neutral greys for lines and secondary text, the horizon raspberry primary and the
// pale feedback tints.
export const CALM = ["ffffff", "f6f7f9", "eef0f3", "e6e8ec", "d5d9df", "5b6472", "b0306f", "8f2459", "fbe9f2", "f3f0fe", "e2dcfb", "e8f5ee", "cfe9dc", "fdeceb", "f6d4d0"];
// Bloom (Dec 2026): a brighter pink for picture fills and the sage accent (deep sage for text, fill, soft tint, line).
export const BLOOM = ["f472b6", "fbcfe8", "9cb8a0", "5f7f66", "3f5e47", "e8f0e9", "cddfd0", "b9d3bd"];
export const PALETTE = [...CORE, ...ACCENTS, ...AVATAR, ...CALM, ...BLOOM];
// Built-avatar art (Dec 2026): soft pastels for the character's backgrounds, clothes, hair and fun extras, plus a soft
// plum line colour. Allowed ONLY in the two avatar files below; avatar-builder.unit.test.ts checks they stay light.
export const AVATAR_ART = ["3a3340", "3f4a5a", "4a5568", "5a6678", "7d4f35", "7fbf8e", "a78bdb", "a8744f", "a8d8a8", "a8d8c8", "a9cdee", "b07a55", "b9e4e6",
  "bcd9f2", "bfe3cf", "c9b8f0", "d4ecdf", "d6e8f7", "d7c9f3", "d8e2ff", "d9a07a", "d9d9de", "dff4f2", "e07aa8", "e3e6ea", "e4dbf7", "e6f2c9", "e8b84a", "e8c07a",
  "e8c9a8", "f08db6", "f0e6ff", "f2a7a0", "f48fb8", "f4d9c6", "f5e1c8", "f6a6c8", "f6e3a1", "f6efe6", "f7b9b0", "f9b8d4", "f9c6dc", "f9dcd7", "fbd5e6", "fbe0a6",
  "fde2f3", "fde4cf", "ffbfa3", "ffd166", "ffd3b8", "ffe08a", "ffe0cc", "ffe9b3", "fff4d6"];
const AVATAR_ART_FILES = ["src/lib/auth/avatar-builder.ts", "src/components/auth/BuiltAvatar.tsx"];
const root = join(import.meta.dir, "..");
const LANDING = ["src/components/home/", "src/routes/index.tsx", "src/routeTree.gen.ts"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(f) ? [p] : [];
  });
}
const appFiles = files(join(root, "src")).filter((p) => !LANDING.some((l) => relative(root, p).startsWith(l)) && !p.endsWith("styles.css"));
const css = readFileSync(join(root, "src/styles.css"), "utf8");
const appCss = css.slice(css.indexOf("IntelliHorizon app design system"));

export function offPalette(text: string, isCss = false, extra: string[] = []): string[] {
  const allowed = [...PALETTE, ...extra];
  const allowedRgb = allowed.map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(","));
  const bad: string[] = [];
  // CSS: ignore comments and selectors (".text-white" in a selector is how legacy classes are remapped).
  if (isCss) text = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/[^{}]*\{/g, "{");
  else text = text.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
    if (!allowed.includes(h.toLowerCase())) bad.push(m[0]);
  }
  for (const m of text.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) if (!allowedRgb.includes(`${m[1]},${m[2]},${m[3]}`)) bad.push(m[0]);
  for (const m of text.matchAll(/\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide|accent|caret|shadow)-(?:black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|divide)-(?:black|white)\b/g)) if (!isCss) bad.push(m[0]);
  return bad;
}

describe("IntelliHorizon palette outside the landing page", () => {
  test("the app stylesheet section uses only palette colours", () => {
    expect(offPalette(appCss, true)).toEqual([]);
  });
  test("app source files use only palette colours", () => {
    const found = appFiles.map((p) => [relative(root, p), offPalette(readFileSync(p, "utf8"), false, AVATAR_ART_FILES.includes(relative(root, p)) ? AVATAR_ART : [])] as const).filter(([, b]) => b.length);
    expect(Object.fromEntries(found)).toEqual({});
  });
});

describe("the landing page is isolated from the app design system", () => {
  test("no class the app stylesheet defines is also a landing-page class", () => {
    const appSel = new Set([...appCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.(ih-[a-z0-9-]+)/g)].map((m) => m[1]));
    const landing = ["src/components/home/Home.tsx", "src/components/home/home.css", "src/routes/index.tsx"].map((p) => readFileSync(join(root, p), "utf8")).join("\n");
    const landingCls = new Set([...landing.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\b(ih-[a-z0-9-]+)/g)].map((m) => m[1]));
    expect([...appSel].filter((c) => landingCls.has(c) && c !== "ih-home")).toEqual([]);
  });
});
