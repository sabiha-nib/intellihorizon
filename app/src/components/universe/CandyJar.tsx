import { Link } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";

import { call } from "../auth/messages";
import { getTopStats } from "../../lib/api/universe.functions";
import { jarFill } from "../../lib/learning/rewards";
import { useLearner } from "../../lib/store";

/** Sweets stacked from the bottom of the jar: fixed positions, so the jar looks the same for the same fill. */
const SWEETS: [number, number, string][] = [
  [38, 112, "#ff9ccb"], [56, 114, "#ffe07a"], [74, 112, "#8fdcb5"], [90, 110, "#9ccfff"],
  [46, 98, "#c2b0ff"], [64, 99, "#ffb48f"], [82, 97, "#ff9ccb"],
  [36, 84, "#8fdcb5"], [54, 85, "#9ccfff"], [72, 84, "#ffe07a"], [89, 83, "#c2b0ff"],
  [44, 70, "#ffb48f"], [62, 71, "#ff9ccb"], [80, 69, "#8fdcb5"],
  [37, 56, "#ffe07a"], [55, 57, "#c2b0ff"], [73, 56, "#9ccfff"], [90, 55, "#ffb48f"],
];

function Jar({ fill, size = 120 }: { fill: number; size?: number }) {
  const id = useId().replace(/:/g, "");
  const top = 122 - fill * 78; // the sweets reach from the jar floor (y 122) up to its neck (y 44)
  return (
    <svg width={size} height={size} viewBox="0 0 128 132" aria-hidden="true" className="ih-jar">
      <defs>
        <clipPath id={`c${id}`}><path d="M28 44h72v62a20 20 0 0 1-20 20H48a20 20 0 0 1-20-20z" /></clipPath>
      </defs>
      <rect x="40" y="16" width="48" height="16" rx="6" fill="#ff9ccb" stroke="#ffffff" strokeWidth="3" />
      <rect x="34" y="30" width="60" height="12" rx="6" fill="#ffd1e6" stroke="#ffffff" strokeWidth="3" />
      <path d="M28 44h72v62a20 20 0 0 1-20 20H48a20 20 0 0 1-20-20z" fill="#ffffff" opacity="0.85" stroke="#ece5ff" strokeWidth="4" />
      <g clipPath={`url(#c${id})`}>
        {SWEETS.filter(([, y]) => y - 8 >= top).map(([x, y, c], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="9" fill={c} stroke="#ffffff" strokeWidth="2" />
            <path d={`M${x - 4} ${y - 3}q3 -3 6 -1`} stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
          </g>
        ))}
      </g>
      <path d="M38 54v44" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      <g transform="translate(64 34)">
        <circle cx="-5" cy="0" r="1.8" fill="#4a3550" /><circle cx="5" cy="0" r="1.8" fill="#4a3550" />
        <path d="M-3 3q3 3 6 0" stroke="#4a3550" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * The daily candy jar: today's XP against a daily target of 50. Every XP point comes from the published XP table
 * (a first-time correct answer, a finished session and so on), so the jar fills only with real learning.
 */
export function CandyJar() {
  const { tx, lang, account } = useLearner();
  const [xp, setXp] = useState<number | null>(null);
  useEffect(() => {
    if (!account) return;
    void call(getTopStats()).then((r) => r.ok && setXp(r.xpToday));
  }, [account]);
  if (xp === null) return null;
  const j = jarFill(xp);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const line = j.full
    ? tx("Jar full! Jolly is trying very hard not to eat it.", "বয়াম ভর্তি! জলি খুব চেষ্টা করছে না খেতে।")
    : j.xp === 0
      ? tx("An empty jar. Sad. One right answer adds the first sweets.", "খালি বয়াম। মন খারাপ। একটা সঠিক উত্তরেই প্রথম ক্যান্ডি পড়বে।")
      : tx(`${j.left} XP more and it's full to the lid.`, `আর ${N(j.left)} XP হলেই ঢাকনা পর্যন্ত ভর্তি।`);
  return (
    <section className={`ih-pcard ih-jar-card flex items-center gap-5 p-5 ${j.full ? "is-full" : ""}`} data-testid="candy-jar" data-xp={j.xp} data-full={j.full ? "1" : "0"} aria-labelledby="jar-h">
      <Jar fill={j.fill} />
      <div className="min-w-0 flex-1 space-y-2">
        <h2 id="jar-h" className="font-display text-[18px] font-bold">{tx("Today's candy jar", "আজকের ক্যান্ডির বয়াম")}</h2>
        <p className="text-[15px] font-semibold tabular-nums text-ink">{tx(`${j.xp} of ${j.target} XP`, `${N(j.target)} XP-এর ${N(j.xp)}`)}</p>
        <span className="ih-jar-bar block" role="progressbar" aria-label={tx("Today's XP", "আজকের XP")} aria-valuemin={0} aria-valuemax={j.target} aria-valuenow={Math.min(j.xp, j.target)}>
          <i style={{ width: `${Math.round(j.fill * 100)}%` }} />
        </span>
        <p className="text-[14px] text-ink-mid">{line}</p>
        {!j.full && <Link to="/practice" className="inline-block text-[14px] font-semibold text-pink-text underline-offset-4 hover:underline">{tx("Earn XP now", "এখনই XP পাও")}</Link>}
      </div>
    </section>
  );
}
