import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../auth/messages";
import { getTopStats } from "../../lib/api/universe.functions";
import { leagueFor } from "../../lib/learning/leagues";
import { useLearner } from "../../lib/store";
import { LeagueBadge } from "./League";
import { StreakPop, takeStreakChange, type StreakChange } from "./StreakPop";

// Game counters for the top bar: today's streak flame, total XP and the current league. Refreshes on every page
// change so XP earned in a quiz shows up as soon as the student moves on.
export function GameStats({ compact = false }: { compact?: boolean }) {
  const { tx, lang, account } = useLearner();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [s, setS] = useState<{ xp: number; streak: number; activeToday: boolean } | null>(null);
  const [pop, setPop] = useState<StreakChange | null>(null);
  useEffect(() => {
    if (!account) return;
    void call(getTopStats()).then((r) => {
      if (!r.ok) return;
      setS({ xp: r.xp, streak: r.streak, activeToday: r.activeToday });
      // The top bar appears twice (desktop and phone layouts): only the full one plays the streak moment.
      // Never mid-quiz, mid-session or mid-exam (or on their results, which celebrate on their own): the change
      // is left unread and shows on the next regular page.
      const focus = /^\/(quiz\/(?!mistake-book)[^/]+|practice\/session\/|exam)/.test(path);
      if (!compact && !focus) {
        const change = takeStreakChange(account.username, r.streak);
        if (change) setPop(change);
      }
    });
  }, [account, path, compact]);
  if (!account || !s) return null;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : n.toLocaleString("en"));
  const L = leagueFor(s.xp);
  return (
    <>
    {pop && <StreakPop change={pop} onClose={() => setPop(null)} />}
    <Link
      to="/profile"
      className="ih-game flex items-center gap-1 rounded-full border border-line px-1.5 py-1 hover:bg-lilac"
      data-testid="game-stats"
      aria-label={tx(
        `${s.streak} day streak, ${s.xp} XP, ${L.league.en} league`,
        `${N(s.streak)} দিনের ধারা, ${N(s.xp)} XP, ${L.league.bn} লীগ`,
      )}
    >
      <span className={`ih-game-chip ${s.activeToday ? "" : "ih-game-chip--cold"}`} data-testid="gs-streak">
        <Flame lit={s.activeToday} />
        <span className="tnum">{N(s.streak)}</span>
      </span>
      <span className="ih-game-chip" data-testid="gs-xp">
        <Star />
        <span className="tnum">{N(s.xp)}</span>
      </span>
      {!compact && (
        <span className="ih-game-chip pr-1" data-testid="gs-league">
          <LeagueBadge id={L.league.id} size={22} />
        </span>
      )}
    </Link>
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

function Star() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffc94d" stroke="#8a5a00" strokeWidth="1" strokeLinejoin="round" />
      <path d="M9 8.5l1.2-2.4" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
