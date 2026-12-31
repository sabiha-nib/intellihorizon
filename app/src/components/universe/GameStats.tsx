import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../auth/messages";
import { getTopStats } from "../../lib/api/universe.functions";
import { leagueFor } from "../../lib/learning/leagues";
import { useLearner } from "../../lib/store";
import { LeagueBadge } from "./League";
import { StreakPop, takeStreakChange, type StreakChange } from "./StreakPop";
import { RewardPop, takeRewards } from "./RewardPop";
import { FreezePop, IceCube, takeFreezeMoments, type FreezeMoment } from "./Freeze";
import type { Reward } from "../../lib/learning/rewards";

// Game counters for the top bar: today's streak flame, total XP and the current league. Refreshes on every page
// change so XP earned in a quiz shows up as soon as the student moves on.
export function GameStats({ compact = false }: { compact?: boolean }) {
  const { tx, lang, account } = useLearner();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [s, setS] = useState<{ xp: number; streak: number; activeToday: boolean; freezes: number; frozenNow: boolean } | null>(null);
  const [pop, setPop] = useState<StreakChange | null>(null);
  // Freeze moments (used, earned) play after the streak moment and before level-ups and badges.
  const [freezeQ, setFreezeQ] = useState<FreezeMoment[]>([]);
  // Level-ups and new badges wait in line and play one at a time, after the streak moment.
  const [rewards, setRewards] = useState<Reward[]>([]);
  // XP gained since the last refresh (another page, a finished quiz): floats up from the star as "+10 XP".
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null);
  // Never mid-quiz, mid-session, mid-exam, in a Candy Rush or a boss battle (or on their results, which celebrate on
  // their own), and not on staff pages (Content Studio). A moment noticed elsewhere waits for the next regular page,
  // and one already on screen is hidden when the student moves into one of these pages.
  const focus = /^\/(quiz\/(?!mistake-book)[^/]+|practice\/session\/|exam|rush|boss|admin)/.test(path);
  useEffect(() => {
    if (!account) return;
    // A top bar that has already been replaced (page change) must not use up the gain or the streak moment.
    let live = true;
    void call(getTopStats()).then((r) => {
      if (!r.ok || !live) return;
      setS({ xp: r.xp, streak: r.streak, activeToday: r.activeToday, freezes: r.freezes, frozenNow: r.frozenNow });
      // The last XP this tab showed is kept for the session, so a gain shows on the next page too.
      // Only the full top bar plays it; the first page of a session only records the number.
      if (!compact) {
        const key = `ih-xp-seen:${account.username}`;
        try {
          const ss = window.sessionStorage;
          const started = ss.getItem(key) !== null;
          const seen = Number(ss.getItem(key));
          ss.setItem(key, String(r.xp));
          // A gain is handed over through storage: the page that notices it may be the one being replaced.
          if (started && r.xp > seen) ss.setItem(key + ":gain", JSON.stringify({ n: r.xp - seen, at: Date.now() }));
          const g = JSON.parse(ss.getItem(key + ":gain") ?? "null") as { n: number; at: number } | null;
          // Cleared only once it has played, so a top bar re-drawn mid-animation simply plays it again.
          if (g && Date.now() - g.at < 6000) setGain({ n: g.n, key: g.at });
        } catch {
          /* storage blocked: no pop */
        }
      }
      // The top bar appears twice (desktop and phone layouts): only the full one plays the streak moment.
      if (!compact && !focus) {
        const change = takeStreakChange(account.username, r.streak);
        if (change) setPop(change);
        const moments = takeFreezeMoments(account.username, r.freezeEvents, r.streak, r.freezes);
        if (moments.length) setFreezeQ((q) => [...q, ...moments]);
        const fresh = takeRewards(account.username, { level: r.level, badges: r.badges });
        if (fresh.length) setRewards((q) => [...q, ...fresh]);
      }
    });
    return () => {
      live = false;
    };
  }, [account, path, compact, focus]);
  if (!account || !s) return null;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : n.toLocaleString("en"));
  const L = leagueFor(s.xp);
  return (
    <>
    {!focus && pop && <StreakPop change={pop} onClose={() => setPop(null)} />}
    {!focus && !pop && freezeQ[0] && <FreezePop key={JSON.stringify(freezeQ[0])} moment={freezeQ[0]} onClose={() => setFreezeQ((q) => q.slice(1))} />}
    {!focus && !pop && !freezeQ[0] && rewards[0] && <RewardPop key={JSON.stringify(rewards[0])} reward={rewards[0]} onClose={() => setRewards((q) => q.slice(1))} />}
    <span className="ih-game flex items-center gap-1 rounded-full border border-line px-1.5 py-1" data-testid="game-stats">
    <Link
      to="/streak"
      className={`ih-game-chip rounded-full hover:bg-lilac ${s.activeToday ? "" : s.frozenNow ? "ih-game-chip--frozen" : "ih-game-chip--cold"}`}
      data-testid="gs-streak"
      data-freezes={s.freezes}
      aria-label={tx(
        `${s.streak} day streak${s.frozenNow ? ", kept by a streak freeze" : ""}, ${s.freezes} streak ${s.freezes === 1 ? "freeze" : "freezes"}. Open streak`,
        `${N(s.streak)} দিনের ধারা${s.frozenNow ? ", ফ্রিজ ধরে রেখেছে" : ""}, ${N(s.freezes)}টি ধারা-ফ্রিজ। ধারা খোলো`,
      )}
    >
      <span className="relative inline-flex">
        {s.frozenNow ? <IceFlame /> : <Flame lit={s.activeToday} />}
        {s.freezes > 0 && <span className="ih-gs-ice" aria-hidden="true"><IceCube size={13} /></span>}
      </span>
      <span className="tnum">{N(s.streak)}</span>
    </Link>
    <Link
      to="/profile"
      className="flex items-center gap-1 rounded-full hover:bg-lilac"
      aria-label={tx(`${s.xp} XP, ${L.league.en} league. Open profile`, `${N(s.xp)} XP, ${L.league.bn} লীগ। প্রোফাইল খোলো`)}
    >
      <span className="ih-game-chip relative" data-testid="gs-xp">
        <Star />
        <span className="tnum">{N(s.xp)}</span>
        {gain && (
          <span key={gain.key} className="ih-xp-gain" data-testid="xp-gain" onAnimationEnd={() => {
            try {
              window.sessionStorage.removeItem(`ih-xp-seen:${account.username}:gain`);
            } catch {
              /* ignore */
            }
            setGain(null);
          }} role="status">
            +{N(gain.n)} XP
          </span>
        )}
      </span>
      {!compact && (
        <span className="ih-game-chip pr-1" data-testid="gs-league">
          <LeagueBadge id={L.league.id} size={22} />
        </span>
      )}
    </Link>
    </span>
    </>
  );
}

