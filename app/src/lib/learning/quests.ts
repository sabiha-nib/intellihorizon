/**
 * Weekly Quests: four bigger goals for each Bangladesh week (Saturday to Friday), counted from real activity.
 *
 * - Every week has two fixed quests (learn on 4 days, answer 30 questions) and two that rotate, picked from the
 *   rest by the week's date, so everyone in a week shares the same board. Quests for features a student can't
 *   use yet (no multiple-choice questions for Candy Rush, no chapter big enough for a boss) are left out.
 * - Progress is recomputed from attempts, XP, sessions and rounds each time, so nothing is stored or claimable.
 * - Finishing all four opens that week's chest and earns a crown; past weeks' crowns are counted the same way.
 */
import type { L } from "../../content/types";

export type QuestMetric = "days" | "answers" | "correct" | "xp" | "sessions" | "rush" | "rush10" | "boss";
export type QuestDef = { id: QuestMetric; target: number; title: L; to: string; needs?: "rush" | "boss" };

export const QUESTS: Record<QuestMetric, QuestDef> = {
  days: { id: "days", target: 4, title: { en: "Learn on 4 different days", bn: "৪টি আলাদা দিনে শেখো" }, to: "/practice" },
  answers: { id: "answers", target: 30, title: { en: "Answer 30 checked questions", bn: "৩০টি যাচাই করা প্রশ্নের উত্তর দাও" }, to: "/quiz" },
  correct: { id: "correct", target: 20, title: { en: "Get 20 answers right", bn: "২০টি সঠিক উত্তর দাও" }, to: "/quiz" },
  xp: { id: "xp", target: 120, title: { en: "Earn 120 XP", bn: "১২০ XP অর্জন করো" }, to: "/practice" },
  sessions: { id: "sessions", target: 2, title: { en: "Finish 2 Learning Sessions", bn: "২টি লার্নিং সেশন শেষ করো" }, to: "/practice" },
  rush: { id: "rush", target: 3, title: { en: "Play 3 Candy Rush rounds", bn: "৩টি ক্যান্ডি রাশ রাউন্ড খেলো" }, to: "/rush", needs: "rush" },
  rush10: { id: "rush10", target: 1, title: { en: "Score 10 in one Candy Rush", bn: "একটি ক্যান্ডি রাশে ১০ পাও" }, to: "/rush", needs: "rush" },
  boss: { id: "boss", target: 1, title: { en: "Defeat a boss", bn: "একটি বস হারাও" }, to: "/boss", needs: "boss" },
};
const FIXED: QuestMetric[] = ["days", "answers"];
const ROTATING: QuestMetric[] = ["correct", "xp", "sessions", "rush", "rush10", "boss"];

const DAY = 86_400_000;
export const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** The Saturday that starts the week holding `day`. */
export function weekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  return shiftDay(day, -((dow + 1) % 7));
}

/** This week's four quests. */
export function questsFor(week: string, avail: { rush: boolean; boss: boolean }): QuestDef[] {
  const pool = ROTATING.filter((m) => !QUESTS[m].needs || avail[QUESTS[m].needs!]);
  const n = Math.round(Date.parse(`${week}T00:00:00Z`) / (7 * DAY));
  const a = pool[((n % pool.length) + pool.length) % pool.length];
  const rest = pool.filter((m) => m !== a);
  const b = rest[(((n * 3 + 1) % rest.length) + rest.length) % rest.length];
  return [...FIXED, a, b].map((m) => QUESTS[m]);
}

export type DayCounts = { day: string; answers?: number; correct?: number; xp?: number; sessions?: number; rush?: number; rushBest?: number; boss?: number };

/** Totals for the seven days starting at `week`. */
export function weekTotals(rows: DayCounts[], week: string): Record<QuestMetric, number> {
  const end = shiftDay(week, 6);
  const t: Record<QuestMetric, number> = { days: 0, answers: 0, correct: 0, xp: 0, sessions: 0, rush: 0, rush10: 0, boss: 0 };
  const learned = new Set<string>();
  for (const r of rows) {
    if (r.day < week || r.day > end) continue;
    t.answers += r.answers ?? 0;
    t.correct += r.correct ?? 0;
    t.xp += r.xp ?? 0;
    t.sessions += r.sessions ?? 0;
    t.rush += r.rush ?? 0;
    t.boss += r.boss ?? 0;
    if ((r.rushBest ?? 0) >= 10) t.rush10++;
    if ((r.answers ?? 0) > 0 || (r.xp ?? 0) > 0 || (r.sessions ?? 0) > 0) learned.add(r.day);
  }
  t.days = learned.size;
  return t;
}

/** A week's board: each quest's progress, and whether all are done. */
export function questBoard(rows: DayCounts[], week: string, avail: { rush: boolean; boss: boolean }) {
  const totals = weekTotals(rows, week);
  const quests = questsFor(week, avail).map((q) => ({ ...q, value: Math.min(totals[q.id], q.target), done: totals[q.id] >= q.target }));
  return { week, quests, done: quests.filter((q) => q.done).length, complete: quests.every((q) => q.done) };
}

/** This week's board with days left, and the crowns of the `weeks` weeks before it (oldest first). */
export function weeklyQuests(rows: DayCounts[], today: string, avail: { rush: boolean; boss: boolean }, weeks = 8) {
  const week = weekStart(today);
  const now = questBoard(rows, week, avail);
  const past = Array.from({ length: weeks }, (_, i) => shiftDay(week, -7 * (weeks - i))).map((w) => {
    const b = questBoard(rows, w, avail);
    return { week: w, complete: b.complete, done: b.done };
  });
  const daysLeft = Math.round((Date.parse(`${shiftDay(week, 6)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) + 1;
  return { ...now, daysLeft, past, crowns: past.filter((p) => p.complete).length + (now.complete ? 1 : 0) };
}
