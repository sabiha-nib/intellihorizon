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
  return (
    <Frame>
      <div className="space-y-8">
        <PageTitle
          icon="more"
          title={tx("All learning tools", "সব শেখার টুল")}
          sub={tx("Every part of IntelliHorizon, grouped the way you study.", "ইন্টেলিহরাইজনের প্রতিটি অংশ, যেভাবে তুমি পড়ো সেভাবে সাজানো।")}
        />
        <label className="block max-w-md">
          <span className="sr-only">{tx("Filter modules", "মডিউল খোঁজো")}</span>
          <span className="flex h-12 items-center gap-2 rounded-full border border-line-strong bg-sheet px-4 focus-within:border-ink">
            <Icon name="search" className="text-ink-low" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tx("Find a tool", "টুল খোঁজো")}
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none"
            />
          </span>
        </label>
        {q ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={tx("Matching tools", "মিলে যাওয়া টুল")}>
            {mods.map((m) => (
              <li key={m.id}><ToolCard to={m.to} icon={m.icon} title={t(m.label)} body={t(m.blurb)} /></li>
            ))}
            {!mods.length && <li className="text-[15px] text-ink-mid">{tx("Nothing matches that. Try a shorter word.", "কিছু মেলেনি। ছোট শব্দ দিয়ে চেষ্টা করো।")}</li>}
          </ul>
        ) : (
          <>
            <ModuleExplorer />
            <section aria-labelledby="g-you">
              <h2 id="g-you" className="mb-3 font-display text-[20px] font-bold">{tx("Your account and help", "তোমার অ্যাকাউন্ট ও সাহায্য")}</h2>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {MODULES.filter((m) => ["account", "settings", "help", "saved", "search", "history", "share", "missions", "admin"].includes(m.id) && (!m.admin || account?.role === "admin")).map((m) => (
                  <li key={m.id}><ToolCard to={m.to} icon={m.icon} title={t(m.label)} body={t(m.blurb)} /></li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </Frame>
  );
}

function ToolCard({ to, icon, title, body }: { to: string; icon: IconName; title: string; body: string }) {
  return (
    <Link to={to as "/"} className="ih-card-link flex h-full items-start gap-3 rounded-[24px] border border-line bg-sheet p-4 shadow-[var(--shadow-quiet)]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] bg-[#f6f3f6] text-ink"><Icon name={icon} size={20} /></span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold leading-tight">{title}</span>
        <span className="mt-1 block text-[14px] leading-snug text-ink-mid">{body}</span>
      </span>
    </Link>
  );
}
