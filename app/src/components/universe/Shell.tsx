// IntelliHorizon navigation. Signed-in students get the app shell (top bar on wide screens, bottom bar on phones,
// and a labelled More menu). Visitors get the public header. Both use the same mark, type and colours.
import { ModulePic } from "./ModulePics";
import { Pic } from "./Pics";
import { GameStats } from "./GameStats";
import { useAppearance } from "../../lib/appearance";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { L, Lang } from "../../content/types";
import { levelInfo } from "../../lib/learning/rules";
import { gradeLabel } from "../../lib/curriculum/scope";
import { useLearner } from "../../lib/store";
import { AccountAvatar } from "../auth/Avatar";
import { Icon, Mark, type IconName } from "./icons";
import { SECTIONS, itemFor, sectionFor } from "./nav";
import { btnClass } from "./ui";

export function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, updatePrefs, tx } = useLearner();
  return (
    <div
      role="group"
      aria-label={tx("Interface language", "ইন্টারফেসের ভাষা")}
      className="flex items-center rounded-full border border-line bg-sheet p-0.5 text-[14px]"
    >
      {(["bn", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => updatePrefs({ lang: l })}
          lang={l}
          className={`min-h-[32px] rounded-full font-semibold transition-colors ${compact ? "px-2.5" : "px-3"} ${lang === l ? "bg-brand-soft text-brand" : "text-ink-mid hover:text-ink"}`}
        >
          {l === "bn" ? "বাংলা" : "EN"}
        </button>
      ))}
    </div>
  );
}

function SyncPill() {
  const { online, pending, tx } = useLearner();
  if (online && pending === 0) return null;
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1.5 text-[13px] font-semibold text-amber"
    >
      {!online && <Icon name="offline" size={15} />}
      {!online
        ? tx(
            pending ? `Offline: ${pending} saved on this device` : "Offline",
            pending ? `অফলাইন: ${pending}টি এই ডিভাইসে জমা` : "অফলাইন",
          )
        : tx(`${pending} waiting to sync`, `${pending}টি সিঙ্কের অপেক্ষায়`)}
    </span>
  );
}

function usePath() {
  return useRouterState({ select: (s) => s.location.pathname });
}
const isOn = (path: string, match: string[]) =>
  match.some((m) => path === m || path.startsWith(m + "/"));

/* ─────────── App shell (Phase 8): five destinations, each section's tools only where they belong ─────────── */

function useLoc() {
  return useRouterState({
    select: (s) => ({
      path: s.location.pathname,
      mode: (s.location.search as { mode?: string } | undefined)?.mode,
    }),
  });
}

/** The brand mark from the landing page: a horizon line under one rose point. */
export function AppMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="ih-app-mark" x1="0" x2="1">
          <stop offset="0" stopColor="#FCE7F3" />
          <stop offset="1" stopColor="#F9A8D4" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="#191D23" stroke="rgba(222,220,220,0.25)" />
      <path
        d="M5 20c3.5-4 7.2-6 11-6s7.5 2 11 6"
        fill="none"
        stroke="url(#ih-app-mark)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="10" r="2.2" fill="#F9A8D4" />
    </svg>
  );
}

/** Where the student is, in words: the tool that owns the page, else its section. */
function useHere(): { label: L; section: L | null } {
  const { path, mode } = useLoc();
  const hit = itemFor(path, mode);
  if (hit && hit.section.id !== "home") return { label: hit.item.name, section: hit.section.label };
  const s = sectionFor(path, mode);
  if (s) return { label: s.label, section: null };
  return { label: { en: "IntelliHorizon", bn: "ইন্টেলিহরাইজন" }, section: null };
}

function ScopeChip() {
  const { account, tx, t } = useLearner();
  if (!account) return null;
  const version = account.curriculum === "nctb-bangla" ? tx("Bangla Medium", "বাংলা মাধ্যম") : null;
  const label = [account.grade ? t(gradeLabel(account.grade)) : null, "NCTB", version]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      to="/start"
      className="block rounded-[10px] px-3 py-2 text-[13px] font-semibold text-ink-mid transition-colors hover:bg-lilac hover:text-ink"
      data-testid="scope-chip"
      aria-label={tx(
        `Your curriculum: ${label}. Change class or version`,
        `তোমার পাঠ্যক্রম: ${label}। শ্রেণি বা ভার্সন বদলাও`,
      )}
    >
      {label}
    </Link>
  );
}

