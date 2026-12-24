import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Confetti } from "./Confetti";
import { MascotSays } from "./Mascot";
import type { getQuests } from "../../lib/api/quiz.functions";
import type { QuestMetric } from "../../lib/learning/quests";
import { useLearner } from "../../lib/store";

type Data = Extract<Awaited<ReturnType<typeof getQuests>>, { ok: true }>;

/** The chest opens once per week per device, with the celebration; after that it stays open. */
const SEEN = (uid: string, week: string) => `ih-quest-chest-v1:${uid}:${week}`;

const ICON: Record<QuestMetric, [string, string]> = {
  days: ["#ffd1e6", "#e0619c"],
  answers: ["#ece5ff", "#8a74e8"],
  correct: ["#d7f7e8", "#4fb985"],
  xp: ["#fff4c2", "#e8b23a"],
  sessions: ["#ddefff", "#4f9fe6"],
  rush: ["#ffe1ef", "#ff7aa8"],
  rush10: ["#ffe3d1", "#f0805a"],
  boss: ["#ece5ff", "#8c74e0"],
};

function QuestIcon({ id }: { id: QuestMetric }) {
  const [bg, fg] = ICON[id];
  const glyph: Record<QuestMetric, React.ReactNode> = {
    days: <path d="M7 9h10M7 13h6M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 3v4M15 3v4" />,
    answers: <path d="M5 6h14M5 12h14M5 18h9" />,
    correct: <path d="m5 12 4.5 4.5L19 7" />,
    xp: <path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />,
    sessions: <path d="M4 6h16v10H4zM9 20h6M12 16v4M10 9l4 2-4 2z" />,
    rush: <path d="M13 3 6 13h5l-1 8 7-10h-5z" />,
    rush10: <path d="M12 8v4l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />,
    boss: <path d="M6 10c0-4 2.7-6 6-6s6 2 6 6v6c0 2-1 3-3 3H9c-2 0-3-1-3-3zM9.5 11h.01M14.5 11h.01M10 15h4" />,
  };
  return (
    <span className="ih-wq-icon" style={{ background: bg }} aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={fg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{glyph[id]}</svg>
    </span>
  );
}

/** A candy chest: closed and wobbling while quests remain, open with candies when the week is complete. */
export function QuestChest({ open, size = 120 }: { open: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={`ih-wq-chest ${open ? "is-open" : ""}`}>
      <defs>
        <linearGradient id="chb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb8da" /><stop offset="1" stopColor="#e0619c" /></linearGradient>
        <linearGradient id="chl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd1e6" /><stop offset="1" stopColor="#ff9ccb" /></linearGradient>
      </defs>
      <ellipse cx="60" cy="108" rx="40" ry="6" fill="#4a3550" opacity="0.12" />
      {open ? (
        <>
          {/* Lid tipped back behind the box, glow and candies rising out of it */}
          <path className="ih-wq-chest-lid" d="M22 60 14 26q46-14 92 0l-8 34z" fill="url(#chl)" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
          <ellipse cx="60" cy="58" rx="36" ry="9" fill="#fff4c2" />
          <g className="ih-wq-chest-pop">
            <path d="M60 8v8M40 14l4 6M80 14l-4 6M28 30l7 3M92 30l-7 3" stroke="#ffd45c" strokeWidth="4" strokeLinecap="round" />
            <circle cx="42" cy="48" r="9" fill="#a9dcff" stroke="#ffffff" strokeWidth="3" />
            <circle cx="61" cy="38" r="10" fill="#ffe08a" stroke="#ffffff" strokeWidth="3" />
            <circle cx="80" cy="49" r="8" fill="#a8ecc8" stroke="#ffffff" strokeWidth="3" />
            <path d="M57 35q4-3 8 0" stroke="#ffffff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </g>
          <rect x="20" y="58" width="80" height="44" rx="10" fill="url(#chb)" stroke="#ffffff" strokeWidth="4" />
          <path d="M24 74h72" stroke="#ffffff" strokeWidth="4" opacity="0.5" />
        </>
      ) : (
        <>
          <rect x="20" y="58" width="80" height="44" rx="10" fill="url(#chb)" stroke="#ffffff" strokeWidth="4" />
          <path d="M24 74h72" stroke="#ffffff" strokeWidth="4" opacity="0.5" />
          <path className="ih-wq-chest-lid" d="M20 60V48q0-16 40-16t40 16v12z" fill="url(#chl)" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
        </>
      )}
      <rect x="52" y="62" width="16" height="18" rx="5" fill="#ffe08a" stroke="#ffffff" strokeWidth="3" />
      <circle cx="60" cy="70" r="3" fill="#a8326e" />
      <path d="M30 84q6-4 12 0M78 84q6-4 12 0" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.6" />
    </svg>
  );
}

function Crown({ on, size = 30 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5 23 3.5 10l7 6L16 6l5.5 10 7-6L27 23z" fill={on ? "#ffd45c" : "#dfe6f5"} stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="5" y="23" width="22" height="4" rx="2" fill={on ? "#e8b23a" : "#dfe6f5"} />
      {on && <circle cx="16" cy="17" r="2.2" fill="#ff7aa8" />}
    </svg>
  );
}

export function WeeklyQuests({ d }: { d: Data }) {
  const { tx, t, lang, account } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const [party, setParty] = useState(false);
  useEffect(() => {
    if (!d.complete || !account) return;
    try {
      const k = SEEN(account.username, d.week);
      if (!localStorage.getItem(k)) {
        localStorage.setItem(k, "1");
        setParty(true);
      }
    } catch { /* storage blocked: no celebration, the chest still shows open */ }
  }, [d.complete, d.week, account]);
  const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <section className="space-y-4" aria-labelledby="wq-h" data-testid="weekly-quests" data-done={d.done} data-complete={d.complete ? "1" : "0"}>
      <div className={`ih-wq-board relative overflow-hidden ${d.complete ? "is-complete" : ""}`}>
        {party && <Confetti big />}
        <QuestChest open={d.complete} size={108} />
        <div className="min-w-0 flex-1">
          <h2 id="wq-h" className="font-display text-[21px] font-bold">{tx("Weekly Quests", "সাপ্তাহিক কোয়েস্ট")}</h2>
          <p className="mt-1 text-[14px] text-ink-mid" data-testid="quest-status">
            {d.complete
              ? tx("All four done! The chest is open and this week's crown is yours.", "চারটিই শেষ! সিন্দুক খুলে গেছে, এ সপ্তাহের মুকুট তোমার।")
              : tx(`${d.done} of 4 done. Finish all four to open the chest. ${d.daysLeft === 1 ? "Last day of the week!" : `${d.daysLeft} days left.`}`, `৪টির ${N(d.done)}টি শেষ। সিন্দুক খুলতে চারটিই শেষ করো। ${d.daysLeft === 1 ? "সপ্তাহের শেষ দিন!" : `আর ${N(d.daysLeft)} দিন বাকি।`}`)}
          </p>
          <div className="ih-wq-pips mt-3" aria-hidden="true">{d.quests.map((q) => <i key={q.id} className={q.done ? "is-on" : ""} />)}</div>
        </div>
      </div>
      {party && <MascotSays lines={[["A whole week of quests! I'd give you a crown, but you already earned one.", "পুরো সপ্তাহের কোয়েস্ট! তোমাকে মুকুট দিতাম, কিন্তু তুমি তো নিজেই জিতে নিয়েছ।"]]} mood="cheer" size={64} />}
      <ul className="grid gap-3 sm:grid-cols-2" data-testid="quest-list">
        {d.quests.map((q) => (
          <li key={q.id}>
            <Link to={q.to} className={`ih-wq ${q.done ? "is-done" : ""}`} data-quest={q.id} data-value={q.value} data-target={q.target} data-done={q.done ? "1" : "0"}>
              <QuestIcon id={q.id} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{t(q.title)}</span>
                <span className="ih-wq-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={q.target} aria-valuenow={q.value} aria-label={t(q.title)}>
                  <span style={{ width: `${(q.value / q.target) * 100}%` }} />
                </span>
                <span className="mt-1 block text-[12px] font-semibold tabular-nums text-ink-low">{q.done ? tx("Done!", "শেষ!") : tx(`${q.value} / ${q.target}`, `${N(q.value)} / ${N(q.target)}`)}</span>
              </span>
              {q.done && <span className="ih-wq-tick" aria-hidden="true">✓</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className="ih-pcard p-4" data-testid="quest-crowns" data-crowns={d.crowns}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-[16px] font-bold">{tx("Quest crowns", "কোয়েস্টের মুকুট")}</h3>
          <span className="text-[13px] text-ink-mid">{tx(`${d.crowns} in the last 9 weeks`, `গত ৯ সপ্তাহে ${N(d.crowns)}টি`)}</span>
        </div>
        <ol className="ih-wq-crowns mt-3">
          {[...d.past, { week: d.week, complete: d.complete, done: d.done }].map((w, i, all) => (
            <li key={w.week} data-week={w.week} data-complete={w.complete ? "1" : "0"} aria-label={`${dayLabel(w.week)}: ${w.complete ? tx("crown won", "মুকুট জিতেছ") : tx(`${w.done} of 4 quests`, `৪টির ${N(w.done)}টি কোয়েস্ট`)}`} className={i === all.length - 1 ? "is-now" : ""}>
              <Crown on={w.complete} />
              <span>{i === all.length - 1 ? tx("Now", "এখন") : dayLabel(w.week)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
