// The plugin point of /docs: a section body embeds a live block with a line like "::: live features".
// To add a block, add an entry here; the editor's block menu and the Markdown export read the same names.
import type { ReactNode } from "react";

import { dhakaLabel } from "../../lib/docs/schedule";
import { MCP_BASE_PATH, MCP_SERVERS } from "../../lib/mcp/catalog";
import type { DocsContent, LiveData } from "../../lib/docs/types";
import { TeamGrid } from "./Team";

type Ctx = { live: LiveData; content: DocsContent; arg: string };
const fmt = (v: number | null) => (v === null ? "unavailable" : v.toLocaleString("en-US"));

function Stamp({ live }: { live: LiveData }) {
  return <p className="ih-meta mt-3">Read from the running system at {dhakaLabel(live.generatedAt)}; refreshed at most every {live.cachedForSeconds} seconds.</p>;
}

function Table({ head, rows, testid }: { head: string[]; rows: ReactNode[][]; testid?: string }) {
  return (
    <div className="my-4 overflow-x-auto" data-testid={testid}>
      <table className="w-full min-w-[32rem] border-collapse text-left text-[14.5px]">
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line-strong py-2 pr-4 font-semibold text-ink-low">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line">{r.map((c, j) => <td key={j} className="py-2 pr-4 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export const LIVE_BLOCKS: Record<string, { label: string; render: (c: Ctx) => ReactNode }> = {
  stats: {
    label: "Key numbers",
    render: ({ live }) => (
      <div data-testid="docs-live-stats">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3">
          {live.counts.map((c) => (
            <div key={c.label} className="border-t border-line pt-3">
              <dt className="text-sm text-ink-low">{c.label}</dt>
              <dd className="font-display mt-1 text-[28px] font-bold tabular-nums leading-none">{fmt(c.value)}</dd>
              {c.note && <dd className="ih-meta mt-1">{c.note}</dd>}
            </div>
          ))}
        </dl>
        <Stamp live={live} />
      </div>
    ),
  },
  features: {
    label: "Feature status",
    render: ({ live }) => (
      <>
        <Table testid="docs-live-features" head={["Feature", "Route", "Status", "Data"]} rows={live.features.map((f) => [
          f.name,
          <a key="r" href={f.route} className="font-mono text-[13px] underline decoration-dotted underline-offset-4">{f.route}</a>,
          <span key="s" className={`ih-status ${f.status === "live" ? "ih-status--done" : "ih-status--quiet"}`}>{f.status === "live" ? "Live" : "Data store unavailable"}</span>,
          <span key="m" className="tabular-nums text-ink-mid">{f.metric ?? "—"}</span>,
        ])} />
        <Stamp live={live} />
      </>
    ),
  },
  apis: {
    label: "Exposed APIs",
    render: ({ live }) => (
      <>
        <p className="ih-meta">{live.apis.length} server functions in {new Set(live.apis.map((a) => a.module)).size} modules. Access is read from each function's guard in the source.</p>
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold">Show all server functions</summary>
          <Table testid="docs-live-apis" head={["Function", "Method", "Module", "Access (from its guard)"]} rows={live.apis.map((a) => [<code key="n" className="text-[13px]">{a.name}</code>, a.method, a.module, a.auth])} />
        </details>
        <Table head={["HTTP route", "Methods"]} rows={live.httpRoutes.map((r) => [<code key="p" className="text-[13px]">{r.path}</code>, r.methods.join(", ")])} />
      </>
    ),
  },
  events: {
    label: "Usage and events",
    render: ({ live }) => (
      <>
        {live.aiRequests7d.length > 0 && <Table head={["AI requests, last 7 days, by outcome", "Count"]} rows={live.aiRequests7d.map((r) => [r.status, <span key="n" className="tabular-nums">{fmt(r.n)}</span>])} />}
        {live.events.length ? <Table testid="docs-live-events" head={["Event, last 30 days", "Count"]} rows={live.events.map((e) => [e.type, <span key="n" className="tabular-nums">{fmt(e.n)}</span>])} /> : <p className="text-ink-mid">No events recorded in the last 30 days.</p>}
        <Stamp live={live} />
      </>
    ),
  },
  providers: {
    label: "AI providers",
    render: ({ live }) => (
      <ul className="my-3 flex flex-wrap gap-2" data-testid="docs-live-providers">
        {live.ai.map((p) => <li key={p.provider} className={`ih-status ${p.status === "configured" ? "ih-status--done" : "ih-status--quiet"}`}>{p.provider}: {p.status === "configured" ? "configured" : "not configured"}</li>)}
      </ul>
    ),
  },
  deploy: {
    label: "Deployment",
    render: ({ live }) => (
      <p className="my-3 text-ink-mid" data-testid="docs-live-deploy">
        Running commit <code className="text-ink">{live.deploy.commit ?? "unknown"}</code> · environment {live.deploy.env ?? "unknown"} · database migrations applied: {fmt(live.deploy.migrations)}
      </p>
    ),
  },
  mcp: {
    label: "MCP servers",
    render: () => (
      <>
        <Table testid="docs-live-mcp" head={["Server", "Endpoint (POST)", "Tools"]} rows={MCP_SERVERS.map((m) => [
          <span key="n"><span className="font-semibold text-ink">{m.title}</span><span className="mt-0.5 block text-[13px] text-ink-low">{m.description}</span></span>,
          <code key="e" className="font-mono text-[13px] text-ink">{`${MCP_BASE_PATH}/${m.name}`}</code>,
          <span key="t" className="font-mono text-[13px] text-ink-mid">{m.tools.map((t) => t.name).join(", ")}</span>,
        ])} />
        <p className="ih-meta mt-3">Discovery list: <a href={`${MCP_BASE_PATH}/`} className="underline decoration-dotted underline-offset-4">{MCP_BASE_PATH}</a>. Endpoints are on this site's address.</p>
      </>
    ),
  },
  team: {
    label: "Team",
    render: ({ content }) => <TeamGrid teamName={content.teamName} team={content.team} />,
  },
};
