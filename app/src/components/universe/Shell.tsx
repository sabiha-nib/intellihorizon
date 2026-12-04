// IntelliHorizon navigation. Signed-in students get the app shell (top bar on wide screens, bottom bar on phones,
// and a labelled More menu). Visitors get the public header. Both use the same mark, type and colours.
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import type { L, Lang } from "../../content/types";
import { levelInfo } from "../../lib/learning/rules";
import { gradeLabel } from "../../lib/curriculum/scope";
import { useLearner } from "../../lib/store";
import { AccountAvatar } from "../auth/Avatar";
import { Icon, Mark, type IconName } from "./icons";
import { GROUPS, MODULES } from "./modules";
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
          className={`min-h-[32px] rounded-full font-semibold transition-colors ${compact ? "px-2.5" : "px-3"} ${lang === l ? "bg-[#191d23] text-white" : "text-ink-mid hover:text-ink"}`}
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
    <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1.5 text-[13px] font-semibold text-amber">
      {!online && <Icon name="offline" size={15} />}
      {!online
        ? tx(pending ? `Offline: ${pending} saved on this device` : "Offline", pending ? `অফলাইন: ${pending}টি এই ডিভাইসে জমা` : "অফলাইন")
        : tx(`${pending} waiting to sync`, `${pending}টি সিঙ্কের অপেক্ষায়`)}
    </span>
  );
}

function usePath() { return useRouterState({ select: (s) => s.location.pathname }); }
const isOn = (path: string, match: string[]) => match.some((m) => path === m || path.startsWith(m + "/"));

/* ─────────── App shell (Phase 7): five clear destinations, everything else one tap away ─────────── */

// The five places a student goes most. Labels are always visible; icons only support them.
export const MAIN_NAV: { id: string; to: string; icon: IconName; label: L; short: L; match: string[] }[] = [
  { id: "home", to: "/dashboard", icon: "home", label: { en: "Home", bn: "হোম" }, short: { en: "Home", bn: "হোম" }, match: ["/dashboard"] },
  { id: "library", to: "/learn", icon: "book", label: { en: "Learning Library", bn: "লার্নিং লাইব্রেরি" }, short: { en: "Library", bn: "লাইব্রেরি" },
    match: ["/learn", "/subjects", "/books", "/chapters", "/topics", "/knowledge-map", "/concepts", "/formulas", "/summary", "/world", "/sky"] },
  { id: "tutor", to: "/tutor", icon: "tutor", label: { en: "IntelliTutor", bn: "ইন্টেলিটিউটর" }, short: { en: "Tutor", bn: "টিউটর" }, match: ["/tutor"] },
  { id: "quiz", to: "/quiz", icon: "practice", label: { en: "IntelliQuiz", bn: "ইন্টেলিকুইজ" }, short: { en: "Quiz", bn: "কুইজ" },
    match: ["/quiz", "/practice", "/exam-arena", "/mistakes", "/revision", "/plan", "/tomorrow"] },
  { id: "progress", to: "/progress", icon: "progress", label: { en: "My Progress", bn: "আমার অগ্রগতি" }, short: { en: "Progress", bn: "অগ্রগতি" },
    match: ["/progress", "/mastery", "/achievements", "/missions", "/twin", "/path", "/history", "/insights", "/mirror"] },
];

// Order inside each tool group: the core of the learning journey first.
const ORDER = ["tutor", "path", "topics", "map", "concepts", "formulas", "summary", "lab", "quiz", "plan", "practice", "exam", "mastery", "progress", "mistakes", "twin", "horizon", "revision", "achievements", "missions", "history", "cards", "notes", "reflect", "saved", "share", "search", "settings", "account", "help", "admin"];
const rank = (id: string) => { const i = ORDER.indexOf(id); return i < 0 ? 99 : i; };
const TOOLS_KEY = "ih_tools_open_v2";