function Flame({ lit }: { lit: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className={lit ? "ih-flame" : ""}>
      <path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.4 2-4.4 0 2 1 3 2 3 0-3-1-5 1-9z" fill={lit ? "#ff8b6b" : "#989daa"} />
      <path d="M12 12c1 1.6 2.5 2.4 2.5 4.4a2.5 2.5 0 0 1-5 0c0-1.2.6-2 1.4-2.6 0 .8.4 1.2.9 1.2 0-1.2-.3-2 .2-3z" fill={lit ? "#ffc94d" : "#dedcdc"} />
    </svg>
  );
}

/** The flame on a day a freeze is keeping the streak: solid ice blue so it reads at chip size. */
function IceFlame() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.4 2-4.4 0 2 1 3 2 3 0-3-1-5 1-9z" fill="#4f9fe6" />
      <path d="M12 12c1 1.6 2.5 2.4 2.5 4.4a2.5 2.5 0 0 1-5 0c0-1.2.6-2 1.4-2.6 0 .8.4 1.2.9 1.2 0-1.2-.3-2 .2-3z" fill="#dcefff" />
      <path d="M18.5 4v3M17 5.5h3" stroke="#4f9fe6" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function Star() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffc94d" stroke="#8a5a00" strokeWidth="1" strokeLinejoin="round" />
      <path d="M9 8.5l1.2-2.4" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
