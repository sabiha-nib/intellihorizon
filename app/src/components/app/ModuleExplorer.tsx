// Every student-facing IntelliHorizon tool, in the four sections the app's navigation uses. Each row is a link to a
// route that exists and works; nothing here is decorative.
import { Link } from "@tanstack/react-router";

import { Icon, type IconName } from "../universe/icons";
import { useLearner } from "../../lib/store";
import type { L } from "../../content/types";

type Item = { id: string; to: string; search?: Record<string, string>; icon: IconName; name: string; blurb: L };
type Group = { id: string; title: L; items: Item[] };

export const EXPLORER: Group[] = [
  {
    id: "learn", title: { en: "Learn", bn: "শেখো" },
    items: [
      { id: "library", to: "/learn", icon: "book", name: "Learning Library", blurb: { en: "Your subjects, book by book, chapter by chapter", bn: "তোমার বিষয়গুলো, বই ও অধ্যায় ধরে" } },
      { id: "tutor", to: "/tutor", icon: "tutor", name: "IntelliTutor", blurb: { en: "Ask anything; answers come from your book, with page references", bn: "যেকোনো প্রশ্ন করো; উত্তর আসে তোমার বই থেকে, পৃষ্ঠাসহ" } },
      { id: "map", to: "/knowledge-map", icon: "map", name: "KnowledgeMap", blurb: { en: "Your chapters, book by book, coloured by what your answers show", bn: "বই ধরে তোমার অধ্যায়, উত্তরের প্রমাণ অনুযায়ী রঙে" } },
      { id: "formulas", to: "/formulas", icon: "pen", name: "FormulaVault", blurb: { en: "Maths and science formulas by class and chapter", bn: "শ্রেণি ও অধ্যায় ধরে গণিত ও বিজ্ঞানের সূত্র" } },
    ],
  },
  {
    id: "practise", title: { en: "Practice", bn: "অনুশীলন" },
    items: [
      { id: "quiz", to: "/quiz", icon: "practice", name: "IntelliQuiz", blurb: { en: "Quick quizzes, chapter and topic practice", bn: "দ্রুত কুইজ, অধ্যায় ও টপিক অনুশীলন" } },
      { id: "daily", to: "/quiz", search: { mode: "daily" }, icon: "sun", name: "DailyHorizon", blurb: { en: "Today's Daily Five, picked for you", bn: "আজকের ডেইলি ফাইভ, তোমার জন্য বাছাই" } },
      { id: "bank", to: "/quiz/bank", icon: "book", name: "Question Bank", blurb: { en: "Every checked question for your class, with its source", bn: "তোমার শ্রেণির প্রতিটি যাচাই করা প্রশ্ন, উৎসসহ" } },
      { id: "mock", to: "/quiz", search: { mode: "exam" }, icon: "shield", name: "Mock exam", blurb: { en: "Pick chapters, count and time; checked when you submit", bn: "অধ্যায়, সংখ্যা ও সময় বাছো; জমা দিলে মেলানো" } },
      { id: "exam", to: "/exam-arena", icon: "shield", name: "ExamArena", blurb: { en: "Chapter readiness, then a timed exam", bn: "অধ্যায়ের প্রস্তুতি, তারপর সময় ধরে পরীক্ষা" } },
      { id: "cq", to: "/model-test", icon: "pen", name: "Creative-question model test", blurb: { en: "Board-format সৃজনশীল papers, self-marked against reviewed marking schemes", bn: "বোর্ডের ধাঁচে সৃজনশীল প্রশ্নপত্র, যাচাই করা নম্বর-নির্দেশনায় নিজে নম্বর" } },
      { id: "explain", to: "/practice", icon: "spark", name: "Explain It Back", blurb: { en: "Explain a chapter in your words inside a Learning Session", bn: "লার্নিং সেশনে নিজের ভাষায় অধ্যায় বোঝাও" } },
      { id: "reflect", to: "/reflect", icon: "sun", name: "Reflection", blurb: { en: "What you learned and what to revisit", bn: "কী শিখলে, কী আবার দেখবে" } },
    ],
  },
  {
    id: "progress", title: { en: "Progress", bn: "অগ্রগতি" },
    items: [
      { id: "analytics", to: "/progress", icon: "progress", name: "Learning Analytics", blurb: { en: "Activity, accuracy and your level over time", bn: "সময়ের সঙ্গে কাজ, নির্ভুলতা ও লেভেল" } },
      { id: "weak", to: "/quiz", search: { mode: "weakness" }, icon: "radar", name: "Weak Spots", blurb: { en: "Practice aimed at what your answers show is weakest", bn: "যেখানে তুমি সবচেয়ে দুর্বল, সেখানে অনুশীলন" } },
      { id: "replay", to: "/quiz", search: { mode: "mistakes" }, icon: "revision", name: "Mistake Replay", blurb: { en: "Try again the questions you last got wrong", bn: "শেষবার ভুল হওয়া প্রশ্ন আবার করো" } },
      { id: "mistakebook", to: "/quiz/mistake-book", icon: "saved", name: "Mistake Book", blurb: { en: "Every mistake with its history, until it's steady", bn: "প্রতিটি ভুল ইতিহাসসহ, পোক্ত না হওয়া পর্যন্ত" } },
      { id: "revision", to: "/revision", icon: "revision", name: "SmartRevision", blurb: { en: "Questions due back today, spaced for memory", bn: "আজ ফিরে আসা প্রশ্ন, মনে রাখার জন্য" } },
      { id: "horizon", to: "/path", icon: "map", name: "HorizonPath", blurb: { en: "Where you've been and what's next", bn: "কোথায় ছিলে, এরপর কী" } },
      { id: "xp", to: "/achievements", icon: "achievements", name: "IntelliXP", blurb: { en: "XP, levels and achievements you've earned", bn: "অর্জিত এক্সপি, লেভেল ও অর্জন" } },
      { id: "mastery", to: "/mastery", icon: "evidence", name: "MasteryEngine", blurb: { en: "What your answers actually show, topic by topic", bn: "তোমার উত্তর আসলে কী দেখায়, টপিক ধরে" } },
      { id: "radar", to: "/mistakes", icon: "radar", name: "Misconception Radar", blurb: { en: "Patterns in your mistakes, and how to fix them", bn: "ভুলের ধরন, আর কীভাবে ঠিক করবে" } },
      { id: "plan", to: "/plan", icon: "plan", name: "Study Plan", blurb: { en: "Your goals and a seven-day plan from your own record", bn: "তোমার লক্ষ্য ও নিজের রেকর্ড থেকে সাত দিনের পরিকল্পনা" } },
      { id: "leaderboard", to: "/leaderboard", icon: "achievements", name: "Weekly Leaderboard", blurb: { en: "Optional and private: an alias and learning XP only", bn: "ইচ্ছাধীন ও গোপন: শুধু বানানো নাম ও শেখার XP" } },
    ],
  },
  {
    id: "more", title: { en: "More", bn: "আরও" },
    items: [
      { id: "twin", to: "/twin", icon: "radar", name: "Learning Twin", blurb: { en: "What the evidence says about each topic", bn: "প্রতিটি টপিক নিয়ে প্রমাণ কী বলে" } },
      { id: "persona", to: "/tutor", search: { settings: "1" }, icon: "tutor", name: "PersonaShift", blurb: { en: "Choose how IntelliTutor teaches you: mentor, guide, challenger, simplifier or exam coach", bn: "ইন্টেলিটিউটর কীভাবে শেখাবে বেছে নাও: মেন্টর, গাইড, চ্যালেঞ্জার, সহজকারী বা পরীক্ষা কোচ" } },
      { id: "desk", to: "/tutor", icon: "download", name: "Multimodal Desk", blurb: { en: "Ask IntelliTutor with a homework photo or your voice", bn: "হোমওয়ার্কের ছবি বা কণ্ঠ দিয়ে প্রশ্ন করো" } },
      { id: "notes", to: "/notes", icon: "pen", name: "SmartNotes", blurb: { en: "Private notes tied to chapters", bn: "অধ্যায়ভিত্তিক নিজের নোট" } },
      { id: "summary", to: "/summary", icon: "book", name: "IntelliSummary", blurb: { en: "Chapter summaries in the book's own sentences", bn: "বইয়ের নিজের বাক্যে অধ্যায়ের সারাংশ" } },
      { id: "cards", to: "/cards", icon: "layers", name: "MemoryCards", blurb: { en: "Flashcards from your book's definitions", bn: "বইয়ের সংজ্ঞা থেকে ফ্ল্যাশকার্ড" } },
    ],
  },
];

export function ModuleExplorer() {
  const { t, tx } = useLearner();
  return (
    <section aria-labelledby="explore-h" data-testid="module-explorer">
      <h2 id="explore-h" className="sr-only">{tx("Learning tools by section", "অংশ অনুযায়ী শেখার টুল")}</h2>
      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
        {EXPLORER.map((g) => (
          <div key={g.id} data-group={g.id} className="min-w-0">
            <h3 className="mb-3 font-display text-[13px] font-bold uppercase tracking-[0.14em] text-ink-low">{t(g.title)}</h3>
            <ul className="overflow-hidden rounded-[16px] border border-line bg-sheet">
              {g.items.map((m) => (
                <li key={m.id} className="border-t border-line first:border-t-0">
                  <Link
                    to={m.to as "/"}
                    search={m.search as never}
                    data-module={m.id}
                    className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-lilac"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-lilac text-ink-mid transition-colors group-hover:text-[#f9a8d4]"><Icon name={m.icon} size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-tight text-ink">{m.name}</span>
                      <span className="mt-0.5 block truncate text-[13px] text-ink-low">{t(m.blurb)}</span>
                    </span>
                    <Icon name="arrow" size={15} className="shrink-0 text-ink-low transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
