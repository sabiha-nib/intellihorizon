import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { Confetti } from "../components/universe/Confetti";
import { Mascot } from "../components/universe/Mascot";
import { Frame } from "../components/universe/Shell";
import { PageTitle } from "../components/universe/ui";
import { requireAccount } from "../lib/guard";
import { FOCUS_MINUTES, focusDone, logFocus, readFocus, remaining, type FocusLog } from "../lib/learning/focus";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/focus")({
  beforeLoad: () => requireAccount("/focus"),
  head: () => ({ meta: [{ title: "Focus timer | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Focus,
});

const today = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const RUN_KEY = "ih-focus-run-v1";

const DURING: [string, string][] = [
  ["Shh. I'm being very quiet. Mostly.", "চুপ। আমি খুব চুপচাপ আছি। মোটামুটি।"],
  ["Phone face down? Good. Brain face up.", "ফোন উল্টে রেখেছ? ভালো। মস্তিষ্ক সোজা।"],
  ["One page at a time. I'll keep the clock.", "একটা একটা পাতা। ঘড়ি আমি দেখছি।"],
];

/**
 * Candy Focus Timer: pick 10, 15 or 25 minutes and study; Jolly keeps the time and celebrates at the end. A finished
 * timer is counted on this device only and gives no XP: XP comes from answers and sessions, which the timer can't check.
 */
function Focus() {
  const { tx, lang, account } = useLearner();
  const [mins, setMins] = useState<number>(25);
  const [run, setRun] = useState<{ at: number; mins: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState(false);
  const [log, setLog] = useState<FocusLog | null>(null);
  const logged = useRef(false);
  const uid = account?.username ?? "";
  useEffect(() => {
    if (!uid) return;
    setLog(readFocus(uid, today()));
    try {
      const r = JSON.parse(sessionStorage.getItem(RUN_KEY) ?? "null") as { at: number; mins: number } | null;
      if (r) setRun(r);
    } catch { /* ignore */ }
  }, [uid]);
  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [run]);
  useEffect(() => {
    if (run && focusDone(run.at, run.mins, now) && !logged.current) {
      logged.current = true;
      setLog(logFocus(uid, today(), run.mins));
      sessionStorage.removeItem(RUN_KEY);
      setRun(null);
      setDone(true);
    }
  }, [run, now, uid]);
  const pick = (m: number) => { setMins(m); setDone(false); };
  const start = () => {
    const r = { at: Date.now(), mins };
    logged.current = false;
    setDone(false);
    setNow(r.at);
    setRun(r);
    try { sessionStorage.setItem(RUN_KEY, JSON.stringify(r)); } catch { /* ignore */ }
  };
  const stop = () => { setRun(null); sessionStorage.removeItem(RUN_KEY); };
  const left = run ? remaining(run.at, run.mins, now) : done ? 0 : mins * 60_000;
  const total = (run?.mins ?? mins) * 60_000;
  const frac = 1 - left / total;
  const mm = Math.floor(left / 60_000), ss = Math.floor((left % 60_000) / 1000);
  const clock = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const R = 88, C = 2 * Math.PI * R;
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-8">
        <PageTitle icon="plan" title={tx("Focus timer", "ফোকাস টাইমার")} sub={tx("Study for a set time while Jolly keeps the clock. Finished timers are counted on this device; they don't give XP, because XP comes from answers the app can check.", "নির্দিষ্ট সময় পড়ো, জলি ঘড়ি দেখবে। শেষ হওয়া টাইমার এই ডিভাইসে গোনা হয়; এতে XP নেই, কারণ XP আসে অ্যাপ যাচাই করতে পারে এমন উত্তর থেকে।")} />
        <section className="ih-pcard ih-focus flex flex-col items-center gap-5 p-6" data-testid="focus" data-state={run ? "running" : done ? "done" : "idle"}>
          {done && <Confetti />}
          <div className="ih-focus-ring" role="timer" aria-live="off" aria-label={tx(`${mm} minutes ${ss} seconds left`, `${N(mm)} মিনিট ${N(ss)} সেকেন্ড বাকি`)}>
            <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden="true">
              <circle cx="110" cy="110" r={R} fill="none" stroke="#ffe1ef" strokeWidth="16" />
              <circle cx="110" cy="110" r={R} fill="none" stroke="url(#focusg)" strokeWidth="16" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 110 110)" />
              <defs><linearGradient id="focusg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9ccb" /><stop offset="0.5" stopColor="#c2b0ff" /><stop offset="1" stopColor="#8fdcb5" /></linearGradient></defs>
            </svg>
            <span className="ih-focus-mascot"><Mascot size={84} mood={done ? "cheer" : run ? "thinking" : "happy"} /></span>
          </div>
          <p className="font-display text-[40px] font-bold tabular-nums" data-testid="focus-clock">{lang === "bn" ? clock.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]) : clock}</p>
          {done ? (
            <p className="ih-says-bubble !ml-0" data-testid="focus-done"><b className="ih-says-name">{tx("Jolly", "জলি")}</b>{tx("Focus session done! Now let's prove it: answer a few questions.", "ফোকাস সেশন শেষ! এবার প্রমাণ করো: কয়েকটা প্রশ্নের উত্তর দাও।")}</p>
          ) : run ? (
            <p className="text-[15px] text-ink-mid">{tx(DURING[Math.floor(now / 20000) % DURING.length][0], DURING[Math.floor(now / 20000) % DURING.length][1])}</p>
          ) : (
            <div className="flex gap-2" role="radiogroup" aria-label={tx("Minutes", "মিনিট")}>
              {FOCUS_MINUTES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mins === m} onClick={() => pick(m)} className={`ih-focus-pick ${mins === m ? "is-on" : ""}`} data-min={m}>{tx(`${m} min`, `${N(m)} মিনিট`)}</button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {run ? (
              <button type="button" onClick={stop} className="ih-btn-quiet h-11 px-5" data-testid="focus-stop">{tx("Stop", "থামাও")}</button>
            ) : (
              <button type="button" onClick={start} className="ih-cta h-11 px-6" data-testid="focus-start">{done ? tx("Another round", "আরেক রাউন্ড") : tx("Start focusing", "ফোকাস শুরু")}</button>
            )}
            {done && <Link to="/practice" className="ih-btn-quiet inline-flex h-11 items-center px-5">{tx("Answer questions", "প্রশ্নের উত্তর দাও")}</Link>}
          </div>
        </section>
        {log && (
          <dl className="grid grid-cols-3 gap-3" data-testid="focus-log">
            {[[tx("Today", "আজ"), N(log.today)], [tx("All timers", "সব টাইমার"), N(log.sessions)], [tx("Minutes focused", "ফোকাসের মিনিট"), N(log.minutes)]].map(([k, v]) => (
              <div key={k} className="ih-pcard p-4 text-center"><dt className="text-[13px] text-ink-mid">{k}</dt><dd className="mt-1 font-display text-[24px] font-bold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        )}
      </div>
    </Frame>
  );
}
