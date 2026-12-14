// Reads the API surface from source text (server functions and HTTP routes). Pure, so it is unit-tested; the
// deployed sources are handed in by live.server.ts at build time.
import type { LiveApi } from "./types";

/** Server functions exposed by the app, read from the source that was deployed. */
export function exposedApis(sources: Record<string, string>): LiveApi[] {
  const out: LiveApi[] = [];
  for (const [path, src] of Object.entries(sources)) {
    const module = path.split("/").pop()!.replace(/\.functions\.ts$/, "");
    // Local helpers that refuse non-admins (or signed-out users) make every function that calls them admin (or signed-in).
    const helpers = [...src.matchAll(/\nasync function (\w+)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g)];
    const adminHelpers = helpers.filter((h) => /requireAdmin\(/.test(h[2])).map((h) => h[1]);
    const userHelpers = helpers.filter((h) => !adminHelpers.includes(h[1]) && /currentUser\(|requireUser|requireLearner/.test(h[2])).map((h) => h[1]);
    const calls = (chunk: string, names: string[]) => names.some((n) => new RegExp(`\\b${n}\\(`).test(chunk));
    const chunks = src.split(/\n(?=export const )/);
    for (const raw of chunks) {
      // A chunk ends where the next top-level helper starts, so a helper defined below a function isn't counted as its guard.
      const chunk = raw.split(/\n(?=(?:async function|function|const|let|type|\/\*|\/\/))/)[0];
      const m = /^export const (\w+) = createServerFn\(\{\s*method:\s*"(GET|POST)"/.exec(chunk);
      if (!m) continue;
      const refusesNonAdmin = /if \([^\n]*!\s*\(?\s*await requireAdmin\(\)/.test(chunk) || /const (\w+) = await requireAdmin\(\);[\s\S]{0,120}?if \(!\1\)/.test(chunk);
      const auth = refusesNonAdmin || calls(chunk, adminHelpers)
        ? "admin"
        : calls(chunk, userHelpers) || /if \([^\n]*!\s*\(?\s*(me|user)\b/.test(chunk) ? "signed in" : "public";
      out.push({ name: m[1], method: m[2] as "GET" | "POST", module, auth });
    }
  }
  return out.sort((a, b) => a.module.localeCompare(b.module) || a.name.localeCompare(b.name));
}

export function httpRoutes(sources: Record<string, string>): { path: string; methods: string[] }[] {
  return Object.values(sources).flatMap((src) => {
    const p = /createFileRoute\("([^"]+)"\)/.exec(src)?.[1];
    if (!p) return [];
    const methods = [...new Set([...src.matchAll(/\b(GET|POST|PUT|DELETE|PATCH):\s*async/g)].map((m) => m[1]))];
    return [{ path: p, methods }];
  }).sort((a, b) => a.path.localeCompare(b.path));
}

