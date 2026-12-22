import { useEffect, useState } from "react";

import { call } from "../auth/messages";
import { getWeekSweets } from "../../lib/api/universe.functions";
import { useLearner } from "../../lib/store";

type Data = Extract<Awaited<ReturnType<typeof getWeekSweets>>, { ok: true }>;
const COLOURS = ["#ff9ccb", "#ffe07a", "#8fdcb5", "#9ccfff", "#c2b0ff", "#ffb48f", "#ff9ccb"];

/** "My week in sweets": a lollipop for each of the last seven days, as tall as the XP earned that day. */
export function WeekSweets() {
  const { tx, lang, account } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    if (!account) return;
    void call(getWeekSweets()).then((r) => r.ok && setD(r as Data));
  }, [account]);
  if (!d) return null;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const wd = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "UTC" });
  const diff = d.total - d.lastWeek;
  const verdict = d.total === 0
    ? tx("No sweets this week yet. One right answer plants the first lollipop.", "এই সপ্তাহে এখনো কোনো ক্যান্ডি নেই। একটা সঠিক উত্তরেই প্রথম ললিপপ।")
    : diff > 0
      ? tx(`${diff} XP more than last week. Jolly approves.`, `গত সপ্তাহের চেয়ে ${N(diff)} XP বেশি। জলি খুশি।`)
      : diff === 0
        ? tx("Exactly the same as last week. Suspiciously consistent.", "গত সপ্তাহের সমান। সন্দেহজনকভাবে নিয়মিত।")
        : tx(`${-diff} XP behind last week. Plenty of week left.`, `গত সপ্তাহের চেয়ে ${N(-diff)} XP কম। সপ্তাহে এখনো অনেক সময়।`);
  return (
    <section className="ih-pcard ih-week p-5" data-testid="week-sweets" data-total={d.total} aria-labelledby="wk-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="wk-h" className="font-display text-[18px] font-bold">{tx("My week in sweets", "আমার সপ্তাহের ক্যান্ডি")}</h2>
        <p className="text-[14px] font-semibold tabular-nums">{tx(`${d.total} XP in 7 days`, `৭ দিনে ${N(d.total)} XP`)}</p>
      </div>
      <ol className="ih-week-bars mt-4" aria-label={tx("XP each day", "প্রতিদিনের XP")}>
        {d.days.map((x, i) => {
          const h = x.xp === 0 ? 0 : Math.max(14, Math.round((x.xp / d.max) * 100));
          const today = x.day === d.today;
          return (
            <li key={x.day} className={today ? "is-today" : ""} aria-label={tx(`${wd(x.day)}: ${x.xp} XP`, `${wd(x.day)}: ${N(x.xp)} XP`)}>
              <span className="ih-week-stick" style={{ height: `${h}%`, ["--c" as string]: COLOURS[i] }}>
                {x.xp > 0 && <i className="ih-week-pop" />}
              </span>
              <span className="ih-week-xp tabular-nums">{x.xp > 0 ? N(x.xp) : ""}</span>
              <span className="ih-week-day">{today ? tx("Today", "আজ") : wd(x.day)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[14px] text-ink-mid">{verdict}</p>
    </section>
  );
}
