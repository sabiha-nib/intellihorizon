import { useId } from "react";

import { useLearner } from "../../lib/store";
import { MONTH_GOAL, type MonthChallenge } from "../../lib/learning/monthly";

/** Twelve candy flavours, one per month: [light, deep]. */
const FLAVOUR: [string, string][] = [
  ["#a9dcff", "#4f9fe6"], ["#ffb8da", "#ff7aa8"], ["#a8ecc8", "#4fb985"], ["#ffe08a", "#f2a93b"],
  ["#cdbfff", "#8a74e8"], ["#ffc3a6", "#f0805a"], ["#9ccfff", "#5a9fe0"], ["#ffd1e6", "#e0619c"],
  ["#8fdcb5", "#4fb38a"], ["#ffe07a", "#e8b23a"], ["#c2b0ff", "#8c74e0"], ["#ffb48f", "#e9825a"],
];

export const monthName = (month: string, lang: string, style: "long" | "short" = "long") =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" });

/** A scalloped candy badge for one month. Locked months are a pale outline with a progress ring. */
export function MonthBadge({ c, size = 72 }: { c: MonthChallenge; size?: number }) {
  const { lang } = useLearner();
  const id = useId().replace(/:/g, "");
  const [lo, hi] = FLAVOUR[(Number(c.month.slice(5, 7)) - 1) % 12];
  const r = 40;
  const scallop = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return `${50 + Math.cos(a) * 41},${50 + Math.sin(a) * 41}`;
  });
  const frac = Math.min(1, c.done / c.goal);
  const circ = 2 * Math.PI * 34;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`ih-month-badge ${c.earned ? "is-earned" : "is-locked"}`}>
      <defs>
        <linearGradient id={`mb${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lo} /><stop offset="1" stopColor={hi} /></linearGradient>
      </defs>
      {c.earned ? (
        <>
          {scallop.map((p, i) => <circle key={i} cx={p.split(",")[0]} cy={p.split(",")[1]} r="9" fill={`url(#mb${id})`} />)}
          <circle cx="50" cy="50" r={r} fill={`url(#mb${id})`} stroke="#ffffff" strokeWidth="4" />
          <circle cx="50" cy="50" r="30" fill="#ffffff" opacity="0.28" />
          <path d="M28 36q8-12 22-13" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />
          <text x="50" y="58" textAnchor="middle" fontSize="22" fontWeight="800" fill="#ffffff" fontFamily="inherit">{monthName(c.month, lang, "short")}</text>
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r={r} fill="#fbf8ff" stroke="#dfe6f5" strokeWidth="4" strokeDasharray="6 6" />
          <circle cx="50" cy="50" r="34" fill="none" stroke="#dfe6f5" strokeWidth="6" />
          {frac > 0 && <circle cx="50" cy="50" r="34" fill="none" stroke={hi} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${circ * frac} ${circ}`} transform="rotate(-90 50 50)" />}
          <text x="50" y="57" textAnchor="middle" fontSize="20" fontWeight="800" fill="#9aa8c7" fontFamily="inherit">{monthName(c.month, lang, "short")}</text>
        </>
      )}
    </svg>
  );
}

/** This month's challenge as a card: the badge, days so far, days left, and an honest line when it can't be won. */
export function MonthCard({ c }: { c: MonthChallenge & { daysLeft: number; reachable: boolean } }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const need = Math.max(0, c.goal - c.done);
  return (
    <section className={`ih-month-card ${c.earned ? "is-earned" : ""}`} aria-labelledby="month-h" data-testid="month-card" data-done={c.done} data-earned={c.earned ? "1" : "0"}>
      <MonthBadge c={c} size={84} />
      <div className="min-w-0 flex-1">
        <h2 id="month-h" className="font-display text-[19px] font-bold">{tx(`${monthName(c.month, lang)} challenge`, `${monthName(c.month, lang)}-এর চ্যালেঞ্জ`)}</h2>
        <p className="mt-1 text-[14px] text-ink-mid">
          {c.earned
            ? tx(`Badge won! You learned on ${c.done} days this month.`, `ব্যাজ জিতেছ! এ মাসে ${N(c.done)} দিন শিখেছ।`)
            : c.reachable
              ? tx(`Learn on ${MONTH_GOAL} days this month to win the badge. ${need} more to go, ${c.daysLeft} days left.`, `ব্যাজ জিততে এ মাসে ${N(MONTH_GOAL)} দিন শেখো। আর ${N(need)} দিন বাকি, মাসের ${N(c.daysLeft)} দিন আছে।`)
              : tx(`Not enough days left for this badge. Next month's is a fresh start, and every day still counts for your streak.`, `এই ব্যাজের জন্য যথেষ্ট দিন বাকি নেই। পরের মাসে নতুন শুরু, আর প্রতিটি দিন তোমার ধারায় গোনা হবে।`)}
        </p>
        <div className="ih-month-bar mt-3" role="progressbar" aria-valuemin={0} aria-valuemax={c.goal} aria-valuenow={Math.min(c.done, c.goal)} aria-label={tx("Learning days this month", "এ মাসে শেখার দিন")}>
          <span style={{ width: `${Math.min(100, (c.done / c.goal) * 100)}%` }} />
        </div>
        <p className="mt-1 text-[12px] font-semibold tabular-nums text-ink-low">{tx(`${Math.min(c.done, c.goal)} / ${c.goal} days`, `${N(Math.min(c.done, c.goal))} / ${N(c.goal)} দিন`)}</p>
      </div>
    </section>
  );
}
