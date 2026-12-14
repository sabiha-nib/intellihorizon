import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Markdown } from "../components/docs/Markdown";
import { Frame } from "../components/universe/Shell";
import { getDocs } from "../lib/api/docs.functions";
import { toMarkdown } from "../lib/docs/export";
import { plainText } from "../lib/docs/markdown";
import { dhakaLabel } from "../lib/docs/schedule";
import type { DocsContent, DocsPayload, DocsSection, LiveData } from "../lib/docs/types";

const DESCRIPTION = "IntelliHorizon: a two-minute pitch, a full technical write-up and live figures from the running system.";

export const Route = createFileRoute("/docs/")({
  loader: () => getDocs(),
  head: ({ loaderData }) => {
    const open = loaderData && loaderData.open && !loaderData.preview;
    return {
      meta: [
        { title: open ? "IntelliHorizon: pitch and technical documentation" : "Documentation not available | IntelliHorizon" },
        { name: "description", content: DESCRIPTION },
        ...(open ? [{ property: "og:title", content: "IntelliHorizon: pitch and technical documentation" }, { property: "og:description", content: DESCRIPTION }] : [{ name: "robots", content: "noindex" }]),
        // Read by src/server.ts, which turns the closed page into an HTTP 403.
        ...(loaderData && !loaderData.open ? [{ name: "ih-http-status", content: "403" }] : []),
      ],
    };
  },
  component: DocsPage,
});

function DocsPage() {
  const data = Route.useLoaderData() as DocsPayload;
  return <Frame>{data.open ? <OpenDocs data={data} /> : <Closed data={data} />}</Frame>;
}

function Closed({ data }: { data: Extract<DocsPayload, { open: false }> }) {
  const when = data.reason === "not_yet" && data.opensAt ? `It opens on ${dhakaLabel(data.opensAt)}.` : data.reason === "ended" && data.closedAt ? `The viewing window closed on ${dhakaLabel(data.closedAt)}.` : "The team has turned it off for now.";
  return (
    <main className="mx-auto max-w-xl py-16" data-testid="docs-closed">
      <p className="ih-kicker">403 · Documentation</p>
      <h1 className="font-display mt-3 text-3xl font-bold tracking-tight">Not available right now</h1>
      <p className="mt-4 text-lg text-ink-mid">The IntelliHorizon pitch and technical documentation is only shown during scheduled viewing windows. {when}</p>
      <p className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="ih-btn-quiet">Go to IntelliHorizon</Link>
        <Link to="/signin" search={{ next: "/docs" }} className="ih-btn-quiet">Admin sign-in</Link>
      </p>
    </main>
  );
}

type Hit = { s: DocsSection; snippet: string };

