import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";

import { call } from "../components/auth/messages";
import { LIVE_BLOCKS } from "../components/docs/LiveBlocks";
import { Markdown } from "../components/docs/Markdown";
import { resizePhoto } from "../components/docs/photo";
import { MemberPhoto } from "../components/docs/Team";
import { SignInPrompt } from "../components/app/kit";
import { Frame } from "../components/universe/Shell";
import { adminStatus } from "../lib/api/admin.functions";
import { docsAdminState, loadDocsVersion, publishDocs, saveDocsConfig, saveDocsDraft } from "../lib/api/docs.functions";
import { slug } from "../lib/docs/markdown";
import { availability, defaultConfig, dhakaLabel, dhakaLocalToIso, isoToDhakaLocal, type DocsConfig, type DocsMode } from "../lib/docs/schedule";
import type { DocsContent, DocsSection, LiveData, TeamMember } from "../lib/docs/types";

export const Route = createFileRoute("/docs/admin")({
  head: () => ({ meta: [{ title: "Docs editor | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: DocsAdmin,
});

type State = Extract<Awaited<ReturnType<typeof docsAdminState>>, { ok: true }>;
const ERR: Record<string, string> = {
  end_before_start: "The end must be after the start.", start_invalid: "Choose a start date and time.", end_invalid: "Choose an end date and time.",
  duration_invalid: "Duration must be between 1 hour and a year.", not_admin: "Only admins can change the docs.", bad_origin: "Reload the page and try again.",
  unavailable_now: "The database isn't reachable right now.", version_not_found: "That version is no longer stored.", timeout: "The server took too long. Try again.",
};
const errText = (c: string) => ERR[c] ?? `Not saved (${c}).`;

function DocsAdmin() {
  const [gate, setGate] = useState<"loading" | "signed_out" | "not_admin" | "ok">("loading");
  const [st, setSt] = useState<State | null>(null);
  useEffect(() => {
    void call(adminStatus()).then(async (s) => {
      const a = s as { signedIn?: boolean; admin?: boolean };
      if (!a.signedIn) return setGate("signed_out");
      if (!a.admin) return setGate("not_admin");
      const r = await call(docsAdminState());
      if (r.ok) { setSt(r as State); setGate("ok"); } else setGate("not_admin");
    });
  }, []);
  return (
    <Frame>
      {gate === "loading" && <div className="ih-panel h-40 animate-pulse" />}
      {gate === "signed_out" && <div className="mx-auto max-w-3xl"><SignInPrompt next="/docs/admin" why={{ en: "Sign in with an admin account to edit the docs.", bn: "ডক সম্পাদনা করতে অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করো।" }} /></div>}
      {gate === "not_admin" && (
        <div className="ih-empty mx-auto max-w-xl" data-testid="docs-admin-denied"><h2>Admins only</h2><p>The docs editor is for IntelliHorizon admins. Admin access is unlocked in the <Link to="/admin" className="underline">Content Studio</Link>.</p></div>
      )}
      {gate === "ok" && st && <Editor initial={st} />}
    </Frame>
  );
}

function Editor({ initial }: { initial: State }) {
  const [content, setContent] = useState<DocsContent>(initial.content);
  const [saved, setSaved] = useState<string>(JSON.stringify(initial.content));
  const [draftAt, setDraftAt] = useState(initial.draftSavedAt);
  const [published, setPublished] = useState(initial.published);
  const [history, setHistory] = useState(initial.history);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const dirty = JSON.stringify(content) !== saved;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const saveDraft = async () => {
    setBusy(true); setMsg(null);
    const r = await call(saveDocsDraft({ data: { content } }));
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "err", text: errText(r.code) });
    setSaved(JSON.stringify(content)); setDraftAt(r.savedAt); setMsg({ tone: "ok", text: "Draft saved. The public page hasn't changed." });
  };
  const publish = async () => {
    setBusy(true); setMsg(null);
    const r = await call(publishDocs({ data: { content, note } }));
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "err", text: errText(r.code) });
    setSaved(JSON.stringify(content)); setDraftAt(r.publishedAt); setNote("");
    setPublished({ version: r.version, publishedAt: r.publishedAt, publishedBy: null });
    setHistory((h) => [{ version: r.version, publishedAt: r.publishedAt, note }, ...h].slice(0, 15));
    setMsg({ tone: "ok", text: `Published as version ${r.version}.` });
  };
  const loadVersion = async (version: number) => {
    if (dirty && !window.confirm("Replace your unsaved changes with this version?")) return;
    const r = await call(loadDocsVersion({ data: { version } }));
    if (!r.ok) return setMsg({ tone: "err", text: errText(r.code) });
    setContent(r.content); setSaved(JSON.stringify(r.content)); setDraftAt(r.savedAt);
    setMsg({ tone: "ok", text: version === 0 ? "The original default content is in your draft. Publish to make it live." : `Version ${version} is in your draft. Publish to make it live again.` });
  };

  return (
    <div className="pb-16" data-testid="docs-admin">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="ih-kicker">Docs editor</p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Pitch and technical documentation</h1>
          <p className="ih-meta mt-2">Live version {published.version || "default"}{published.publishedAt ? `, published ${dhakaLabel(published.publishedAt)}` : ", not published yet"}{draftAt ? ` · draft saved ${dhakaLabel(draftAt)}` : ""}</p>
        </div>
        <Link to="/docs" className="ih-btn-quiet">View /docs</Link>
      </header>

      <Visibility initial={initial.config} />

      <section className="mt-10" aria-labelledby="content-h">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="content-h" className="font-display text-xl font-bold">Content</h2>
          <span className={`ih-status ${dirty ? "ih-status--accent" : "ih-status--quiet"}`} data-testid="docs-dirty">{dirty ? "Unsaved changes" : "All changes saved"}</span>
        </div>
        <TeamEditor content={content} setContent={setContent} />
        <SectionsEditor content={content} setContent={setContent} live={initial.live} />
      </section>

      <section className="sticky bottom-0 z-10 mt-8 border-t border-line bg-canvas py-4" aria-label="Save and publish">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="ih-btn-quiet" disabled={busy || !dirty} onClick={saveDraft} data-testid="docs-save-draft">Save draft</button>
          <input className="ih-field max-w-xs" placeholder="What changed? (optional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} aria-label="Version note" />
          <button type="button" className="ih-cta" disabled={busy} onClick={publish} data-testid="docs-publish">Publish</button>
          {msg && <p role={msg.tone === "err" ? "alert" : "status"} className={msg.tone === "err" ? "text-again" : "text-ink-mid"} data-testid="docs-msg">{msg.text}</p>}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="hist-h">
        <h2 id="hist-h" className="font-display text-xl font-bold">Version history</h2>
        <p className="ih-meta mt-1">The last 15 published versions are kept. Loading one puts it in your draft; it goes live only when you publish.</p>
        <ul className="ih-panel mt-4 divide-y divide-line" data-testid="docs-history">
          {history.map((h) => (
            <li key={h.version} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span><strong className="tabular-nums">v{h.version}</strong> <span className="ih-meta ml-2">{dhakaLabel(h.publishedAt)}</span>{h.note && <span className="ml-2 text-ink-mid">· {h.note}</span>}</span>
              <button type="button" className="ih-btn-quiet" onClick={() => loadVersion(h.version)}>Load into draft</button>
            </li>
          ))}
          <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span className="text-ink-mid">Original default content</span>
            <button type="button" className="ih-btn-quiet" onClick={() => loadVersion(0)}>Load into draft</button>
          </li>
        </ul>
      </section>
    </div>
  );
}