/** Where the student is, in words: the module or main destination that owns the current page. */
function useHere(): { label: L; group: L | null } {
  const path = usePath();
  const m = [...MODULES].sort((a, b) => b.to.length - a.to.length).find((x) => x.to !== "/" && (path === x.to || path.startsWith(x.to + "/")));
  const main = MAIN_NAV.find((n) => isOn(path, n.match));
  if (m && main && m.to !== main.to) return { label: m.label, group: main.label };
  if (main) return { label: main.label, group: null };
  if (m) return { label: m.label, group: null };
  if (path === "/more") return { label: { en: "All learning tools", bn: "সব শেখার টুল" }, group: null };
  return { label: { en: "IntelliHorizon", bn: "ইন্টেলিহরাইজন" }, group: null };
}

function ScopeChip() {
  const { account, tx, t } = useLearner();
  if (!account) return null;
  const version = account.curriculum === "nctb-bangla" ? tx("Bangla Version", "বাংলা ভার্সন") : account.curriculum === "nctb-english" ? tx("English Version", "ইংলিশ ভার্সন") : null;
  const label = [account.grade ? t(gradeLabel(account.grade)) : null, "NCTB", version].filter(Boolean).join(" · ");
  return (
    <Link to="/start" className="block rounded-[18px] bg-[#f6f3f6] px-3.5 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-[#fce7f3]" data-testid="scope-chip"
      aria-label={tx(`Your curriculum: ${label}. Change class or version`, `তোমার পাঠ্যক্রম: ${label}। শ্রেণি বা ভার্সন বদলাও`)}>
      <span className="block text-[11px] font-bold uppercase tracking-[0.1em] text-ink-mid">{tx("Studying", "পড়ছ")}</span>
      {label}
    </Link>
  );
}

