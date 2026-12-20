// League badge and card. Each tier is a rounded shield with its own sky symbol (dawn rays, a rising sun, a full sun,
// a cloud, a crescent, a star), drawn here and used nowhere else.
import { Link } from "@tanstack/react-router";

import { LEAGUES, leagueFor, type LeagueId } from "../../lib/learning/leagues";
import { useLearner } from "../../lib/store";

const SYMBOL: Record<LeagueId, string> = {
  dawn: "M8 26h24M12 21l-2-3M20 19v-4M28 21l2-3",
  sunrise: "M8 26h24M13 26a7 7 0 0 1 14 0M20 13v3M11 16l2 2M29 16l-2 2",
  daylight: "M20 14a6 6 0 1 1 0 12a6 6 0 0 1 0-12ZM20 8v3M20 29v3M8 20h3M29 20h3",
  sky: "M13 26h15a4.5 4.5 0 0 0 0-9a6.5 6.5 0 0 0-12.5 1.5A3.8 3.8 0 0 0 13 26Z",
  twilight: "M24 11a9 9 0 1 0 6 15a7 7 0 0 1-6-15Z",
  starlight: "M20 9l3 7.5 8 .6-6.1 5.2 1.9 7.8L20 26l-6.8 4.1 1.9-7.8L9 17.1l8-.6Z",
};

export function LeagueBadge({ id, size = 40, locked = false, label }: { id: LeagueId; size?: number; locked?: boolean; label?: string }) {
  const l = LEAGUES.find((x) => x.id === id) ?? LEAGUES[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={locked ? "ih-league--locked" : undefined}
      data-league={id}
    >
      <path d="M20 2.5 34.5 9v11.5c0 8.2-6 14.3-14.5 17-8.5-2.7-14.5-8.8-14.5-17V9Z" fill={l.color} stroke="#191d23" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M20 5.5 31.5 10.7v9.8c0 6.6-4.6 11.6-11.5 14" fill="none" stroke="#fce7f3" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <path d={SYMBOL[id]} fill={id === "twilight" || id === "starlight" || id === "sky" ? "#fce7f3" : "none"} stroke="#191d23" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The current league, the road of all six tiers and the XP to the next one. */
export function LeagueCard({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const L = leagueFor(xp);
  const name = (l: (typeof LEAGUES)[number]) => (lang === "bn" ? l.bn : l.en);
  return (
    <div className="space-y-3" data-testid="league-card" data-league={L.league.id}>
      <div className="flex items-center gap-3">
        <LeagueBadge id={L.league.id} size={compact ? 48 : 64} />
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-mid">{tx("Your league", "তোমার লীগ")}</p>
          <p className="font-display text-[22px] font-extrabold leading-tight text-ink" data-testid="league-name">
            {tx(`${L.league.en} league`, `${L.league.bn} লীগ`)}
          </p>
          <p className="text-[14px] text-ink-mid">
            {L.next
              ? tx(`${L.toNext} XP to ${L.next.en}`, `${name(L.next)} পর্যন্ত আর ${N(L.toNext)} XP`)
              : tx("Top league reached", "সবচেয়ে উঁচু লীগে পৌঁছেছ")}
          </p>
        </div>
      </div>
      <div
        className="ih-qbar"
        role="progressbar"
        aria-label={tx("Progress to the next league", "পরের লীগের পথে অগ্রগতি")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(L.progress * 100)}
      >
        <i style={{ width: `${Math.max(4, Math.round(L.progress * 100))}%`, background: L.league.color }} />
      </div>
      {!compact && (
        <ol className="flex flex-wrap items-end gap-3" aria-label={tx("All leagues", "সব লীগ")}>
          {LEAGUES.map((l, i) => (
            <li key={l.id} className="flex flex-col items-center gap-1 text-center" aria-current={i === L.index ? "step" : undefined}>
              <LeagueBadge id={l.id} size={i === L.index ? 44 : 34} locked={i > L.index} />
              <span className={`text-[12px] ${i === L.index ? "font-bold text-ink" : "text-ink-mid"}`}>{name(l)}</span>
              <span className="tnum text-[11px] text-ink-mid">{N(l.at)}+</span>
            </li>
          ))}
        </ol>
      )}
      {compact && (
        <Link to="/leaderboard" className="inline-flex text-[14px] font-bold text-ink underline-offset-4 hover:underline">
          {tx("See the leaderboard", "লিডারবোর্ড দেখো")} →
        </Link>
      )}
    </div>
  );
}
