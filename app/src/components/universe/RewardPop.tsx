import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

import { ACHIEVEMENTS, LEVELS } from "../../lib/learning/rules";
import { newRewards, type Reward, type Seen } from "../../lib/learning/rewards";
import { OUTFITS } from "../../lib/learning/outfits";
import { useLearner } from "../../lib/store";

/**
 * Reward moments: when a level is reached or a badge earned since this device last looked, a candy pop-up plays
 * once for each. The snapshot is kept per account on this device; the first visit only records it.
 */
const KEY = (uid: string) => `ih-rewards-seen-v1:${uid}`;

export function takeRewards(uid: string, now: Seen): Reward[] {
  try {
    const raw = localStorage.getItem(KEY(uid));
    localStorage.setItem(KEY(uid), JSON.stringify(now));
    return newRewards(raw ? (JSON.parse(raw) as Seen) : null, now);
  } catch {
    return [];
  }
}

const CATEGORY_COLOURS: Record<string, [string, string, string]> = {
  discovery: ["#ddefff", "#9ccfff", "#5aa7e8"],
  consistency: ["#ffe1ef", "#ff9ccb", "#e0619c"],
  practice: ["#fff4c2", "#ffe07a", "#e8b23a"],
  improvement: ["#d7f7e8", "#8fdcb5", "#4fb38a"],
  understanding: ["#ece5ff", "#c2b0ff", "#8c74e0"],
  revision: ["#ffe3d1", "#ffb48f", "#e88a5f"],
};

/** A candy medal: ribbon, glossy disc and a star or the level number. */
export function CandyMedal({ size = 140, colours, text }: { size?: number; colours: [string, string, string]; text?: string }) {
  const id = useId().replace(/:/g, "");
  const [c1, c2, c3] = colours;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={`d${id}`} x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stopColor={c1} /><stop offset="0.55" stopColor={c2} /><stop offset="1" stopColor={c3} /></linearGradient>
      </defs>
      <path d="M38 6h18l10 34H48z" fill="#ff9ccb" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M82 6H64L54 40h18z" fill="#c2b0ff" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="60" cy="72" r="40" fill="#ffffff" />
      <circle cx="60" cy="72" r="34" fill={`url(#d${id})`} />
      <circle cx="60" cy="72" r="26" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="3 5" opacity="0.8" />
      {text ? (
        <text x="60" y="83" textAnchor="middle" fontSize="30" fontWeight="800" fill="#ffffff" stroke={c3} strokeWidth="1.5">{text}</text>
      ) : (
        <path d="M60 52l6 13 14 2-10 10 2.5 14L60 84l-12.5 7L50 77 40 67l14-2z" fill="#ffffff" />
      )}
      <path d="M36 58c4-8 11-13 19-15" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.75" />
    </svg>
  );
}

const LEVEL_LINES: [string, string][] = [
  ["New level, same you, bigger brain.", "নতুন লেভেল, একই তুমি, আরও বড় মস্তিষ্ক।"],
  ["Mishti is throwing sprinkles everywhere. Someone has to clean that up.", "মিষ্টি চারদিকে স্প্রিঙ্কল ছড়াচ্ছে। কাউকে তো পরিষ্কার করতে হবে।"],
  ["You climbed a whole level. Your textbook is impressed.", "পুরো একটা লেভেল উঠে গেছ। তোমার বই মুগ্ধ।"],
];

export function RewardPop({ reward, onClose }: { reward: Reward; onClose: () => void }) {
  const { tx, t, lang } = useLearner();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const host = typeof document !== "undefined" ? (document.querySelector(".ih-app") ?? document.body) : null;
  if (!host) return null;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const confetti = ["#ff9ccb", "#ffe07a", "#8fdcb5", "#9ccfff", "#c2b0ff", "#ffb48f"];
  const badge = reward.kind === "badge" ? ACHIEVEMENTS.find((a) => a.id === reward.id) : undefined;
  if (reward.kind === "badge" && !badge) return null;
  const lvl = reward.kind === "level" ? LEVELS[reward.level - 1] : undefined;
  const line = LEVEL_LINES[(reward.kind === "level" ? reward.level : 0) % LEVEL_LINES.length];
  return createPortal(
    <div className="ih-candy">
      <div className="ih-lu ih-rp" role="dialog" aria-modal="true" aria-labelledby="rp-h" data-testid="reward-pop" data-kind={reward.kind}>
        <div className="ih-lu-card">
          <div className="ih-lu-stage" aria-hidden="true">
            <span className="ih-lu-rays" />
            <span className="ih-lu-new is-only ih-rp-medal">
              {reward.kind === "level" ? (
                <CandyMedal colours={["#fff4c2", "#ffd45c", "#e8b23a"]} text={N(reward.level)} />
              ) : (
                <CandyMedal colours={CATEGORY_COLOURS[badge!.category] ?? CATEGORY_COLOURS.discovery} />
              )}
            </span>
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} className="ih-lu-bit" style={{ ["--x" as string]: `${(i * 41) % 100}%`, ["--d" as string]: `${(i % 6) * 0.12 + 0.9}s`, ["--r" as string]: `${(i * 47) % 360}deg`, background: confetti[i % confetti.length] }} />
            ))}
          </div>
          <p className="ih-lu-kicker">{reward.kind === "level" ? tx("Level up!", "লেভেল আপ!") : tx("Badge unlocked!", "ব্যাজ খুলে গেছে!")}</p>
          <h2 id="rp-h" className="ih-lu-title">
            {reward.kind === "level" ? tx(`Level ${reward.level}: ${lvl ? t(lvl.name) : ""}`, `লেভেল ${N(reward.level)}: ${lvl ? t(lvl.name) : ""}`) : t(badge!.title)}
          </h2>
          <p className="ih-lu-sub">{reward.kind === "level" ? tx(line[0], line[1]) : tx(`You did it: ${t(badge!.how).toLowerCase()}.`, `তুমি পেরেছ: ${t(badge!.how)}।`)}</p>
          {reward.kind === "level" && OUTFITS.some((o) => o.level === reward.level) && (
            <p className="ih-lu-sub" data-testid="reward-outfits">
              {tx("New in Mishti's Wardrobe: ", "মিষ্টির আলমারিতে নতুন: ")}
              <b>{OUTFITS.filter((o) => o.level === reward.level).map((o) => t(o.name)).join(", ")}</b>
            </p>
          )}
          <button ref={btn} type="button" className="ih-lu-btn" onClick={onClose} data-testid="reward-pop-close">
            {tx("Yay!", "দারুণ!")}
          </button>
        </div>
      </div>
    </div>,
    host,
  );
}
