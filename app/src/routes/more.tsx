import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Frame } from "../components/universe/Shell";
import { Icon, type IconName } from "../components/universe/icons";
import { ModuleExplorer } from "../components/app/ModuleExplorer";
import { MODULES } from "../components/universe/modules";
import { PageTitle } from "../components/universe/ui";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/more")({
  beforeLoad: () => requireAccount("/more"),
  head: () => ({
    meta: [{ title: "Everything in IntelliHorizon | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: More,
});

function More() {
  const { t, tx, account } = useLearner();
  const [q, setQ] = useState("");
  const mods = MODULES.filter(
    (m) =>
      (!m.admin || account?.role === "admin") &&
      (!q ||
        `${m.label.en} ${m.label.bn} ${m.blurb.en} ${m.blurb.bn}`
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  const you = MODULES.filter((m) => ["account", "settings", "help", "saved", "search", "history", "share", "missions", "admin"].includes(m.id) && (!m.admin || account?.role === "admin"));
  return (
    <Frame>
      <div className="space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle icon="more" title={tx("All learning tools", "সব শেখার টুল")} />
          <label className="block w-full max-w-sm">
            <span className="sr-only">{tx("Filter modules", "মডিউল খোঁজো")}</span>
            <span className="flex h-11 items-center gap-2 rounded-full border border-line bg-sheet px-4 focus-within:border-[#f9a8d4]">
              <Icon name="search" size={17} className="text-ink-low" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={tx("Find a tool", "টুল খোঁজো")}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none"
              />
            </span>
          </label>
        </div>
        {q ? (
          <ToolList label={tx("Matching tools", "মিলে যাওয়া টুল")} items={mods.map((m) => ({ id: m.id, to: m.to, icon: m.icon, title: t(m.label), body: t(m.blurb) }))}
            empty={tx("Nothing matches that. Try a shorter word.", "কিছু মেলেনি। ছোট শব্দ দিয়ে চেষ্টা করো।")} />
        ) : (
          <>
            <ModuleExplorer />
            <section aria-labelledby="g-you" className="max-w-[560px]">
              <h2 id="g-you" className="mb-3 font-display text-[13px] font-bold uppercase tracking-[0.14em] text-ink-low">{tx("Account and help", "অ্যাকাউন্ট ও সাহায্য")}</h2>
              <ToolList label={tx("Account and help", "অ্যাকাউন্ট ও সাহায্য")} items={you.map((m) => ({ id: m.id, to: m.to, icon: m.icon, title: t(m.label), body: t(m.blurb) }))} />
            </section>
          </>
        )}
      </div>
    </Frame>
  );
}

function ToolList({ label, items, empty }: { label: string; items: { id: string; to: string; icon: IconName; title: string; body: string }[]; empty?: string }) {
  if (!items.length) return <p className="text-[15px] text-ink-low">{empty}</p>;
  return (
    <ul aria-label={label} className="overflow-hidden rounded-[16px] border border-line bg-sheet">
      {items.map((m) => (
        <li key={m.id} className="border-t border-line first:border-t-0">
          <Link to={m.to as "/"} className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#232932]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#2a3039] text-ink-mid group-hover:text-[#f9a8d4]"><Icon name={m.icon} size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-tight text-white">{m.title}</span>
              <span className="mt-0.5 block truncate text-[13px] text-ink-low">{m.body}</span>
            </span>
            <Icon name="arrow" size={15} className="shrink-0 text-ink-low" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
