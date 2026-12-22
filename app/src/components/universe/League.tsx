// League badge, card and "league up" celebration. Each tier is a glossy candy shield (a hard-sweet look: pastel
// gradient, white gloss, a soft rim and a sparkle) with its own sky symbol (dawn rays, a rising sun, a full sun, a
// cloud, a crescent, a star). Drawn here and used nowhere else.
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
const FILLED: ReadonlySet<LeagueId> = new Set(["sky", "twilight", "starlight", "daylight"]);

/** Candy colours per tier: light, mid and deep (the deep one draws the rim and the symbol's outline). */
export const CANDY: Record<LeagueId, [string, string, string]> = {
  dawn: ["#ffe1ef", "#ff9ccb", "#e0619c"],
  sunrise: ["#ffe3d1", "#ffb48f", "#e9825a"],
  daylight: ["#fff4c2", "#ffe07a", "#e8b23a"],
  sky: ["#ddefff", "#9ccfff", "#5a9fe0"],
  twilight: ["#ece5ff", "#c2b0ff", "#8c74e0"],
  starlight: ["#d7f7e8", "#8fdcb5", "#4fb38a"],
};

const SHIELD = "M20 2.5 34.5 9v11.5c0 8.2-6 14.3-14.5 17-8.5-2.7-14.5-8.8-14.5-17V9Z";

export function LeagueBadge({ id, size = 40, locked = false, label }: { id: LeagueId; size?: number; locked?: boolean; label?: string }) {
  const uid = useId().replace(/:/g, "");
  const [light, mid, deep] = CANDY[id] ?? CANDY.dawn;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`ih-league-badge${locked ? " ih-league--locked" : ""}`}
      data-league={id}
    >
      <defs>
        <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`c${uid}`}><path d={SHIELD} /></clipPath>
      </defs>
      {/* soft candy lip under the shield */}
      <path d={SHIELD} fill={deep} opacity="0.35" transform="translate(0 1.6)" />
      <path d={SHIELD} fill={`url(#f${uid})`} stroke={deep} strokeWidth="1.3" strokeLinejoin="round" />
      <g clipPath={`url(#c${uid})`}>
        {/* glossy top and a diagonal shine stripe */}
        <ellipse cx="17" cy="9" rx="13" ry="7.5" fill={`url(#g${uid})`} />
        <path d="M27 2 33 2 14 40 8 40Z" fill="#ffffff" opacity="0.22" />
      </g>
      <path d={SYMBOL[id]} fill={FILLED.has(id) ? "#ffffff" : "none"} stroke={deep} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      {/* sparkle */}
      <path d="M31.5 5.5q.5 2 2.5 2.5-2 .5-2.5 2.5-.5-2-2.5-2.5 2-.5 2.5-2.5Z" fill="#ffffff" />
    </svg>
  );
}

const SEEN_KEY = "ih-league-seen-v1";

/** Full-screen "league up" moment: the old badge wobbles away, the new one pops in with candy confetti. */
function LeagueUp({ from, to, onClose }: { from: number; to: number; onClose: () => void }) {
  const { tx, lang } = useLearner();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const A = LEAGUES[from], B = LEAGUES[to];
  const name = (l: (typeof LEAGUES)[number]) => (lang === "bn" ? l.bn : l.en);
  const confetti = ["#ff9ccb", "#ffe07a", "#8fdcb5", "#9ccfff", "#c2b0ff", "#ffb48f"];
  const host = typeof document !== "undefined" ? (document.querySelector(".ih-app") ?? document.body) : null;
  if (!host) return null;
  return createPortal(
    <div className="ih-candy"><div className="ih-lu" role="dialog" aria-modal="true" aria-labelledby="lu-h" data-testid="league-up" style={{ ["--lu1" as string]: CANDY[B.id][0], ["--lu2" as string]: CANDY[B.id][1] }}>
      <div className="ih-lu-card">
        <div className="ih-lu-stage" aria-hidden="true">
          <span className="ih-lu-rays" />
          {from !== to && <span className="ih-lu-old"><LeagueBadge id={A.id} size={120} /></span>}
          <span className={`ih-lu-new${from === to ? " is-only" : ""}`}><LeagueBadge id={B.id} size={150} /></span>
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} className="ih-lu-bit" style={{ ["--x" as string]: `${(i * 37) % 100}%`, ["--d" as string]: `${(i % 7) * 0.12 + 0.9}s`, ["--r" as string]: `${(i * 53) % 360}deg`, background: confetti[i % confetti.length] }} />
          ))}
        </div>
        <p className="ih-lu-kicker">{from !== to ? tx("League up!", "লীগ আপ!") : tx("Your league", "তোমার লীগ")}</p>
        <h2 id="lu-h" className="ih-lu-title">{tx(`${B.en} league`, `${B.bn} লীগ`)}</h2>
        <p className="ih-lu-sub">
          {from !== to
            ? tx(`You moved up from ${A.en}. Keep learning to reach the next sky.`, `তুমি ${name(A)} থেকে উঠে এসেছ। শিখতে থাকো, পরের আকাশে পৌঁছাবে।`)
            : tx("Earn XP by learning to climb to the next league.", "শিখে XP পাও, পরের লীগে ওঠো।")}
        </p>
        <button ref={btn} type="button" className="ih-lu-btn" onClick={onClose} data-testid="league-up-close">
          {tx("Yay!", "দারুণ!")}
        </button>
      </div>
    </div></div>,
    host,
  );
}

