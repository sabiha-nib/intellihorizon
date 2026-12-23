// The signed-in app's information architecture: five destinations, each with its own tools.
// The sidebar shows only the tools of the section you are in; the More page lists everything.
// Every route below already exists; this file only decides where it is found.
import type { L } from "../../content/types";
import type { IconName } from "./icons";

export type NavItem = { id: string; to: string; mode?: string; name: L; admin?: boolean; also?: string[] };
export type NavSection = { id: "home" | "learn" | "practice" | "progress" | "more"; to: string; icon: IconName; label: L; match: string[]; items: NavItem[] };

const n = (en: string, bn: string): L => ({ en, bn });
const brand = (name: string): L => ({ en: name, bn: name });

export const SECTIONS: NavSection[] = [
  { id: "home", to: "/dashboard", icon: "home", label: n("Home", "হোম"), match: ["/dashboard"], items: [] },
  {
    id: "learn", to: "/learn", icon: "book", label: n("Learn", "শেখো"),
    match: ["/learn", "/subjects", "/books", "/chapters", "/knowledge-map", "/formulas", "/tutor"],
    items: [
      { id: "library", to: "/learn", name: brand("Learning Library"), also: ["/subjects", "/books", "/chapters"] },
      { id: "tutor", to: "/tutor", name: brand("IntelliTutor") },
      { id: "map", to: "/knowledge-map", name: brand("KnowledgeMap") },
      { id: "formulas", to: "/formulas", name: brand("FormulaVault") },
    ],
  },
  {
    id: "practice", to: "/quiz", icon: "practice", label: n("Practice", "অনুশীলন"),
    match: ["/quiz", "/practice", "/rush", "/boss", "/exam-arena", "/plan", "/focus", "/reflect"],
    items: [
      { id: "quiz", to: "/quiz", name: brand("IntelliQuiz") },
      { id: "daily", to: "/quiz", mode: "daily", name: brand("DailyHorizon") },
      { id: "rush", to: "/rush", name: n("Candy Rush", "ক্যান্ডি রাশ") },
      { id: "boss", to: "/boss", name: n("Boss Battles", "বস ব্যাটল") },
      { id: "bank", to: "/quiz/bank", name: n("Question Bank", "প্রশ্ন ব্যাংক") },
      { id: "mock", to: "/quiz", mode: "exam", name: n("Mock exam", "মক পরীক্ষা") },
      { id: "sessions", to: "/practice", name: n("Learning Sessions", "লার্নিং সেশন") },
      { id: "exam", to: "/exam-arena", name: brand("ExamArena") },
      { id: "plan", to: "/plan", name: n("Today's plan", "আজকের পরিকল্পনা") },
      { id: "focus", to: "/focus", name: n("Focus timer", "ফোকাস টাইমার") },
      { id: "reflect", to: "/reflect", name: n("Reflection", "প্রতিফলন") },
    ],
  },
  {
    id: "progress", to: "/progress", icon: "progress", label: n("Progress", "অগ্রগতি"),
    match: ["/progress", "/profile", "/leaderboard", "/mastery", "/achievements", "/missions", "/streak", "/stickers", "/trophies", "/wardrobe", "/path", "/history", "/revision", "/mistakes", "/insights", "/mirror"],
    items: [
      { id: "profile", to: "/profile", name: n("My profile", "আমার প্রোফাইল"), also: ["/profile/avatar"] },
      { id: "leaderboard", to: "/leaderboard", name: n("Leagues & leaderboard", "লীগ ও লিডারবোর্ড") },
      { id: "analytics", to: "/progress", name: brand("Learning Analytics"), also: ["/insights", "/mirror"] },
      { id: "weak", to: "/quiz", mode: "weakness", name: brand("Weak Spots") },
      { id: "replay", to: "/quiz", mode: "mistakes", name: brand("Mistake Replay") },
      { id: "mistakebook", to: "/quiz/mistake-book", name: n("Mistake Book", "ভুলের খাতা") },
      { id: "revision", to: "/revision", name: brand("SmartRevision") },
      { id: "horizon", to: "/path", name: brand("HorizonPath") },
      { id: "xp", to: "/achievements", name: brand("IntelliXP") },
      { id: "mastery", to: "/mastery", name: brand("MasteryEngine") },
      { id: "radar", to: "/mistakes", name: brand("Misconception Radar") },
      { id: "missions", to: "/missions", name: n("Missions", "মিশন") },
      { id: "streak", to: "/streak", name: n("Streak and freezes", "ধারা ও ফ্রিজ") },
      { id: "stickers", to: "/stickers", name: n("Sticker Book", "স্টিকার বই") },
      { id: "trophies", to: "/trophies", name: n("Trophies and records", "ট্রফি ও রেকর্ড") },
      { id: "wardrobe", to: "/wardrobe", name: n("Jolly's Wardrobe", "জলির আলমারি") },
      { id: "history", to: "/history", name: n("Learning history", "শেখার ইতিহাস") },
    ],
  },
  {
    id: "more", to: "/more", icon: "more", label: n("More", "আরও"),
    match: ["/more", "/twin", "/notes", "/summary", "/cards", "/saved", "/share", "/settings", "/account", "/help", "/admin", "/search"],
    items: [
      { id: "twin", to: "/twin", name: brand("Learning Twin") },
      { id: "notes", to: "/notes", name: brand("SmartNotes") },
      { id: "summary", to: "/summary", name: brand("IntelliSummary") },
      { id: "cards", to: "/cards", name: brand("MemoryCards") },
      { id: "saved", to: "/saved", name: n("Saved notes", "সংরক্ষিত নোট") },
      { id: "share", to: "/share", name: n("Teacher and parent access", "শিক্ষক ও অভিভাবকের প্রবেশ") },
      { id: "settings", to: "/settings", name: n("Settings", "সেটিংস") },
      { id: "account", to: "/account", name: n("Account", "অ্যাকাউন্ট") },
      { id: "help", to: "/help", name: n("Help & accessibility", "সাহায্য ও প্রবেশযোগ্যতা") },
      { id: "admin", to: "/admin", name: n("Content Studio", "কনটেন্ট স্টুডিও"), admin: true },
    ],
  },
];

const under = (path: string, p: string) => path === p || path.startsWith(p + "/");

/** The tool that owns this page, if any. A tool with a mode only matches when that mode is open. */
export function itemFor(path: string, mode: string | undefined): { section: NavSection; item: NavItem } | null {
  for (const s of SECTIONS) for (const it of s.items) if (it.mode && path === it.to && mode === it.mode) return { section: s, item: it };
  let best: { section: NavSection; item: NavItem; len: number } | null = null;
  for (const s of SECTIONS)
    for (const it of s.items) {
      if (it.mode) continue;
      for (const p of [it.to, ...(it.also ?? [])]) if (under(path, p) && (!best || p.length > best.len)) best = { section: s, item: it, len: p.length };
    }
  return best ? { section: best.section, item: best.item } : null;
}

export function sectionFor(path: string, mode: string | undefined): NavSection | null {
  const hit = itemFor(path, mode);
  if (hit) return hit.section;
  return SECTIONS.find((s) => s.match.some((m) => under(path, m))) ?? null;
}
