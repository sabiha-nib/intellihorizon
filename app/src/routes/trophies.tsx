import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";

import { call } from "../components/auth/messages";
import { Confetti } from "../components/universe/Confetti";
import { MascotSays } from "../components/universe/Mascot";
import { MonthBadge, monthName } from "../components/universe/MonthBadge";
import { SubjectPic } from "../components/universe/ModulePics";
import { Frame } from "../components/universe/Shell";
import { Loading, PageTitle } from "../components/universe/ui";
import { getCatalog } from "../lib/api/learning.functions";
import { bossHome, getQuests, rushStats } from "../lib/api/quiz.functions";
import { getRecords, getStreak } from "../lib/api/universe.functions";
import { MONTH_GOAL, monthlyChallenges } from "../lib/learning/monthly";
import { requireAccount } from "../lib/guard";
import { ACCURACY_MIN, beatenRecords, nextTier, RECORD_KEYS, trophyTier, type Records, type Tier } from "../lib/learning/trophies";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/trophies")({
  beforeLoad: () => requireAccount("/trophies"),
  head: () => ({ meta: [{ title: "Trophies and records | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Trophies,
});

type Cat = Extract<Awaited<ReturnType<typeof getCatalog>>, { ok: true }>;
type Rec = Extract<Awaited<ReturnType<typeof getRecords>>, { ok: true }>;

const TIER: Record<Tier, { cup: [string, string, string]; en: string; bn: string }> = {
  none: { cup: ["#ffffff", "#ece5ff", "#c2b0ff"], en: "Not yet", bn: "এখনো নয়" },
  bronze: { cup: ["#ffe3d1", "#ffb48f", "#d9805a"], en: "Bronze", bn: "ব্রোঞ্জ" },
  silver: { cup: ["#ffffff", "#dfe6f5", "#9aa8c7"], en: "Silver", bn: "রুপা" },
  gold: { cup: ["#fff4c2", "#ffd45c", "#d99a1c"], en: "Gold", bn: "সোনা" },
};

/** A candy trophy cup: glossy bowl, two handles, a striped stem. A dashed ghost cup when not yet earned. */
function Trophy({ tier, size = 96 }: { tier: Tier; size?: number }) {
  const id = useId().replace(/:/g, "");
  const [a, b, c] = TIER[tier].cup;
  const ghost = tier === "none";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`ih-trophy ${ghost ? "is-ghost" : ""}`}>
      <defs><linearGradient id={`t${id}`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.6" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs>
      <path d="M28 22c-12 0-16 8-14 15s9 12 18 12M72 22c12 0 16 8 14 15s-9 12-18 12" fill="none" stroke={ghost ? "#c2b0ff" : c} strokeWidth="6" strokeLinecap="round" strokeDasharray={ghost ? "4 5" : undefined} />
      <path d="M26 14h48v18c0 16-11 28-24 28S26 48 26 32z" fill={ghost ? "#ffffff" : `url(#t${id})`} stroke={ghost ? "#c2b0ff" : "#ffffff"} strokeWidth="3" strokeDasharray={ghost ? "5 5" : undefined} />
      <rect x="44" y="60" width="12" height="14" fill={ghost ? "#ece5ff" : b} />
      {!ghost && <path d="M44 63l12 4M44 69l12 4" stroke="#ffffff" strokeWidth="2.5" />}
      <rect x="30" y="74" width="40" height="12" rx="5" fill={ghost ? "#ece5ff" : "#ff9ccb"} stroke="#ffffff" strokeWidth="3" />
      {!ghost && <path d="M34 22c3-4 7-6 12-6" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.85" />}
      {tier === "gold" && <path d="M50 26l3.5 7 7.5 1-5.5 5 1.5 7.5L50 43l-7 3.5 1.5-7.5-5.5-5 7.5-1z" fill="#ffffff" />}
    </svg>
  );
}

const SNAP = (uid: string) => `ih-records-seen-v1:${uid}`;

function Trophies() {
  const { tx, t, lang, account } = useLearner();
  const [cat, setCat] = useState<Cat | null>(null);
  const [rec, setRec] = useState<Rec | null>(null);
  const [beaten, setBeaten] = useState<string[]>([]);
  const [months, setMonths] = useState<ReturnType<typeof monthlyChallenges> | null>(null);
  const [rush, setRush] = useState<{ best: number; plays: number } | null>(null);
  const [bosses, setBosses] = useState<{ defeated: number; total: number; stars: number } | null>(null);
  const [crowns, setCrowns] = useState<{ crowns: number; done: number } | null>(null);
  useEffect(() => {
    void call(getStreak()).then((r) => r.ok && setMonths(monthlyChallenges(r.days, r.today)));
    void call(rushStats()).then((r) => r.ok && setRush({ best: r.best, plays: r.plays }));
    void call(getQuests()).then((r) => r.ok && setCrowns({ crowns: r.crowns, done: r.done }));
    void call(bossHome()).then((r) => r.ok && setBosses({ defeated: r.defeated, total: r.bosses.length, stars: r.bosses.reduce((a, b) => a + b.stars, 0) }));
    void call(getCatalog({ data: { grade: null, medium: null } })).then((r) => r.ok && setCat(r as Cat));
    void call(getRecords()).then((r) => {
      if (!r.ok || !account) return;
      setRec(r as Rec);
      try {
        const prev = JSON.parse(localStorage.getItem(SNAP(account.username)) ?? "null") as Records | null;
        setBeaten(beatenRecords(prev, r.records));
        localStorage.setItem(SNAP(account.username), JSON.stringify(r.records));
      } catch { /* storage blocked: no NEW ribbons */ }
    });
  }, [account]);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const dayLabel = (d: string | null) => d ? new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
  const shelf = cat ? cat.subjects.map((s) => {
    const total = s.books.reduce((a, b) => a + Number(b.chapters ?? 0), 0);
    const done = cat.completed?.[s.id] ?? 0;
    return { s, total, done, tier: trophyTier(done, total), next: nextTier(done, total) };
  }).filter((x) => x.total > 0) : [];
  const earned = shelf.filter((x) => x.tier !== "none").length;
  const REC: Record<(typeof RECORD_KEYS)[number], { en: string; bn: string; unit: (n: number) => string; when?: string | null; hint: [string, string] }> = rec ? {
    bestXpDay: { en: "Most XP in a day", bn: "এক দিনে সবচেয়ে বেশি XP", unit: (n) => `${N(n)} XP`, when: rec.when.bestXpDay, hint: ["Earn XP from first right answers and finished sessions.", "প্রথম সঠিক উত্তর আর শেষ করা সেশন থেকে XP পাও।"] },
    mostAnswersDay: { en: "Most answers in a day", bn: "এক দিনে সবচেয়ে বেশি উত্তর", unit: (n) => tx(`${n} answers`, `${N(n)}টি উত্তর`), when: rec.when.mostAnswersDay, hint: ["Answer checked questions to set this one.", "যাচাই করা প্রশ্নের উত্তর দিয়ে এটা গড়ো।"] },
    bestStreak: { en: "Longest streak", bn: "সবচেয়ে লম্বা ধারা", unit: (n) => tx(n === 1 ? "1 day" : `${n} days`, `${N(n)} দিন`), hint: ["Learn on two days in a row to start one.", "পরপর দুই দিন শিখলে শুরু হবে।"] },
    bestAccuracy: { en: "Best day's accuracy", bn: "সেরা দিনের নির্ভুলতা", unit: (n) => `${N(n)}%`, hint: [`Counts days with at least ${ACCURACY_MIN} answers.`, `অন্তত ${N(ACCURACY_MIN)}টি উত্তরের দিন গণ্য হয়।`] },
  } : ({} as never);
  return (
    <Frame>
      <div className="mx-auto max-w-4xl space-y-8">
        <PageTitle icon="xp" title={tx("Trophies and records", "ট্রফি ও রেকর্ড")} sub={tx("A candy trophy for every subject you work through, and your personal bests. All of it comes from chapters you really completed and answers you really gave.", "যে বিষয়ে এগোও তার জন্য একটা ক্যান্ডি ট্রফি, আর তোমার নিজের সেরা রেকর্ড। সবই আসে সত্যিই সম্পন্ন করা অধ্যায় আর দেওয়া উত্তর থেকে।")} />
        {!cat || !rec ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : (
          <>
            {beaten.length > 0 && (
              <section className="ih-pcard ih-record-party relative overflow-hidden p-5" data-testid="new-record">
                <Confetti />
                <MascotSays lines={[["NEW RECORD! I'm writing it in my diary. In glitter pen.", "নতুন রেকর্ড! আমি ডায়েরিতে লিখে রাখছি। চকচকে কলমে।"], ["You beat your own best. That's the only competition that really counts.", "নিজের সেরাকে হারিয়েছ। আসল প্রতিযোগিতা তো এটাই।"]]} seed={beaten.length} mood="cheer" size={72} />
              </section>
            )}

            <section aria-labelledby="sh-h" className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="sh-h" className="font-display text-[20px] font-bold">{tx("Trophy Shelf", "ট্রফির তাক")}</h2>
                <p className="text-[14px] text-ink-mid">{tx(`${earned} of ${shelf.length} subjects with a trophy`, `${N(shelf.length)}টি বিষয়ের ${N(earned)}টিতে ট্রফি`)}</p>
              </div>
              <ul className="ih-shelf" data-testid="trophy-shelf">
                {shelf.map(({ s, total, done, tier, next }) => (
                  <li key={s.id} className={`ih-shelf-item is-${tier}`} data-subject={s.id} data-tier={tier}>
                    <Trophy tier={tier} />
                    <span className="ih-shelf-subject"><SubjectPic id={s.id} size={22} />{t(s.label)}</span>
                    <span className="ih-shelf-tier">{tx(TIER[tier].en, TIER[tier].bn)} · {tx(`${done}/${total}`, `${N(done)}/${N(total)}`)}</span>
                    <span className="ih-shelf-next">
                      {next ? tx(`${next.chapters} more for ${TIER[next.tier].en.toLowerCase()}`, `${TIER[next.tier].bn}-এর জন্য আরও ${N(next.chapters)}টি`) : tx("Every chapter complete!", "সব অধ্যায় সম্পন্ন!")}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[14px] text-ink-mid">
                {tx("Bronze for your first completed chapter, silver at half the subject, gold for all of it.", "প্রথম সম্পন্ন অধ্যায়ে ব্রোঞ্জ, অর্ধেক বিষয়ে রুপা, পুরোটায় সোনা।")}{" "}
                <Link to="/learn" className="font-semibold text-pink-text underline-offset-4 hover:underline">{tx("Go to the library", "লাইব্রেরিতে যাও")}</Link>
              </p>
            </section>

            <section aria-labelledby="rc-h" className="space-y-3">
              <h2 id="rc-h" className="font-display text-[20px] font-bold">{tx("Hall of Records", "রেকর্ডের ঘর")}</h2>
              <ul className="grid gap-3 sm:grid-cols-2" data-testid="records">
                {RECORD_KEYS.map((k, i) => {
                  const v = rec.records[k];
                  const r = REC[k];
                  const isNew = beaten.includes(k);
                  return (
                    <li key={k} className={`ih-pcard ih-record ih-record--${i}`} data-record={k} data-value={v} data-new={isNew ? "1" : "0"}>
                      {isNew && <span className="ih-record-new">{tx("New!", "নতুন!")}</span>}
                      <span className="text-[13px] font-semibold text-ink-mid">{tx(r.en, r.bn)}</span>
                      <span className="font-display text-[26px] font-bold tabular-nums">{v > 0 ? r.unit(v) : "—"}</span>
                      <span className="text-[12px] text-ink-low">{v > 0 ? (r.when ? dayLabel(r.when) : "") : tx(r.hint[0], r.hint[1])}</span>
                    </li>
                  );
                })}
              </ul>
              {rush && (
                <Link to="/rush" className="ih-pcard ih-rush-record" data-testid="rush-record">
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink-mid">{tx("Candy Rush best", "ক্যান্ডি রাশের সেরা")}</span>
                    <span className="font-display text-[26px] font-bold tabular-nums">{rush.plays ? tx(`${rush.best} right`, `${N(rush.best)}টি সঠিক`) : "—"}</span>
                    <span className="block text-[12px] text-ink-low">{rush.plays ? tx(`in 60 seconds, from ${rush.plays} rounds`, `৬০ সেকেন্ডে, ${N(rush.plays)}টি রাউন্ড থেকে`) : tx("Play a 60-second round to set it.", "৬০ সেকেন্ডের একটি রাউন্ড খেলে এটা গড়ো।")}</span>
                  </span>
                  <span className="ih-rush-record-go">{tx("Play", "খেলো")}</span>
                </Link>
              )}
              {bosses && bosses.total > 0 && (
                <Link to="/boss" className="ih-pcard ih-rush-record" data-testid="boss-record">
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink-mid">{tx("Bosses defeated", "হারানো বস")}</span>
                    <span className="font-display text-[26px] font-bold tabular-nums">{tx(`${bosses.defeated} of ${bosses.total}`, `${N(bosses.total)}টির ${N(bosses.defeated)}টি`)}</span>
                    <span className="block text-[12px] text-ink-low">{tx(`${bosses.stars} of ${bosses.total * 3} stars`, `${N(bosses.total * 3)}টির মধ্যে ${N(bosses.stars)} তারা`)}</span>
                  </span>
                  <span className="ih-rush-record-go">{tx("Fight", "লড়ো")}</span>
                </Link>
              )}
              {crowns && (
                <Link to="/missions" className="ih-pcard ih-rush-record" data-testid="crown-record">
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink-mid">{tx("Quest crowns", "কোয়েস্টের মুকুট")}</span>
                    <span className="font-display text-[26px] font-bold tabular-nums">{tx(`${crowns.crowns} in 9 weeks`, `৯ সপ্তাহে ${N(crowns.crowns)}টি`)}</span>
                    <span className="block text-[12px] text-ink-low">{tx(`This week: ${crowns.done} of 4 quests`, `এ সপ্তাহে: ৪টির ${N(crowns.done)}টি কোয়েস্ট`)}</span>
                  </span>
                  <span className="ih-rush-record-go">{tx("Quests", "কোয়েস্ট")}</span>
                </Link>
              )}
            </section>

            {months && (
              <section aria-labelledby="mb-h" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="mb-h" className="font-display text-[20px] font-bold">{tx("Month badges", "মাসের ব্যাজ")}</h2>
                  <p className="text-[14px] text-ink-mid">{tx(`${months.earnedCount} won`, `${N(months.earnedCount)}টি জিতেছ`)}</p>
                </div>
                <ul className="ih-month-shelf" data-testid="month-badges">
                  {months.collection.map((c) => (
                    <li key={c.month} data-month={c.month} data-earned={c.earned ? "1" : "0"}>
                      <MonthBadge c={c} size={76} />
                      <span className="text-[13px] font-semibold">{monthName(c.month, lang)}</span>
                      <span className="text-[12px] tabular-nums text-ink-low">{tx(`${Math.min(c.done, c.goal)} / ${c.goal} days`, `${N(Math.min(c.done, c.goal))} / ${N(c.goal)} দিন`)}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[14px] text-ink-mid">
                  {tx(`Learn on ${MONTH_GOAL} different days in a month to win its badge. Every month has its own flavour.`, `একটি মাসে ${N(MONTH_GOAL)}টি আলাদা দিনে শিখলে সেই মাসের ব্যাজ জিতবে। প্রতি মাসের আলাদা স্বাদ।`)}{" "}
                  <Link to="/streak" className="font-semibold text-pink-text underline-offset-4 hover:underline">{tx("See this month", "এ মাস দেখো")}</Link>
                </p>
              </section>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
