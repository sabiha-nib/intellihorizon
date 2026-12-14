// Markdown export of /docs. Live blocks become a dated snapshot table, so the file stays truthful after it leaves the app.
import { dhakaLabel } from "./schedule";
import { MCP_SERVERS, mcpEndpoint } from "../mcp/catalog";
import type { DocsContent, DocsSection, LiveData } from "./types";

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map((c) => esc(String(c))).join(" | ")} |`)].join("\n");

export function liveMarkdown(name: string, live: LiveData, content: DocsContent, origin = ""): string {
  const at = `*Snapshot from the running system, ${dhakaLabel(live.generatedAt)}.*`;
  switch (name) {
    case "stats": return `${at}\n\n${table(["Measure", "Value"], live.counts.map((c) => [c.label, c.value ?? "unavailable"]))}`;
    case "features": return `${at}\n\n${table(["Feature", "Route", "Status", "Data"], live.features.map((f) => [f.name, f.route, f.status, f.metric ?? ""]))}`;
    case "apis": return `${at}\n\n${table(["Function", "Method", "Module", "Access"], live.apis.map((a) => [a.name, a.method, a.module, a.auth]))}\n\n${table(["HTTP route", "Methods"], live.httpRoutes.map((r) => [r.path, r.methods.join(", ")]))}`;
    case "events": return `${at}\n\n${table(["Event (last 30 days)", "Count"], live.events.map((e) => [e.type, e.n]))}`;
    case "providers": return table(["Provider", "Status"], live.ai.map((p) => [p.provider, p.status.replace("_", " ")]));
    case "deploy": return `Deployed commit: ${live.deploy.commit ?? "unknown"} · environment: ${live.deploy.env ?? "unknown"} · migrations applied: ${live.deploy.migrations ?? "unknown"}`;
    case "team": return content.team.length
      ? `${content.teamName ? `**${content.teamName}**\n\n` : ""}${table(["Name", "Role", "Email"], content.team.map((m) => [m.name, m.role, m.email]))}`
      : "_Team not added yet._";
    case "mcp": return table(["MCP server", "Endpoint", "Tools"], MCP_SERVERS.map((m) => [m.title, mcpEndpoint(origin, m.name), m.tools.map((t) => t.name).join(", ")]));
    default: return "";
  }
}

const fillLive = (body: string, live: LiveData, content: DocsContent, origin: string) =>
  body.replace(/^:::\s*live\s+([a-z][\w-]*).*$/gm, (_m, n: string) => liveMarkdown(n, live, content, origin));

/** One section as Markdown, live blocks filled in (used by the docs MCP server). */
export function sectionMarkdown(section: DocsSection, live: LiveData, content: DocsContent, origin: string): string {
  return `## ${section.title}\n\n${fillLive(section.body, live, content, origin)}\n`;
}

export function toMarkdown(content: DocsContent, live: LiveData, url: string): string {
  const origin = (() => { try { return new URL(url).origin; } catch { return ""; } })();
  const visible = content.sections.filter((x) => !x.hidden);
  const part = (p: "pitch" | "tech", title: string) => {
    const list = visible.filter((x) => x.part === p);
    if (!list.length) return "";
    return `\n# ${title}\n\n` + list.map((x) => `## ${x.title}\n\n${fillLive(x.body, live, content, origin)}\n`).join("\n");
  };
  return `# IntelliHorizon: pitch and technical documentation\n\nSource: ${url}\nExported: ${dhakaLabel(new Date().toISOString())}\n` + part("pitch", "Pitch") + part("tech", "Technical documentation");
}