/* ─────────── Visibility and schedule ─────────── */

function Visibility({ initial }: { initial: DocsConfig }) {
  const [c, setC] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  const a = availability(c, now);
  const saveWith = async (next: DocsConfig, okText: string) => {
    setMsg(null);
    const r = await call(saveDocsConfig({ data: { enabled: next.enabled, mode: next.mode, start: next.start, end: next.end, durationHours: next.durationHours } }));
    if (!r.ok) return setMsg({ tone: "err", text: errText(r.code) });
    setC(r.config); setNow(new Date()); setMsg({ tone: "ok", text: okText });
  };
  const status = a.open
    ? `Public now${"closesAt" in a && a.closesAt ? `, until ${dhakaLabel(a.closesAt)}` : ", with no end date"}`
    : a.reason === "disabled" ? "Hidden: visibility is off" : a.reason === "not_yet" ? `Hidden until ${dhakaLabel(a.opensAt!)}` : a.reason === "ended" ? `Hidden: the window ended ${dhakaLabel(a.closedAt!)}` : "Hidden: the schedule is incomplete";
  const setLocal = (k: "start" | "end", v: string) => { const iso = dhakaLocalToIso(v); if (iso) setC({ ...c, [k]: iso }); };
  return (
    <section className="mt-8" aria-labelledby="vis-h" data-testid="docs-visibility">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="vis-h" className="font-display text-xl font-bold">Visibility and schedule</h2>
        <span className={`ih-status ${a.open ? "ih-status--done" : "ih-status--quiet"}`} data-testid="docs-vis-status">{status}</span>
      </div>
      <div className="ih-panel mt-4 space-y-6 p-5">
        <label className="flex items-center gap-3 font-semibold">
          <input type="checkbox" role="switch" className="h-5 w-5 accent-[#f9a8d4]" checked={c.enabled} onChange={(e) => setC({ ...c, enabled: e.target.checked })} data-testid="docs-enabled" />
          Visible to the public (master switch)
        </label>
        <fieldset>
          <legend className="ih-kicker mb-2">When</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {([["window", "Between two dates"], ["duration", "For a duration"], ["always", "Always, while the switch is on"]] as [DocsMode, string][]).map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={c.mode === m} className="ih-pick" onClick={() => setC({ ...c, mode: m })}>{l}</button>
            ))}
          </div>
        </fieldset>
        {c.mode !== "always" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1 block text-sm font-semibold">Opens (Dhaka time)</span>
              <input type="datetime-local" className="ih-field" value={isoToDhakaLocal(c.start)} onChange={(e) => setLocal("start", e.target.value)} data-testid="docs-start" /></label>
            {c.mode === "window" ? (
              <label className="block"><span className="mb-1 block text-sm font-semibold">Closes (Dhaka time)</span>
                <input type="datetime-local" className="ih-field" value={isoToDhakaLocal(c.end)} onChange={(e) => setLocal("end", e.target.value)} data-testid="docs-end" /></label>
            ) : (
              <label className="block"><span className="mb-1 block text-sm font-semibold">Open for (hours)</span>
                <input type="number" min={1} max={8784} className="ih-field" value={c.durationHours} onChange={(e) => setC({ ...c, durationHours: Number(e.target.value) })} data-testid="docs-duration" /></label>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="ih-cta" onClick={() => saveWith(c, "Visibility saved.")} data-testid="docs-save-vis">Save visibility</button>
          <button type="button" className="ih-btn-quiet" onClick={() => saveWith({ ...c, enabled: true, mode: "duration", start: new Date().toISOString(), durationHours: 24 }, "Open now for 24 hours.")}>Open now for 24 hours</button>
          <button type="button" className="ih-btn-quiet" onClick={() => saveWith({ ...c, enabled: false }, "Closed. The public sees “Not available”.")} data-testid="docs-close-now">Close now</button>
          <button type="button" className="ih-btn-quiet" onClick={() => { const d = defaultConfig(); setC({ ...c, enabled: true, mode: "window", start: d.start, end: d.end }); }}>Use judging window (10–14 June)</button>
        </div>
        {msg && <p role={msg.tone === "err" ? "alert" : "status"} className={msg.tone === "err" ? "text-again" : "text-ink-mid"}>{msg.text}</p>}
        {c.updatedAt && <p className="ih-meta">Last changed {dhakaLabel(c.updatedAt)}.</p>}
      </div>
    </section>
  );
}

/* ─────────── Reordering helpers (drag and drop, plus buttons for keyboards) ─────────── */

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

function useDrag<T>(list: T[], set: (l: T[]) => void) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  return {
    over,
    props: (i: number) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => { from.current = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); },
      onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(i); },
      onDragLeave: () => setOver((o) => (o === i ? null : o)),
      onDrop: (e: DragEvent) => { e.preventDefault(); if (from.current !== null) set(move(list, from.current, i)); from.current = null; setOver(null); },
      onDragEnd: () => { from.current = null; setOver(null); },
    }),
  };
}