/** The current league, the road of all six tiers and the XP to the next one. With `celebrate`, moving up a tier
 *  since the last visit plays the league-up moment once (remembered on this device). */
export function LeagueCard({ xp, compact = false, celebrate = false }: { xp: number; compact?: boolean; celebrate?: boolean }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const L = leagueFor(xp);
  const name = (l: (typeof LEAGUES)[number]) => (lang === "bn" ? l.bn : l.en);
  const [show, setShow] = useState<{ from: number; to: number } | null>(null);
  useEffect(() => {
    if (!celebrate) return;
    try {
      const seen = Number(localStorage.getItem(SEEN_KEY));
      if (localStorage.getItem(SEEN_KEY) !== null && Number.isFinite(seen) && seen < L.index) setShow({ from: Math.max(0, seen), to: L.index });
      localStorage.setItem(SEEN_KEY, String(L.index));
    } catch {
      /* storage blocked: skip the moment */
    }
  }, [celebrate, L.index]);
  const [c1, c2, c3] = CANDY[L.league.id];
  return (
    <div className="ih-league-card space-y-3" data-testid="league-card" data-league={L.league.id}>
      <div className="flex items-center gap-3">
        <span className="ih-league-hero"><LeagueBadge id={L.league.id} size={compact ? 48 : 72} /></span>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-mid">{tx("Your league", "তোমার লীগ")}</p>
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
        className="ih-qbar ih-league-bar"
        role="progressbar"
        aria-label={tx("Progress to the next league", "পরের লীগের পথে অগ্রগতি")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(L.progress * 100)}
        style={{ ["--lg1" as string]: c1, ["--lg2" as string]: c2, ["--lg3" as string]: c3 }}
      >
        <i style={{ width: `${Math.max(4, Math.round(L.progress * 100))}%`, background: c2 }} />
      </div>
      {!compact && (
        <ol className="ih-league-road flex flex-wrap items-end gap-3" aria-label={tx("All leagues", "সব লীগ")}>
          {LEAGUES.map((l, i) => (
            <li key={l.id} className="flex flex-col items-center gap-1 text-center" aria-current={i === L.index ? "step" : undefined} style={{ ["--i" as string]: i }}>
              <LeagueBadge id={l.id} size={i === L.index ? 48 : 36} locked={i > L.index} />
              <span className={`text-[12px] ${i === L.index ? "font-bold text-ink" : "text-ink-mid"}`}>{name(l)}</span>
              <span className="tnum text-[11px] text-ink-mid">{N(l.at)}+</span>
            </li>
          ))}
        </ol>
      )}
      {celebrate && (
        <button type="button" className="ih-league-replay" onClick={() => setShow({ from: Math.max(0, L.index - 1), to: L.index })} data-testid="league-replay">
          {tx("Play my league-up", "আমার লীগ-আপ দেখাও")}
        </button>
      )}
      {compact && (
        <Link to="/leaderboard" className="inline-flex text-[14px] font-bold text-ink underline-offset-4 hover:underline">
          {tx("See the leaderboard", "লিডারবোর্ড দেখো")} →
        </Link>
      )}
      {show && <LeagueUp from={show.from} to={show.to} onClose={() => setShow(null)} />}
    </div>
  );
}