function Sidebar() {
  const { t, tx, account, lang } = useLearner();
  const path = usePath();
  const mods = MODULES.filter((m) => !m.admin || account?.role === "admin");
  const inTools = !MAIN_NAV.some((n) => n.to === path) && mods.some((m) => isOn(path, [m.to]));
  const [open, setOpen] = useState<string[]>([]);
  useEffect(() => {
    try { const v = window.localStorage.getItem(TOOLS_KEY); if (v) setOpen(JSON.parse(v) as string[]); } catch { /* storage unavailable */ }
  }, []);
  const toggle = (id: string) => setOpen((c) => {
    const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
    try { window.localStorage.setItem(TOOLS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  return (
    <aside className="ih-sidebar ih-float fixed bottom-4 left-4 top-4 z-40 hidden w-[272px] flex-col rounded-[30px] lg:flex" lang={lang} aria-label={tx("App", "অ্যাপ")}>
      <div className="px-6 pb-4 pt-6">
        <Link to="/dashboard" className="flex items-center gap-2.5" aria-label={tx("IntelliHorizon, go home", "ইন্টেলিহরাইজন, হোমে যাও")}>
          <Mark />
          <span className="font-display text-[20px] font-extrabold tracking-tight text-ink" lang="en">IntelliHorizon</span>
        </Link>
      </div>
      <nav aria-label={tx("Main", "প্রধান")} className="ih-side-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <ul className="space-y-1">
          {MAIN_NAV.map((n) => {
            const on = isOn(path, n.match);
            return (
              <li key={n.id}>
                <Link to={n.to as "/"} aria-current={on ? "page" : undefined} className="ih-nav-item" data-nav={n.id}>
                  <Icon name={n.icon} size={20} />
                  <span className="truncate">{t(n.label)}</span>
                  <span aria-hidden className="ih-nav-dot ml-auto h-1.5 w-1.5 rounded-full bg-transparent" />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mx-3 my-4 h-px bg-[#ebe7ea]" />
        <p className="px-3 pb-1 text-[12px] font-bold uppercase tracking-[0.12em] text-ink-mid">{tx("All learning tools", "সব শেখার টুল")}</p>
        {GROUPS.map((g) => {
          const items = mods.filter((m) => m.group === g.id).sort((a, b) => rank(a.id) - rank(b.id));
          const here = inTools && items.some((m) => isOn(path, [m.to]));
          const isOpen = here || open.includes(g.id);
          return (
            <div key={g.id} className="mt-0.5">
              <button type="button" aria-expanded={isOpen} aria-controls={`nav-${g.id}`} onClick={() => toggle(g.id)}
                className="flex min-h-[40px] w-full items-center justify-between rounded-full px-3 text-[14px] font-semibold text-ink hover:bg-[#f6f3f6]">
                {t(g.label)}
                <Icon name="arrow" size={14} className={`text-ink-mid transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
              </button>
              {isOpen && (
                <ul id={`nav-${g.id}`} className="edu-rise mb-1 ml-2 space-y-0.5 border-l border-[#ebe7ea] pl-2">
                  {items.map((m) => (
                    <li key={m.id}>
                      <Link to={m.to as "/"} aria-current={isOn(path, [m.to]) ? "page" : undefined} className="ih-nav-sub">
                        <Icon name={m.icon} size={16} className="shrink-0" />
                        <span className="truncate">{t(m.label)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <div className="space-y-2 px-3 pb-4 pt-2">
        <ScopeChip />
      </div>
    </aside>
  );
}

function TopBar() {
  const { tx, t, account } = useLearner();
  const here = useHere();
  return (
    <div className="sticky top-4 z-30 hidden px-8 pt-4 lg:block">
      <header className="ih-float mx-auto flex h-16 max-w-[1180px] items-center gap-3 rounded-full pl-6 pr-2.5">
        <div className="min-w-0">
          {here.group && <p className="text-[12px] font-semibold leading-none text-ink-mid">{t(here.group)}</p>}
          <p className="truncate font-display text-[18px] font-bold leading-tight" data-testid="where-am-i">{t(here.label)}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link to="/search" className="hidden h-11 w-60 items-center gap-2 rounded-full bg-[#f6f3f6] px-4 text-[14px] text-ink-mid transition-colors hover:bg-[#efeaee] xl:flex">
            <Icon name="search" size={17} />
            {tx("Search your books…", "বইয়ে খোঁজো…")}
          </Link>
          <Link to="/search" aria-label={tx("Search", "খোঁজো")} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f6f3f6] text-ink-mid hover:text-ink xl:hidden">
            <Icon name="search" size={18} />
          </Link>
          <SyncPill />
          <LangSwitch compact />
          <Link to="/tutor" data-testid="ask-tutor" className="flex h-11 items-center gap-2 rounded-full bg-[#f9a8d4] px-5 text-[15px] font-bold text-[#191d23] transition-[background-color,transform] duration-150 hover:bg-[#f7bfdf] active:scale-[0.98]">
            <Icon name="spark" size={18} />
            {tx("Ask IntelliTutor", "ইন্টেলিটিউটরকে জিজ্ঞেস করো")}
          </Link>
          {account && <ProfileButton />}
        </div>
      </header>
    </div>
  );
}

function ProfileButton() {
  const { tx, account, xp } = useLearner();
  const lv = xp === null ? null : levelInfo(xp);
  if (!account) return null;
  return (
    <Link to="/account" className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-[#f6f3f6]" aria-label={tx(`Your account, ${account.fullName}`, `তোমার অ্যাকাউন্ট, ${account.fullName}`)}>
      <AccountAvatar avatar={account.avatar} name={account.fullName} size={38} />
      <span className="hidden min-w-0 2xl:block">
        <span className="block max-w-[140px] truncate text-[14px] font-semibold leading-tight">{account.fullName}</span>
        {lv && <span className="block text-[12px] leading-tight text-ink-mid tnum">{tx(`Level ${lv.level}`, `লেভেল ${lv.level}`)}</span>}
      </span>
    </Link>
  );
}

export function AppHeader() {
  const { tx, t, account, lang } = useLearner();
  const here = useHere();
  return (
    <>
      <Sidebar />
      {/* Phones and tablets: a compact bar on top and labelled tabs at the bottom; the rail takes over from 1024px. */}
      <header className="sticky top-0 z-40 px-3 pt-3 lg:hidden" lang={lang}>
        <div className="ih-float flex h-14 items-center gap-2 rounded-full pl-3 pr-1.5">
          <Link to="/dashboard" className="flex shrink-0 items-center" aria-label={tx("IntelliHorizon, go home", "ইন্টেলিহরাইজন, হোমে যাও")}>
            <Mark />
          </Link>
          <p className="min-w-0 truncate font-display text-[17px] font-bold" data-testid="where-am-i-mobile">{t(here.label)}</p>
          <div className="ml-auto flex items-center gap-1">
            <SyncPill />
            <span className="hidden sm:block"><LangSwitch compact /></span>
            <Link to="/search" aria-label={tx("Search", "খোঁজো")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink-mid hover:bg-[#f6f3f6] hover:text-ink">
              <Icon name="search" size={20} />
            </Link>
            {account && (
              <Link to="/account" aria-label={tx("Your account", "তোমার অ্যাকাউন্ট")} className="rounded-full">
                <AccountAvatar avatar={account.avatar} name={account.fullName} size={36} />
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
  const path = usePath();
  const [home, library, tutor, quiz] = MAIN_NAV;
  const more = { id: "more", to: "/more", icon: "more" as IconName, short: { en: "More", bn: "আরও" }, label: { en: "More", bn: "আরও" }, match: ["/more"] };
  const anyMain = MAIN_NAV.some((n) => isOn(path, n.match));
  const items = [home, library, tutor, quiz, more];
  return (
    <nav aria-label={tx("Main", "প্রধান")} lang={lang}
      className="ih-float fixed bottom-3 left-3 right-3 z-40 grid grid-cols-5 rounded-[26px] px-1.5 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 lg:hidden">
      {items.map((n) => {
        const on = n.id === "more" ? !anyMain || isOn(path, n.match) : isOn(path, n.match);
        const centre = n.id === "tutor";
        return (
          <Link key={n.id} to={n.to as "/"} aria-current={on ? "page" : undefined}
            className={`flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] text-[12px] font-semibold ${on ? "text-ink" : "text-ink-mid"}`}>
            <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${centre ? "bg-[#191d23] text-white" : on ? "bg-[#fce7f3]" : ""}`}>
              <Icon name={n.icon} size={centre ? 19 : 21} />
            </span>
            <span className="max-w-full truncate px-0.5">{t(n.short)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The signed-in app: atmospheric background, floating rail and top bar, content that enters gently. */
export function AppShell({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const { account, lang } = useLearner();
  const path = usePath();
  return (
    <div className={account ? "ih-app" : "min-h-dvh bg-canvas pb-28 lg:pb-12"} lang={lang}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[#191d23] focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      {account ? <AppHeader /> : <PublicHeader />}
      <div className={account ? "ih-main-col pb-32 lg:pb-14" : ""}>
        {account && <TopBar />}
        <div id="main" key={path} className={`ih-enter ${bare ? "" : "mx-auto w-full max-w-[1180px] px-4 pt-5 md:px-8 md:pt-8"}`}>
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
    <header
      className="ih-appbar sticky top-0 z-40 border-b border-line bg-canvas"
      lang={lang}
    >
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
              <Link to="/signup" className={btnClass("primary", "sm", "hidden sm:inline-flex")}>
                {tx("Start learning", "শেখা শুরু করো")}
              </Link>
            </>
          )}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-[12px] text-ink hover:bg-lilac lg:hidden"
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
              "A personalised learning ecosystem for Classes 6–10 of Bangladesh's NCTB curriculum, Bangla Version and English Version. Textbook content is available today for Class 7, Bangla Version; the other classes and versions are being added. IntelliHorizon is independent and is not affiliated with or endorsed by NCTB. Textbook excerpts are short and cited; NCTB's written permission is still pending.",
              "বাংলাদেশের এনসিটিবি পাঠ্যক্রমের ৬ষ্ঠ–১০ম শ্রেণির জন্য ব্যক্তিগত শিক্ষার ইকোসিস্টেম, বাংলা ভার্সন ও ইংলিশ ভার্সন। পাঠ্যবইয়ের বিষয়বস্তু আজ পাওয়া যাচ্ছে ৭ম শ্রেণি, বাংলা ভার্সনের জন্য; অন্য শ্রেণি ও ভার্সন যোগ হচ্ছে। ইন্টেলিহরাইজন স্বাধীন, এনসিটিবির সঙ্গে যুক্ত বা অনুমোদিত নয়। পাঠ্যবইয়ের অংশ ছোট ও উৎসসহ; এনসিটিবির লিখিত অনুমতি এখনো প্রক্রিয়াধীন।",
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