/* ─────────── Team ─────────── */

function TeamEditor({ content, setContent }: { content: DocsContent; setContent: (c: DocsContent) => void }) {
  const team = content.team;
  const setTeam = (t: TeamMember[]) => setContent({ ...content, team: t });
  const drag = useDrag(team, setTeam);
  const [err, setErr] = useState<string | null>(null);
  const upd = (i: number, patch: Partial<TeamMember>) => setTeam(team.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const upload = async (i: number, f: File | undefined) => {
    if (!f) return;
    setErr(null);
    try { upd(i, { photo: await resizePhoto(f) }); } catch (e) { setErr((e as Error).message === "too_large" ? "That picture is over 15 MB." : "That file isn't a picture the browser can read."); }
  };
  return (
    <div className="mt-6" data-testid="docs-team-editor">
      <h3 className="font-display text-lg font-bold">Team</h3>
      <p className="ih-meta mt-1">Photos are centre-cropped to a square and resized to 256 × 256 in your browser, so every member has the same frame. Members without a photo show their initials.</p>
      <label className="mt-4 block max-w-md"><span className="mb-1 block text-sm font-semibold">Team name (optional)</span>
        <input className="ih-field" value={content.teamName} maxLength={120} onChange={(e) => setContent({ ...content, teamName: e.target.value })} /></label>
      <ol className="mt-4 space-y-3">
        {team.map((m, i) => (
          <li key={m.id} {...drag.props(i)} className={`ih-panel grid gap-4 p-4 md:grid-cols-[auto_minmax(0,1fr)_auto] ${drag.over === i ? "border-brand" : ""}`} data-testid="docs-member-row">
            <div className="flex flex-col items-center gap-2">
              <MemberPhoto m={m} size={72} />
              <label className="cursor-pointer text-[13px] font-semibold underline underline-offset-4">{m.photo ? "Change" : "Add photo"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => void upload(i, e.target.files?.[0])} /></label>
              {m.photo && <button type="button" className="text-[13px] text-ink-low underline" onClick={() => upd(i, { photo: null })}>Remove</button>}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block"><span className="mb-1 block text-sm font-semibold">Full name</span><input className="ih-field" value={m.name} maxLength={120} onChange={(e) => upd(i, { name: e.target.value })} required /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold">Role in the app</span><input className="ih-field" value={m.role} maxLength={160} onChange={(e) => upd(i, { role: e.target.value })} /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold">Email</span><input type="email" className="ih-field" value={m.email} maxLength={200} onChange={(e) => upd(i, { email: e.target.value })} /></label>
            </div>
            <div className="flex items-start gap-1">
              <button type="button" className="ih-btn-quiet px-3" aria-label={`Move ${m.name || "member"} up`} disabled={i === 0} onClick={() => setTeam(move(team, i, i - 1))}>↑</button>
              <button type="button" className="ih-btn-quiet px-3" aria-label={`Move ${m.name || "member"} down`} disabled={i === team.length - 1} onClick={() => setTeam(move(team, i, i + 1))}>↓</button>
              <button type="button" className="ih-btn-quiet px-3" onClick={() => setTeam(team.filter((_, j) => j !== i))}>Remove</button>
            </div>
          </li>
        ))}
      </ol>
      {err && <p role="alert" className="mt-2 text-again">{err}</p>}
      <button type="button" className="ih-btn-quiet mt-3" disabled={team.length >= 24} onClick={() => setTeam([...team, { id: crypto.randomUUID().slice(0, 12), name: "", role: "", email: "", photo: null }])} data-testid="docs-add-member">Add a member</button>
    </div>
  );
}

/* ─────────── Sections ─────────── */

const SNIPPETS: [string, string][] = [
  ["Heading", "\n## Heading\n"],
  ["Bold", "**bold text**"],
  ["List", "\n- First point\n- Second point\n"],
  ["Link", "[link text](https://)"],
  ["Table", "\n| Column | Column |\n|---|---|\n| Cell | Cell |\n"],
  ["Note", "\n> A note for the reader.\n"],
  ["Diagram", "\n```mermaid\nflowchart LR\n  a[Step one] --> b[Step two]\n  b --> c[(Database)]\n```\n"],
];

function SectionsEditor({ content, setContent, live }: { content: DocsContent; setContent: (c: DocsContent) => void; live: LiveData }) {
  const sections = content.sections;
  const setSections = (s: DocsSection[]) => setContent({ ...content, sections: s });
  const drag = useDrag(sections, setSections);
  const [sel, setSel] = useState(sections[0]?.id ?? null);
  const cur = sections.find((s) => s.id === sel) ?? null;
  const idx = cur ? sections.indexOf(cur) : -1;
  const area = useRef<HTMLTextAreaElement>(null);
  const upd = (patch: Partial<DocsSection>) => cur && setSections(sections.map((s) => (s.id === cur.id ? { ...s, ...patch } : s)));
  const insert = (text: string) => {
    const el = area.current;
    if (!el || !cur) return;
    const { selectionStart: a, selectionEnd: b } = el;
    upd({ body: cur.body.slice(0, a) + text + cur.body.slice(b) });
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + text.length; });
  };
  const add = () => {
    const base = slug("New section");
    let id = base; let k = 2;
    while (sections.some((s) => s.id === id)) id = `${base}-${k++}`;
    setSections([...sections, { id, part: "tech", title: "New section", body: "Write here.", hidden: false }]);
    setSel(id);
  };
  const previewContent = useMemo(() => content, [content]);
  return (
    <div className="mt-10" data-testid="docs-sections-editor">
      <h3 className="font-display text-lg font-bold">Sections</h3>
      <p className="ih-meta mt-1">Drag a section to reorder it, or use the arrows. Hidden sections stay in the draft but aren't shown.</p>
      <div className="mt-4 grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div>
          <ol className="ih-panel divide-y divide-line">
            {sections.map((s, i) => (
              <li key={s.id} {...drag.props(i)} className={`flex items-center gap-2 px-3 py-2 ${drag.over === i ? "bg-brand-soft" : ""} ${sel === s.id ? "bg-lilac" : ""}`} data-testid="docs-section-row">
                <span aria-hidden="true" className="cursor-grab select-none text-ink-low">⋮⋮</span>
                <button type="button" className={`min-w-0 flex-1 truncate text-left text-[14px] ${s.hidden ? "text-ink-low line-through" : ""}`} aria-current={sel === s.id ? "true" : undefined} onClick={() => setSel(s.id)}>
                  <span className="ih-meta mr-1" aria-hidden="true">{s.part === "pitch" ? "P" : "T"}</span><span className="sr-only">{s.part === "pitch" ? "Pitch: " : "Technical: "}</span>{s.title}
                </button>
                <button type="button" className="px-1 text-ink-low hover:text-ink disabled:opacity-30" aria-label={`Move ${s.title} up`} disabled={i === 0} onClick={() => setSections(move(sections, i, i - 1))}>↑</button>
                <button type="button" className="px-1 text-ink-low hover:text-ink disabled:opacity-30" aria-label={`Move ${s.title} down`} disabled={i === sections.length - 1} onClick={() => setSections(move(sections, i, i + 1))}>↓</button>
              </li>
            ))}
          </ol>
          <button type="button" className="ih-btn-quiet mt-3 w-full" onClick={add} data-testid="docs-add-section">Add a section</button>
        </div>
        {cur ? (
          <div className="min-w-0 space-y-4" data-testid="docs-section-form">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <label className="block"><span className="mb-1 block text-sm font-semibold">Title</span><input className="ih-field" value={cur.title} maxLength={120} onChange={(e) => upd({ title: e.target.value })} data-testid="docs-section-title" /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold">Part</span>
                <select className="ih-field" value={cur.part} onChange={(e) => upd({ part: e.target.value as DocsSection["part"] })}><option value="pitch">Pitch</option><option value="tech">Technical</option></select></label>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" className="h-4 w-4 accent-[#f9a8d4]" checked={cur.hidden} onChange={(e) => upd({ hidden: e.target.checked })} /> Hide this section</label>
              <span className="ih-meta">Anchor: /docs#{cur.id}</span>
              <button type="button" className="ml-auto text-sm text-ink-low underline" onClick={() => { if (window.confirm(`Delete “${cur.title}”? You can restore it from version history.`)) { setSections(sections.filter((s) => s.id !== cur.id)); setSel(sections[idx + 1]?.id ?? sections[idx - 1]?.id ?? null); } }}>Delete section</button>
            </div>
            <div className="grid gap-4 2xl:grid-cols-2">
              <div>
                <div className="mb-2 flex flex-wrap gap-1.5" role="toolbar" aria-label="Formatting">
                  {SNIPPETS.map(([l, t]) => <button key={l} type="button" className="ih-pick" onClick={() => insert(t)}>{l}</button>)}
                  <select className="ih-pick bg-transparent" value="" aria-label="Insert a live block" onChange={(e) => { if (e.target.value) insert(`\n::: live ${e.target.value}\n`); }}>
                    <option value="">Live block…</option>
                    {Object.entries(LIVE_BLOCKS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}
                  </select>
                </div>
                <textarea ref={area} className="ih-field h-[30rem] resize-y py-3 font-mono text-[13.5px] leading-relaxed" value={cur.body} onChange={(e) => upd({ body: e.target.value })} spellCheck aria-label={`Text of ${cur.title}`} data-testid="docs-section-body" />
              </div>
              <div className="min-w-0">
                <p className="ih-kicker mb-2">Preview, exactly as published</p>
                <div className="ih-panel max-h-[32rem] overflow-y-auto p-5" data-testid="docs-section-preview">
                  <h2 className="font-display mb-4 text-[22px] font-bold">{cur.title}</h2>
                  <Markdown md={cur.body} live={live} content={previewContent} />
                </div>
              </div>
            </div>
          </div>
        ) : <p className="text-ink-mid">Choose a section to edit.</p>}
      </div>
    </div>
  );
}