function Sidebar() {
  const { t, tx, account, lang } = useLearner();
  const { path, mode } = useLoc();
  const current = sectionFor(path, mode);
  const hit = itemFor(path, mode);
  return (
    <aside
      className="ih-sidebar fixed bottom-0 left-0 top-0 z-40 hidden w-[248px] flex-col lg:flex"
      lang={lang}
      aria-label={tx("App", "অ্যাপ")}
    >
      <div className="px-5 pb-5 pt-5">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2.5 rounded-[10px]"
          aria-label={tx("IntelliHorizon, go home", "ইন্টেলিহরাইজন, হোমে যাও")}
        >
          <AppMark />
          <span className="font-display text-[18px] font-bold tracking-tight text-ink" lang="en">
            IntelliHorizon
          </span>
        </Link>
      </div>
      <nav
        aria-label={tx("Main", "প্রধান")}
        className="ih-side-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3"
      >
        <ul className="space-y-0.5">
          {SECTIONS.map((s) => {
            const on = current?.id === s.id;
            const items = s.items.filter((i) => !i.admin || account?.role === "admin");
            return (
              <li key={s.id}>
                <Link
                  to={s.to as "/"}
                  aria-current={on && path === s.to && !mode ? "page" : on ? "true" : undefined}
                  className="ih-nav-item"
                  data-nav={s.id}
                >
                  <Pic name={s.id} size={30} />
                  <span className="truncate">{t(s.label)}</span>
                </Link>
                {on && items.length > 0 && (
                  <ul
                    className="mb-2 ml-[22px] mt-1 space-y-0.5 border-l border-line pl-3"
                    aria-label={t(s.label)}
                  >
                    {items.map((i) => (
                      <li key={i.id}>
                        <Link
                          to={i.to as "/"}
                          search={(i.mode ? { mode: i.mode } : undefined) as never}
                          aria-current={hit?.item.id === i.id ? "page" : undefined}
                          activeOptions={{ exact: true }}
                          activeProps={{}}
                          className="ih-nav-sub"
                          data-sub={i.id}
                        >
                          <ModulePic id={i.id} size={20} />
                          <span className="truncate">{t(i.name)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-line px-3 py-3">
        <ScopeChip />
      </div>
    </aside>
  );
}

/** Light / dark appearance for the signed-in app; remembered on this device. */
export function ThemeToggle() {
  const { tx } = useLearner();
  const [mode, setMode] = useAppearance();
  const next = mode === "dark" ? "light" : "dark";
  const label =
    mode === "dark"
      ? tx("Switch to light mode", "লাইট মোডে যাও")
      : tx("Switch to dark mode", "ডার্ক মোডে যাও");
  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      data-mode={mode}
      className="ih-theme-toggle"
    >
      {mode === "dark" ? (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
        </svg>
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
        </svg>
      )}
    </button>
  );
}

function TopBar() {
  const { tx, t, account } = useLearner();
  const here = useHere();
  return (
    <div className="ih-topbar sticky top-0 z-30 hidden lg:block">
      <header className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-8">
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate text-[15px]" data-testid="where-am-i">
            {here.section && (
              <>
                <span className="text-ink-low">{t(here.section)}</span>
                <span aria-hidden className="text-ink-low">
                  /
                </span>
              </>
            )}
            <span className="font-semibold text-ink">{t(here.label)}</span>
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/search"
            className="hidden h-10 w-56 items-center gap-2 rounded-full border border-line bg-lilac px-4 text-[14px] text-ink-low transition-colors hover:border-line-strong hover:text-ink-mid xl:flex"
          >
            <Icon name="search" size={16} />
            {tx("Search your books", "বইয়ে খোঁজো")}
          </Link>
          <Link
            to="/search"
            aria-label={tx("Search", "খোঁজো")}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-mid hover:bg-lilac hover:text-ink xl:hidden"
          >
            <Icon name="search" size={18} />
          </Link>
          <GameStats />
          <SyncPill />
          <LangSwitch compact />
          <ThemeToggle />
          <Link
            to="/tutor"
            data-testid="ask-tutor"
            className="ih-on-brand flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-brand px-4 text-[14px] font-semibold"
          >
            <Icon name="spark" size={16} />
            {tx("Ask IntelliTutor", "ইন্টেলিটিউটরকে জিজ্ঞেস করো")}
          </Link>
          {account && <ProfileButton />}
        </div>
      </header>
    </div>
  );
}

function ProfileButton() {
  const { tx, account } = useLearner();
  if (!account) return null;
  return (
    <Link
      to="/account"
      className="ml-1 rounded-full"
      aria-label={tx(`Your account, ${account.fullName}`, `তোমার অ্যাকাউন্ট, ${account.fullName}`)}
    >
      <AccountAvatar avatar={account.avatar} name={account.fullName} size={36} />
    </Link>
  );
}

/** Phones and tablets: the current section's tools as one scrollable row under the header. */
function SectionTabs({ inset = false }: { inset?: boolean }) {
  const { t, tx, account } = useLearner();
  const { path, mode } = useLoc();
  const s = sectionFor(path, mode);
  const hit = itemFor(path, mode);
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && row.current) row.current.scrollLeft = Math.max(0, el.offsetLeft - 16);
  }, [path, mode]);
  if (!s || s.items.length === 0 || s.id === "more") return null;
  const items = s.items.filter((i) => !i.admin || account?.role === "admin");
  return (
    <nav
      ref={row}
      aria-label={tx(`${t(s.label)} tools`, `${t(s.label)}-এর টুল`)}
      className={`ih-chiprow relative flex gap-2 overflow-x-auto px-4 lg:hidden ${inset ? "pt-4" : "-mx-4 mb-4"}`}
    >
      {items.map((i) => {
        const on = hit?.item.id === i.id;
        return (
          <Link
            key={i.id}
            to={i.to as "/"}
            search={(i.mode ? { mode: i.mode } : undefined) as never}
            aria-current={on ? "page" : undefined}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border pl-2 pr-3.5 text-[14px] font-semibold transition-colors ${on ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-mid hover:text-ink"}`}
          >
            <ModulePic id={i.id} size={20} />
            {t(i.name)}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppHeader() {
  const { tx, t, account, lang } = useLearner();
  const here = useHere();
  return (
    <>
      <Sidebar />
      <header className="ih-topbar sticky top-0 z-40 lg:hidden" lang={lang}>
        <div className="flex h-14 items-center gap-2 px-4">
          <Link
            to="/dashboard"
            className="flex shrink-0 items-center rounded-full"
            aria-label={tx("IntelliHorizon, go home", "ইন্টেলিহরাইজন, হোমে যাও")}
          >
            <AppMark size={30} />
          </Link>
          <p
            className="min-w-0 truncate font-display text-[16px] font-bold text-ink"
            data-testid="where-am-i-mobile"
          >
            {t(here.label)}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <GameStats compact />
            <SyncPill />
            <span className="hidden sm:block">
              <LangSwitch compact />
            </span>
            <ThemeToggle />
            <Link
              to="/search"
              aria-label={tx("Search", "খোঁজো")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-ink-mid hover:bg-lilac hover:text-ink"
            >
              <Icon name="search" size={20} />
            </Link>
            {account && (
              <Link
                to="/account"
                aria-label={tx("Your account", "তোমার অ্যাকাউন্ট")}
                className="rounded-full"
              >
                <AccountAvatar avatar={account.avatar} name={account.fullName} size={34} />
              </Link>
            )}
          </div>
        </div>
      </header>
      <BottomNav />
    </>
  );
}

function BottomNav() {
  const { t, tx, lang } = useLearner();
  const { path, mode } = useLoc();
  const current = sectionFor(path, mode);
  return (
    <nav
      aria-label={tx("Main", "প্রধান")}
      lang={lang}
      className="ih-tabbar fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1 lg:hidden"
    >
      {SECTIONS.map((s) => {
        const on = current?.id === s.id || (!current && s.id === "more");
        return (
          <Link
            key={s.id}
            to={s.to as "/"}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-[12px] text-[12px] font-semibold transition-colors ${on ? "text-ink" : "text-ink-low hover:text-ink-mid"}`}
          >
            <span
              className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${on ? "bg-lilac" : ""}`}
            >
              <span className={on ? "" : "opacity-80 grayscale-[35%]"}>
                <Pic name={s.id} size={26} />
              </span>
            </span>
            <span className="max-w-full truncate px-0.5">{t(s.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The signed-in app: night ground, quiet rail, content that settles in quickly. */
export function AppShell({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const { account, lang } = useLearner();
  const path = usePath();
  return (
    <div className={account ? "ih-app" : "ih-app pb-28 lg:pb-12"} lang={lang} data-page={path.split("/").filter(Boolean)[0] ?? "home"}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[#fce7f3] focus:px-4 focus:py-2 focus:text-[#191d23]"
      >
        Skip to content
      </a>
      {account ? <AppHeader /> : <PublicHeader />}
      <div className={account ? "ih-main-col min-w-0 pb-28 lg:pb-16" : ""}>
        {account && <TopBar />}
        <div
          id="main"
          key={path}
          className={`ih-enter min-w-0 ${bare ? "" : "mx-auto w-full max-w-[1240px] px-4 pt-4 md:px-8 md:pt-10"}`}
        >
          {account && <SectionTabs inset={bare} />}
          {children}
        </div>
      </div>
    </div>
  );
}

const PUBLIC_LINKS = [
  { hash: "product", label: { en: "Product", bn: "প্রোডাক্ট" } },
  { hash: "how", label: { en: "How it works", bn: "কীভাবে কাজ করে" } },
  { hash: "tutor", label: { en: "AI Tutor", bn: "এআই টিউটর" } },
  { hash: "features", label: { en: "Learning features", bn: "শেখার ফিচার" } },
  { hash: "curriculum", label: { en: "Curriculum", bn: "পাঠ্যক্রম" } },
];

export function PublicHeader() {
  const { t, tx, lang, account } = useLearner();
  const [open, setOpen] = useState(false);
  return (
    <header className="ih-appbar sticky top-0 z-40 border-b border-line bg-canvas" lang={lang}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 md:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="IntelliHorizon">
          <Mark />
          <span
            className="font-display text-[21px] font-extrabold tracking-tight text-ink"
            lang="en"
          >
            IntelliHorizon
          </span>
        </Link>
        <nav aria-label={tx("Site", "সাইট")} className="ml-6 hidden items-center gap-1 lg:flex">
          {PUBLIC_LINKS.map((l) => (
            <Link
              key={l.hash}
              to="/"
              hash={l.hash}
              className="rounded-[10px] px-3 py-2 text-[15px] font-medium text-ink-mid hover:bg-lilac hover:text-ink"
            >
              {t(l.label)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:block">
            <LangSwitch compact />
          </span>
          {account ? (
            <Link to="/dashboard" className={btnClass("primary", "sm")}>
              {tx("Open my dashboard", "আমার ড্যাশবোর্ড")}
            </Link>
          ) : (
            <>
              <Link
                to="/signin"
                className="hidden rounded-[10px] px-3 py-2 text-[15px] font-semibold text-ink hover:bg-lilac sm:block"
              >
                {tx("Sign in", "সাইন ইন")}
              </Link>
              {/* Wrapped: btnClass sets inline-flex, which overrode "hidden" and pushed the menu off a 320px screen. */}
              <span className="hidden sm:inline-flex">
                <Link to="/signup" className={btnClass("primary", "sm")}>
                  {tx("Start learning", "শেখা শুরু করো")}
                </Link>
              </span>
            </>
          )}
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-ink hover:bg-lilac lg:hidden"
            aria-expanded={open}
            aria-controls="public-menu"
            aria-label={open ? tx("Close menu", "মেনু বন্ধ করো") : tx("Open menu", "মেনু খোলো")}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
      {open && (
        <div
          id="public-menu"
          className="edu-rise border-t border-line bg-canvas px-4 pb-5 pt-3 lg:hidden"
        >
          <nav aria-label={tx("Site", "সাইট")} className="grid gap-1">
            {PUBLIC_LINKS.map((l) => (
              <Link
                key={l.hash}
                to="/"
                hash={l.hash}
                onClick={() => setOpen(false)}
                className="rounded-[12px] px-3 py-3 text-[17px] font-semibold text-ink hover:bg-lilac"
              >
                {t(l.label)}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <LangSwitch />
            {!account && (
              <Link to="/signin" className={btnClass("secondary", "md")}>
                {tx("Sign in", "সাইন ইন")}
              </Link>
            )}
            {!account && (
              <Link to="/signup" className={btnClass("primary", "md")}>
                {tx("Start learning", "শেখা শুরু করো")}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { tx, lang } = useLearner();
  const col = "space-y-2 text-[15px]";
  const a = "text-ink-mid hover:text-ink";
  return (
    <footer className="border-t border-line bg-sheet" lang={lang}>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-6">
        <div className="max-w-[40ch]">
          <div className="flex items-center gap-2">
            <Mark size={26} />
            <span className="font-display text-[19px] font-extrabold" lang="en">
              IntelliHorizon
            </span>
          </div>
          <p className="mt-3 text-[14px] leading-relaxed text-ink-mid">
            {tx(
              "A personalised learning ecosystem for Bangla Medium students in Classes 6–10 of Bangladesh's NCTB curriculum. Textbook text is available for Classes 6–10 once it has been imported and checked. IntelliHorizon is independent and is not affiliated with or endorsed by NCTB. Textbook excerpts are short and cited; NCTB's written permission is still pending.",
              "বাংলাদেশের এনসিটিবি পাঠ্যক্রমের ৬ষ্ঠ–১০ম শ্রেণির বাংলা মাধ্যমের শিক্ষার্থীদের জন্য ব্যক্তিগত শিক্ষার ইকোসিস্টেম। পাঠ্যবইয়ের লেখা আমদানি ও যাচাইয়ের পরে ৬ষ্ঠ–১০ম শ্রেণির জন্য পাওয়া যায়। পাঠ্যবইয়ের অংশ ছোট ও উৎসসহ; এনসিটিবির লিখিত অনুমতি এখনো প্রক্রিয়াধীন।",
            )}
          </p>
        </div>
        <nav aria-label={tx("Product", "প্রোডাক্ট")} className={col}>
          <p className="font-semibold">{tx("Product", "প্রোডাক্ট")}</p>
          <Link to="/" hash="how" className={`block ${a}`}>
            {tx("How it works", "কীভাবে কাজ করে")}
          </Link>
          <Link to="/" hash="features" className={`block ${a}`}>
            {tx("Learning features", "শেখার ফিচার")}
          </Link>
          <Link to="/learn" className={`block ${a}`}>
            {tx("Browse the curriculum", "পাঠ্যক্রম দেখো")}
          </Link>
        </nav>
        <nav aria-label={tx("Account", "অ্যাকাউন্ট")} className={col}>
          <p className="font-semibold">{tx("Account", "অ্যাকাউন্ট")}</p>
          <Link to="/signup" className={`block ${a}`}>
            {tx("Create an account", "অ্যাকাউন্ট খোলো")}
          </Link>
          <Link to="/signin" className={`block ${a}`}>
            {tx("Sign in", "সাইন ইন")}
          </Link>
          <Link to="/forgot-password" className={`block ${a}`}>
            {tx("Forgot password", "পাসওয়ার্ড ভুলে গেছি")}
          </Link>
        </nav>
        <nav aria-label={tx("Support", "সহায়তা")} className={col}>
          <p className="font-semibold">{tx("Support", "সহায়তা")}</p>
          <Link to="/help" className={`block ${a}`}>
            {tx("Help & accessibility", "সাহায্য ও প্রবেশযোগ্যতা")}
          </Link>
          <Link to="/privacy" className={`block ${a}`}>
            {tx("Privacy", "গোপনীয়তা")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Page frame for every screen: the app shell when signed in, the public header otherwise. */
export function Frame({ children }: { children: ReactNode; wide?: boolean }) {
  return <AppShell>{children}</AppShell>;
}