function search(sections: DocsSection[], q: string): Hit[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  return sections.flatMap((s) => {
    const text = `${s.title} ${plainText(s.body)}`;
    const at = text.toLowerCase().indexOf(needle);
    if (at < 0) return [];
    const from = Math.max(0, at - 50);
    return [{ s, snippet: (from ? "…" : "") + text.slice(from, at + needle.length + 70).trim() + "…" }];
  });
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function OpenDocs({ data }: { data: Extract<DocsPayload, { open: true }> }) {
  const { content } = data.doc;
  const live = data.live;
  const sections = useMemo(() => content.sections.filter((s) => !s.hidden), [content]);
  const pitch = sections.filter((s) => s.part === "pitch");
  const tech = sections.filter((s) => s.part === "tech");
  const [q, setQ] = useState("");
  const hits = useMemo(() => search(sections, q), [sections, q]);
  const [active, setActive] = useState<string | null>(null);
  const [presenting, setPresenting] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActive(top.target.id);
    }, { rootMargin: "-15% 0px -70% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sections]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/docs${location.hash}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };

  return (
    <div className="ih-docs pb-16" lang="en">
      {data.preview && (
        <p className="mb-6 border-l-2 border-brand pl-4 text-[15px] text-ink-mid" data-testid="docs-preview" data-docs-noprint>
          <strong className="text-ink">Admin preview.</strong> The public can't see this page right now ({describeClosed(data)}). <Link to="/docs/admin" className="font-semibold text-ink underline underline-offset-4">Change visibility</Link>
        </p>
      )}
      <header className="border-b border-line pb-8">
        <p className="ih-kicker">IntelliHorizon · Docs v{data.doc.version || "1 (default)"}{data.doc.publishedAt ? ` · updated ${dhakaLabel(data.doc.publishedAt)}` : ""}</p>
        <h1 className="ih-hello mt-3 max-w-[22ch] text-4xl md:text-[56px]">An AI tutor that knows <em>the book</em> a student is examined on.</h1>
        <p className="mt-5 max-w-[62ch] text-lg text-ink-mid">The pitch takes two minutes to read. The technical documentation takes about ten. Every figure on this page is read from the running system.</p>
        <div className="mt-7 flex flex-wrap gap-3" data-docs-noprint>
          {pitch.length > 0 && <button type="button" className="ih-cta" onClick={() => setPresenting(0)} data-testid="docs-present">Present the pitch</button>}
          <button type="button" className="ih-btn-quiet" onClick={() => download("intellihorizon-docs.md", toMarkdown(content, live, `${location.origin}/docs`), "text/markdown")} data-testid="docs-md">Download Markdown</button>
          <button type="button" className="ih-btn-quiet" onClick={() => window.print()} data-testid="docs-pdf">Save as PDF</button>
          <button type="button" className="ih-btn-quiet" onClick={copyLink} aria-live="polite">{copied ? "Link copied" : "Copy link"}</button>
          {data.admin && <Link to="/docs/admin" className="ih-btn-quiet" data-testid="docs-edit">Edit docs</Link>}
        </div>
      </header>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto" data-docs-noprint>
          <label htmlFor="docs-q" className="ih-kicker">Search</label>
          <input id="docs-q" ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the docs ( / )" className="ih-field mt-2" data-testid="docs-search" autoComplete="off" />
          {q.trim().length >= 2 && (
            <ul className="mt-3 space-y-2" data-testid="docs-hits" aria-live="polite">
              {hits.length === 0 && <li className="ih-meta">No match.</li>}
              {hits.map((h) => (
                <li key={h.s.id}><a href={`#${h.s.id}`} onClick={() => setQ("")} className="block rounded-[8px] p-2 hover:bg-lilac"><span className="block font-semibold text-ink">{h.s.title}</span><span className="block text-[13px] text-ink-low">{h.snippet}</span></a></li>
              ))}
            </ul>
          )}
          <nav aria-label="Sections" className="mt-6 hidden lg:block">
            <NavGroup title="Pitch" list={pitch} active={active} offset={0} />
            <NavGroup title="Technical" list={tech} active={active} offset={pitch.length} />
          </nav>
          <details className="mt-4 lg:hidden">
            <summary className="cursor-pointer font-semibold">Jump to a section</summary>
            <nav aria-label="Sections, compact" className="mt-2"><NavGroup title="Pitch" list={pitch} active={active} offset={0} /><NavGroup title="Technical" list={tech} active={active} offset={pitch.length} /></nav>
          </details>
        </aside>

        <main className="min-w-0">
          {pitch.length > 0 && <PartHeading id="pitch" kicker="Part one" title="The pitch" sub="Two minutes" />}
          {pitch.map((s, i) => <Section key={s.id} s={s} n={i + 1} live={live} content={content} pitch />)}
          {tech.length > 0 && <PartHeading id="technical" kicker="Part two" title="Technical documentation" sub="About ten minutes" />}
          {tech.map((s, i) => <Section key={s.id} s={s} n={pitch.length + i + 1} live={live} content={content} />)}
        </main>
      </div>

      {presenting !== null && pitch.length > 0 && <Present list={pitch} start={presenting} live={live} content={content} onClose={() => setPresenting(null)} />}
    </div>
  );
}

function describeClosed(d: Extract<DocsPayload, { open: true }>): string {
  const c = d.config;
  if (!c.enabled) return "visibility is off";
  if (c.mode === "always") return "always on";
  return `scheduled from ${dhakaLabel(c.start)}`;
}

function NavGroup({ title, list, active, offset }: { title: string; list: DocsSection[]; active: string | null; offset: number }) {
  if (!list.length) return null;
  return (
    <div className="mb-5">
      <p className="ih-kicker mb-2">{title}</p>
      <ol className="space-y-0.5">
        {list.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined} className={`flex gap-2 rounded-[8px] px-2 py-1.5 text-[14px] ${active === s.id ? "bg-lilac font-semibold text-ink" : "text-ink-mid hover:text-ink"}`}>
              <span className="w-5 shrink-0 tabular-nums text-ink-low">{String(offset + i + 1).padStart(2, "0")}</span>{s.title}
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PartHeading({ id, kicker, title, sub }: { id: string; kicker: string; title: string; sub: string }) {
  return (
    <div id={id} className="mb-2 mt-2 flex flex-wrap items-baseline justify-between gap-2 border-b border-line-strong pb-3 first:mt-0 [&:not(:first-child)]:mt-16">
      <h2 className="font-display text-[26px] font-extrabold tracking-tight"><span className="ih-kicker mr-3 align-middle">{kicker}</span>{title}</h2>
      <span className="ih-meta">{sub}</span>
    </div>
  );
}

function Section({ s, n, live, content, pitch }: { s: DocsSection; n: number; live: LiveData; content: DocsContent; pitch?: boolean }) {
  return (
    <section id={s.id} aria-labelledby={`${s.id}-h`} className={`ih-docs-section scroll-mt-24 border-b border-line py-10 ${pitch ? "" : "[content-visibility:auto] [contain-intrinsic-size:auto_600px]"}`} data-testid="docs-section">
      <div className={pitch ? "grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[11rem_minmax(0,1fr)]" : ""}>
        <h2 id={`${s.id}-h`} className={`group font-display font-bold tracking-tight ${pitch ? "text-[22px] leading-tight" : "mb-5 text-[24px]"}`}>
          <span className="mr-2 text-[15px] tabular-nums text-ink-low">{String(n).padStart(2, "0")}</span>
          {s.title}
          <a href={`#${s.id}`} className="ml-2 text-ink-low opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Link to ${s.title}`} data-docs-noprint>#</a>
        </h2>
        <Markdown md={s.body} live={live} content={content} />
      </div>
    </section>
  );
}

function Present({ list, start, live, content, onClose }: { list: DocsSection[]; start: number; live: LiveData; content: DocsContent; onClose: () => void }) {
  const [i, setI] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); setI((x) => Math.min(list.length - 1, x + 1)); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [list.length, onClose]);
  const s = list[i];
  // Portalled to <body>: the page column animates with a transform, which would trap a fixed overlay inside it.
  return createPortal(
    <div className="ih-app !min-h-0" lang="en">
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Pitch, slide ${i + 1} of ${list.length}: ${s.title}`} className="fixed inset-0 z-[70] flex flex-col bg-canvas outline-none" data-testid="docs-deck">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 md:px-10">
        <span className="ih-kicker">IntelliHorizon · {i + 1} / {list.length}</span>
        <button type="button" className="ih-btn-quiet" onClick={onClose}>Close (Esc)</button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-10 md:px-16 md:py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="ih-hello text-4xl md:text-6xl">{s.title}</h2>
          <div className="mt-8 text-[18px]"><Markdown md={s.body} live={live} content={content} /></div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 md:px-10">
        <button type="button" className="ih-btn-quiet" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        <div className="ih-track hidden h-1 flex-1 rounded-full sm:block" aria-hidden="true"><div className="h-1 rounded-full bg-brand" style={{ width: `${((i + 1) / list.length) * 100}%` }} /></div>
        {i < list.length - 1 ? <button type="button" className="ih-cta" onClick={() => setI(i + 1)}>Next</button> : <button type="button" className="ih-cta" onClick={onClose}>Finish</button>}
      </div>
    </div>
    </div>,
    document.body,
  );
}
