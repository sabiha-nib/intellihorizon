import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { call } from "../components/auth/messages";
import { FreezeSlots, FrozenFlame, IceCube } from "../components/universe/Freeze";
import { MascotSays } from "../components/universe/Mascot";
import { MonthCard } from "../components/universe/MonthBadge";
import { Frame } from "../components/universe/Shell";
import { CandyFlame } from "../components/universe/StreakPop";
import { Loading } from "../components/universe/ui";
import { getStreak } from "../lib/api/universe.functions";
import { requireAccount } from "../lib/guard";
import { monthlyChallenges } from "../lib/learning/monthly";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/streak")({
  beforeLoad: () => requireAccount("/streak"),
  head: () => ({ meta: [{ title: "Streak | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: StreakPage,
});

type Data = Extract<Awaited<ReturnType<typeof getStreak>>, { ok: true }>;

const SAYS = {
  start: [["No streak yet. One question today lights the flame. I'll bring marshmallows.", "এখনো ধারা নেই। আজ একটা প্রশ্নেই শিখা জ্বলবে। আমি মার্শম্যালো আনব।"]],
  waiting: [["The flame is waiting for today's learning. It's hungry, and it only eats questions.", "শিখাটা আজকের শেখার অপেক্ষায়। ওর খিদে পেয়েছে, আর ও শুধু প্রশ্ন খায়।"]],
  frozen: [["A freeze tucked your streak in yesterday. Learn today and it wakes up warm.", "গতকাল একটা ফ্রিজ তোমার ধারাকে কম্বল দিয়ে ঢেকে রেখেছিল। আজ শেখো, ও উষ্ণ হয়ে জেগে উঠবে।"]],
  done: [["Today's done and the flame is toasty. I'm warming my hands on it.", "আজকের কাজ শেষ, শিখাটা বেশ গরম। আমি হাত সেঁকছি।"], ["Streak fed. Freezes chilling. Everything is exactly where it should be.", "ধারা খেয়েছে। ফ্রিজ ঠান্ডা আছে। সব ঠিকঠাক।"]],
} as const;

const dayMs = 86_400_000;
const toT = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Duolingo-style streak screen in candy: the flame and count, the freeze slots, and a month calendar of the streak. */
function StreakPage() {
  const { tx, lang } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [month, setMonth] = useState<string | null>(null); // "YYYY-MM"
  useEffect(() => {
    void call(getStreak()).then((r) => {
      if (!r.ok) return;
      setD(r as Data);
      setMonth((r as Data).today.slice(0, 7));
    });
  }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  if (!d || !month) return <Frame><Loading label={tx("Loading", "লোড হচ্ছে")} /></Frame>;
  const s = d.streak;
  const yesterday = iso(toT(d.today) - dayMs);
  const frozenNow = !s.activeToday && s.current > 0 && d.frozen.includes(yesterday);
  const says = s.current === 0 && !s.activeToday ? SAYS.start : s.activeToday ? SAYS.done : frozenNow ? SAYS.frozen : SAYS.waiting;
  const toward = d.every - d.nextIn; // learning days done towards the next freeze
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-6">
        <section className={`ih-streak-hero ${frozenNow ? "is-frozen" : s.activeToday ? "is-lit" : "is-cold"}`} data-testid="streak-hero" data-current={s.current}>
          <div className="min-w-0">
            <p className="ih-streak-num tabular-nums" data-testid="streak-count">{N(s.current)}</p>
            <h1 className="ih-streak-label">{tx("day streak", "দিনের ধারা")}</h1>
            <p className="mt-2 text-[15px] font-semibold opacity-90">
              {s.activeToday
                ? tx("You've learned today. See you tomorrow!", "আজ শিখেছ। কাল দেখা হবে!")
                : frozenNow
                  ? tx("A freeze covered yesterday. Learn today to keep it going.", "গতকাল একটি ফ্রিজ কাজে লেগেছে। ধারা রাখতে আজ শেখো।")
                  : s.current > 0
                    ? tx("Learn today to extend your streak.", "ধারা বাড়াতে আজ শেখো।")
                    : tx("Learn today to start a streak.", "ধারা শুরু করতে আজ শেখো।")}
            </p>
            {s.best > 0 && <p className="mt-1 text-[13px] opacity-80">{tx(`Longest: ${s.best} ${s.best === 1 ? "day" : "days"}`, `সবচেয়ে লম্বা: ${N(s.best)} দিন`)}</p>}
          </div>
          <span className="ih-streak-flame" aria-hidden="true">{frozenNow ? <FrozenFlame size={132} /> : <CandyFlame size={132} lit={s.activeToday} />}</span>
        </section>

        {!s.activeToday && (
          <Link to="/practice" className="ih-cta flex h-12 w-full items-center justify-center text-[16px]" data-testid="streak-learn">
            {tx("Answer a question now", "এখনই একটি প্রশ্নের উত্তর দাও")}
          </Link>
        )}

        <section className="ih-freeze-card" aria-labelledby="fz-card-h" data-testid="freeze-card" data-held={d.held}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 id="fz-card-h" className="font-display text-[20px] font-bold">{tx("Streak Freeze", "ধারা-ফ্রিজ")}</h2>
              <p className="mt-1 text-[14px] font-semibold text-[#2f6fb8]" data-testid="freeze-held">{tx(`${d.held} of ${d.max} equipped`, `${N(d.max)}টির মধ্যে ${N(d.held)}টি তৈরি`)}</p>
            </div>
            <FreezeSlots held={d.held} max={d.max} size={60} />
          </div>
          <div className="mt-4">
            {d.held >= d.max ? (
              <p className="text-[14px] text-ink-mid" data-testid="freeze-next">{tx("Your slots are full. Use one before you can earn another.", "তোমার ঘর ভর্তি। আরেকটি পেতে আগে একটি ব্যবহার হতে হবে।")}</p>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2 text-[14px]">
                  <span className="font-semibold">{tx("Next freeze", "পরের ফ্রিজ")}</span>
                  <span className="tabular-nums text-ink-mid" data-testid="freeze-next">{tx(`${d.nextIn} more learning ${d.nextIn === 1 ? "day" : "days"}`, `আরও ${N(d.nextIn)} দিন শেখো`)}</span>
                </div>
                <div className="ih-freeze-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={d.every} aria-valuenow={toward} aria-label={tx("Progress to the next freeze", "পরের ফ্রিজের দিকে অগ্রগতি")}>
                  <span style={{ width: `${Math.round((toward / d.every) * 100)}%` }} />
                </div>
              </>
            )}
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [tx("Missed a day?", "একদিন বাদ পড়েছে?"), tx("A freeze covers it automatically. Your streak stays.", "ফ্রিজ নিজে থেকেই সেটা ঢেকে দেয়। ধারা থেকে যায়।")],
              [tx(`Earn one every ${d.every} days`, `প্রতি ${N(d.every)} দিনে একটি`), tx(`Each ${d.every} learning days in your streak adds a freeze. Hold up to ${d.max}.`, `ধারায় প্রতি ${N(d.every)} দিন শিখলে একটি ফ্রিজ। সর্বোচ্চ ${N(d.max)}টি রাখা যায়।`)],
              [tx("Never wasted", "কখনো নষ্ট হয় না"), tx("If you miss more days than you have freezes, they're kept for next time.", "ফ্রিজের চেয়ে বেশি দিন বাদ পড়লে সেগুলো পরের জন্য থেকে যায়।")],
            ].map(([h, t]) => (
              <li key={h} className="ih-freeze-tip">
                <b className="block text-[14px]">{h}</b>
                <span className="text-[13px] text-ink-mid">{t}</span>
              </li>
            ))}
          </ul>
        </section>

        <MascotSays lines={says} seed={s.current} size={64} mood={s.activeToday ? "cheer" : "happy"} />

        <MonthCard c={monthlyChallenges(d.days, d.today).current} />

        <StreakCalendar d={d} month={month} setMonth={setMonth} />

        {d.used.length > 0 && (
          <section aria-labelledby="fz-used-h" className="space-y-3" data-testid="freeze-history">
            <h2 id="fz-used-h" className="font-display text-[18px] font-bold">{tx("Days your freezes covered", "যে দিনগুলো ফ্রিজ ঢেকেছে")}</h2>
            <ul className="ih-pcard divide-y divide-line">
              {d.used.slice(0, 10).map((day) => (
                <li key={day} className="flex items-center gap-3 px-4 py-3 text-[14px]">
                  <IceCube size={28} />
                  <span>{new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Frame>
  );
}

function StreakCalendar({ d, month, setMonth }: { d: Data; month: string; setMonth: (m: string) => void }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const learned = useMemo(() => new Set(d.days), [d.days]);
  const frozen = useMemo(() => new Set(d.frozen.filter((x) => !learned.has(x))), [d.frozen, learned]);
  const kept = (day: string) => learned.has(day) || frozen.has(day);
  const [y, m] = month.split("-").map(Number);
  const first = Date.UTC(y, m - 1, 1);
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  // Weeks start on Saturday, as in Bangladesh.
  const offset = (new Date(first).getUTCDay() + 1) % 7;
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysIn }, (_, i) => iso(first + i * dayMs))];
  while (cells.length % 7) cells.push(null);
  const shift = (k: number) => {
    const t = new Date(Date.UTC(y, m - 1 + k, 1));
    setMonth(`${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const firstMonth = (d.days[0] ?? d.today).slice(0, 7);
  const thisMonth = d.today.slice(0, 7);
  const title = new Date(first).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const wk = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 3 + i)).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "narrow", timeZone: "UTC" }));
  const inMonth = cells.filter(Boolean) as string[];
  const learnedN = inMonth.filter((x) => learned.has(x)).length;
  const frozenN = inMonth.filter((x) => frozen.has(x)).length;
  return (
    <section className="ih-pcard p-5" aria-labelledby="cal-h" data-testid="streak-calendar" data-month={month}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="ih-scal-nav" onClick={() => shift(-1)} disabled={month <= firstMonth} aria-label={tx("Previous month", "আগের মাস")}>‹</button>
        <h2 id="cal-h" className="font-display text-[18px] font-bold">{title}</h2>
        <button type="button" className="ih-scal-nav" onClick={() => shift(1)} disabled={month >= thisMonth} aria-label={tx("Next month", "পরের মাস")}>›</button>
      </div>
      <p className="mt-1 text-center text-[13px] text-ink-mid">
        {tx(`${learnedN} learning ${learnedN === 1 ? "day" : "days"}${frozenN ? `, ${frozenN} frozen` : ""}`, `${N(learnedN)} দিন শেখা${frozenN ? `, ${N(frozenN)} দিন ফ্রিজ` : ""}`)}
      </p>
      <div className="ih-scal mt-4" role="grid" aria-label={title}>
        {wk.map((w, i) => <span key={i} className="ih-scal-wk" aria-hidden="true">{w}</span>)}
        {cells.map((day, i) => {
          if (!day) return <span key={i} aria-hidden="true" />;
          const state = learned.has(day) ? "learned" : frozen.has(day) ? "frozen" : "none";
          const col = i % 7;
          // The band joins kept days in a row, like a streak chain (not across week rows).
          const joinL = state !== "none" && col > 0 && kept(iso(toT(day) - dayMs));
          const joinR = state !== "none" && col < 6 && kept(iso(toT(day) + dayMs)) && iso(toT(day) + dayMs) <= d.today;
          const label = `${new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}: ${state === "learned" ? tx("learned", "শিখেছ") : state === "frozen" ? tx("streak freeze", "ধারা-ফ্রিজ") : tx("no learning", "শেখা হয়নি")}`;
          return (
            <span key={day} role="gridcell" aria-label={label} className={`ih-scal-day is-${state} ${day === d.today ? "is-today" : ""} ${day > d.today ? "is-future" : ""} ${joinL ? "join-l" : ""} ${joinR ? "join-r" : ""}`} data-day={day} data-state={state}>
              <span className="ih-scal-dot">{state === "frozen" ? <IceCube size={22} /> : N(Number(day.slice(8)))}</span>
            </span>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap justify-center gap-4 text-[13px] text-ink-mid">
        <li className="flex items-center gap-1.5"><span className="ih-scal-key is-learned" aria-hidden="true" />{tx("Learned", "শিখেছ")}</li>
        <li className="flex items-center gap-1.5"><span className="ih-scal-key is-frozen" aria-hidden="true" />{tx("Streak freeze", "ধারা-ফ্রিজ")}</li>
      </ul>
    </section>
  );
}
