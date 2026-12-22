import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { useLearner } from "../../lib/store";

/**
 * The streak moment: when the day streak changes since the student last saw it, a candy pop-up shows the new count,
 * the week as seven sweets and a line about it. Up is a celebration; a reset is a gentle "start again" (never a
 * scolding). Remembered per account on this device, so each change plays once.
 */
const KEY = (uid: string) => `ih-streak-seen-v1:${uid}`;

export type StreakChange = { from: number; to: number };

/** Compare with what this device last showed; store the new value. Null on the first visit (nothing to compare). */
export function takeStreakChange(uid: string, streak: number): StreakChange | null {
  try {
    const prev = localStorage.getItem(KEY(uid));
    localStorage.setItem(KEY(uid), String(streak));
    if (prev === null) return null;
    const from = Number(prev);
    return Number.isFinite(from) && from !== streak ? { from, to: streak } : null;
  } catch {
    return null;
  }
}

const UP_LINES: [string, string][] = [
  ["Your brain called. It said thanks.", "তোমার মস্তিষ্ক ফোন করেছিল। বলল, ধন্যবাদ।"],
  ["Small steps, every day. That's the whole trick.", "প্রতিদিন ছোট ছোট পা। পুরো কৌশল এটাই।"],
  ["The flame is happy. Keep feeding it.", "শিখাটা খুশি। ওকে খাওয়াতে থাকো।"],
  ["Look at you, showing up like a pro.", "দেখো তো, একদম পেশাদারের মতো হাজির।"],
];

export function StreakPop({ change, onClose }: { change: StreakChange; onClose: () => void }) {
  const { tx, lang } = useLearner();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const host = typeof document !== "undefined" ? (document.querySelector(".ih-app") ?? document.body) : null;
  if (!host) return null;
  const up = change.to > change.from;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const line = UP_LINES[change.to % UP_LINES.length];
  const lit = Math.min(7, change.to % 7 === 0 && change.to > 0 ? 7 : change.to % 7);
  const confetti = ["#ff9ccb", "#ffe07a", "#8fdcb5", "#9ccfff", "#c2b0ff", "#ffb48f"];
  return createPortal(
    <div className="ih-candy">
      <div className="ih-lu ih-sp" role="dialog" aria-modal="true" aria-labelledby="sp-h" data-testid="streak-pop" data-dir={up ? "up" : "reset"}>
        <div className="ih-lu-card">
          <div className="ih-lu-stage" aria-hidden="true">
            <span className="ih-lu-rays" />
            <span className="ih-lu-new is-only ih-sp-flame"><CandyFlame size={140} lit={change.to > 0} /></span>
            <span className="ih-sp-count">{N(change.to)}</span>
            {up && Array.from({ length: 24 }, (_, i) => (
              <i key={i} className="ih-lu-bit" style={{ ["--x" as string]: `${(i * 41) % 100}%`, ["--d" as string]: `${(i % 6) * 0.12 + 0.9}s`, ["--r" as string]: `${(i * 47) % 360}deg`, background: confetti[i % confetti.length] }} />
            ))}
          </div>
          <p className="ih-lu-kicker">{up ? (change.to === 1 ? tx("Streak started!", "ধারা শুরু!") : tx("Streak up!", "ধারা বাড়ল!")) : tx("Fresh start", "নতুন শুরু")}</p>
          <h2 id="sp-h" className="ih-lu-title">{tx(`${change.to} day streak`, `${N(change.to)} দিনের ধারা`)}</h2>
          <p className="ih-lu-sub">
            {up
              ? tx(line[0], line[1])
              : tx(`Your ${change.from}-day streak took a nap. Learn something today and it wakes right up.`, `তোমার ${N(change.from)} দিনের ধারা একটু ঘুমিয়ে পড়েছে। আজ কিছু শেখো, আবার জেগে উঠবে।`)}
          </p>
          <ol className="ih-sp-week" aria-label={tx(`${lit} of 7 days this week`, `এই সপ্তাহে ৭ দিনের ${N(lit)} দিন`)}>
            {Array.from({ length: 7 }, (_, i) => <li key={i} className={i < lit ? "is-on" : ""} style={{ ["--i" as string]: String(i) }} />)}
          </ol>
          <button ref={btn} type="button" className="ih-lu-btn" onClick={onClose} data-testid="streak-pop-close">
            {up ? tx("Keep it going", "চালিয়ে যাও") : tx("Let's go", "চলো শুরু করি")}
          </button>
        </div>
      </div>
    </div>,
    host,
  );
}

export function CandyFlame({ size = 120, lit = true }: { size?: number; lit?: boolean }) {
  const id = `cf${size}${lit ? 1 : 0}`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lit ? "#ffb48f" : "#ece5ff"} />
          <stop offset="1" stopColor={lit ? "#ff7aa8" : "#c2b0ff"} />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lit ? "#fff4c2" : "#ffffff"} />
          <stop offset="1" stopColor={lit ? "#ffe07a" : "#ece5ff"} />
        </linearGradient>
      </defs>
      <path d="M60 8c6 20 30 30 30 58a30 30 0 0 1-60 0c0-12 6-21 12-27 0 12 6 18 12 18 0-18-6-30 6-49z" fill={`url(#${id}o)`} stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 60c6 10 15 14 15 26a15 15 0 0 1-30 0c0-7 4-12 8-16 0 5 2 7 5 7 0-7-2-12 2-17z" fill={`url(#${id}i)`} />
      <path d="M44 44c-3 5-5 10-5 16" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
      <circle cx="52" cy="80" r="3.2" fill="#4a3550" /><circle cx="68" cy="80" r="3.2" fill="#4a3550" />
      <path d="M55 88q5 4 10 0" stroke="#4a3550" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="47" cy="87" r="3.5" fill="#ff9ccb" opacity="0.7" /><circle cx="73" cy="87" r="3.5" fill="#ff9ccb" opacity="0.7" />
    </svg>
  );
}
