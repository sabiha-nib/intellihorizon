import { Link, createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { BossArt, Heart, Star } from "../components/universe/BossArt";
import { Confetti } from "../components/universe/Confetti";
import { MascotSays } from "../components/universe/Mascot";
import { SubjectPic } from "../components/universe/ModulePics";
import { Frame } from "../components/universe/Shell";
import { Loading, PageTitle } from "../components/universe/ui";
import { answerQuiz, bossHome, finishBoss, getQuiz, startBoss } from "../lib/api/quiz.functions";
import { SUBJECTS } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
import { BOSS_HEARTS, bossOutcome } from "../lib/learning/boss";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/boss")({
  beforeLoad: () => requireAccount("/boss"),
  head: () => ({ meta: [{ title: "Boss Battles | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: BossPage,
});

type Home = Extract<Awaited<ReturnType<typeof bossHome>>, { ok: true }>;
type Boss = Home["bosses"][number];
type Quiz = Extract<Awaited<ReturnType<typeof getQuiz>>, { ok: true }>;
type Done = Extract<Awaited<ReturnType<typeof finishBoss>>, { ok: true }>;

const TAUNTS = [
  ["You'll never answer me! ...Will you?", "তুমি আমার উত্তর দিতে পারবে না! ...পারবে নাকি?"],
  ["I'm made of pure sugar and tricky questions.", "আমি খাঁটি চিনি আর কঠিন প্রশ্ন দিয়ে তৈরি।"],
  ["Ow! That one was actually right.", "উফ! ওটা তো আসলেই ঠিক ছিল।"],
  ["Lucky guess. Try that again.", "ভাগ্যে মিলে গেছে। আবার পারো তো দেখি।"],
] as const;

/**
 * Boss Battles: each chapter's candy monster. Right answers hit it, wrong answers cost hearts (three in all).
 * The server replays the battle from the recorded answers to decide the outcome. Rules: lib/learning/boss.ts.
 */
function BossPage() {
  const { tx, t, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const [home, setHome] = useState<Home | null>(null);
  const [fight, setFight] = useState<{ boss: Boss; quiz: Quiz; hp: number } | null>(null);
  const [done, setDone] = useState<{ boss: Boss; d: Done } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => void call(bossHome()).then((r) => r.ok && setHome(r as Home)), []);
  useEffect(load, [load]);

  const begin = async (b: Boss) => {
    setError(null);
    setDone(null);
    const r = await call(startBoss({ data: { chapterId: b.chapterId } }));
    if (!r.ok) return setError(tx("Couldn't start the battle. Try again in a moment.", "লড়াই শুরু করা গেল না। একটু পরে আবার চেষ্টা করো।"));
    const q = await call(getQuiz({ data: { id: r.id } }));
    if (!q.ok) return setError(tx("Couldn't load the questions. Try again.", "প্রশ্ন লোড হলো না। আবার চেষ্টা করো।"));
    setFight({ boss: b, quiz: q as Quiz, hp: r.hp });
    window.scrollTo({ top: 0 });
  };
  const end = useCallback(async (b: Boss, id: string) => {
    const r = await call(finishBoss({ data: { id } }));
    setFight(null);
    if (r.ok) setDone({ boss: b, d: r as Done });
    load();
  }, [load]);

  if (!home) return <Frame><Loading label={tx("Loading", "লোড হচ্ছে")} /></Frame>;
  const subjects = [...new Set(home.bosses.map((b) => b.subject))];
  return (
    <Frame>
      <div className="mx-auto max-w-4xl space-y-6">
        {fight ? (
          <Battle key={fight.quiz.set.id} boss={fight.boss} quiz={fight.quiz} hp={fight.hp} onEnd={() => void end(fight.boss, fight.quiz.set.id)} />
        ) : done ? (
          <Result boss={done.boss} d={done.d} onAgain={() => void begin(done.boss)} onMap={() => setDone(null)} />
        ) : (
          <>
            <PageTitle icon="arena" title={tx("Boss Battles", "বস ব্যাটল")} sub={tx(`Every chapter has a candy monster. Right answers hit it; a wrong answer costs a heart. You have ${BOSS_HEARTS}.`, `প্রতিটি অধ্যায়ে একটি ক্যান্ডি দানব আছে। সঠিক উত্তরে আঘাত লাগে; ভুল উত্তরে একটি হৃদয় যায়। তোমার আছে ${N(BOSS_HEARTS)}টি।`)} />
            <div className="ih-boss-tally" data-testid="boss-tally">
              <span><b className="tabular-nums">{N(home.defeated)}</b> {tx(`of ${home.bosses.length} bosses defeated`, `/${N(home.bosses.length)}টি বস হারিয়েছ`)}</span>
              <span className="flex gap-1" aria-hidden="true">{Array.from({ length: BOSS_HEARTS }, (_, i) => <Heart key={i} full size={22} />)}</span>
            </div>
            {error && <p role="alert" className="text-[14px] font-semibold">{error}</p>}
            {home.bosses.length === 0 ? (
              <div className="ih-pcard p-6 text-center" data-testid="boss-empty">
                <p className="font-semibold">{tx("No chapter in your class has enough checked questions for a boss yet.", "তোমার শ্রেণির কোনো অধ্যায়ে এখনো বসের জন্য যথেষ্ট যাচাই করা প্রশ্ন নেই।")}</p>
                <Link to="/quiz" className="mt-2 inline-block font-semibold text-pink-text underline">{tx("Practise in IntelliQuiz", "IntelliQuiz-এ অনুশীলন করো")}</Link>
              </div>
            ) : (
              subjects.map((sub) => {
                const label = SUBJECTS.find((s) => s.id === sub)?.label;
                return (
                  <section key={sub} aria-labelledby={`bs-${sub}`} className="space-y-3">
                    <h2 id={`bs-${sub}`} className="flex items-center gap-2 font-display text-[19px] font-bold"><SubjectPic id={sub} size={24} />{label ? t(label) : sub}</h2>
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="boss-list">
                      {home.bosses.filter((b) => b.subject === sub).map((b) => (
                        <li key={b.chapterId} className={`ih-boss-card ${b.wins ? "is-beaten" : ""}`} data-chapter={b.chapterId} data-wins={b.wins} data-stars={b.stars}>
                          <BossArt look={b.boss.look} hue={b.boss.hue} size={112} />
                          <p className="ih-boss-name">{tx(b.boss.en, b.boss.bn)}</p>
                          <p className="line-clamp-2 text-[13px] text-ink-mid">{tx(`Chapter ${b.position}`, `অধ্যায় ${N(b.position)}`)}: {b.chapter}</p>
                          <p className="text-[12px] font-semibold text-ink-low">{tx(`${b.hp} HP`, `${N(b.hp)} HP`)}{b.tries ? ` · ${tx(`${b.wins} of ${b.tries} won`, `${N(b.tries)}টির ${N(b.wins)}টি জয়`)}` : ""}</p>
                          <span className="flex gap-0.5" aria-label={tx(`${b.stars} of 3 stars`, `৩টির মধ্যে ${N(b.stars)} তারা`)}>{[1, 2, 3].map((n) => <Star key={n} on={b.stars >= n} size={20} />)}</span>
                          <button type="button" className="ih-boss-go" onClick={() => void begin(b)} data-testid="boss-fight">{b.wins ? tx("Rematch", "আবার লড়ো") : tx("Fight", "লড়ো")}</button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })
            )}
            <MascotSays lines={[["Bosses look scary, but they're mostly sugar. Read each question twice and you'll be fine.", "বসদের ভয়ংকর দেখায়, কিন্তু ওরা বেশিরভাগই চিনি। প্রতিটি প্রশ্ন দুবার পড়ো, ঠিক পারবে।"], ["Three stars means no mistakes. One star still means you won, and that counts!", "তিন তারা মানে কোনো ভুল নেই। এক তারাও মানে তুমি জিতেছ, সেটাই আসল!"]]} seed={home.defeated} size={64} />
          </>
        )}
      </div>
    </Frame>
  );
}

function Battle({ boss, quiz, hp, onEnd }: { boss: Boss; quiz: Quiz; hp: number; onEnd: () => void }) {
  const { tx, t, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const qs = quiz.questions;
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [typed, setTyped] = useState("");
  const [fb, setFb] = useState<{ correct: boolean; pick: string; answer: string | null; explanation: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  // An answer the checker can't read (wrong format) is sent back to fix, not counted: no heart is lost.
  const [err, setErr] = useState<string | null>(null);
  const ended = useRef(false);
  const o = bossOutcome(results, hp);
  const q = qs[i];
  const left = hp - o.hits;

  const answer = async (response: string) => {
    if (!q || busy || fb || !response.trim()) return;
    setBusy(true);
    setErr(null);
    const r = await call(answerQuiz({ data: { id: quiz.set.id, questionId: q.id, response, flagged: false, check: true } }));
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    if (!r.result) return setErr("unknown");
    setResults((x) => [...x, r.result!.correct]);
    setFb({ correct: r.result.correct, pick: response, answer: r.result.correctAnswer ?? null, explanation: r.result.explanation ?? null });
  };
  const next = () => {
    const after = bossOutcome(results, hp);
    if (after.over || i + 1 >= qs.length) {
      if (!ended.current) { ended.current = true; onEnd(); }
      return;
    }
    setFb(null);
    setErr(null);
    setTyped("");
    setI(i + 1);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (fb && e.key === "Enter") { e.preventDefault(); next(); return; }
      const n = Number(e.key);
      if (!fb && q?.type === "mcq" && q.options && n >= 1 && n <= q.options.length) void answer(q.options[n - 1].id);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  if (!q) return null;
  return (
    <section className="space-y-4" data-testid="boss-battle" data-hits={o.hits} data-hearts={o.hearts}>
      <div className={`ih-boss-stage ${fb ? (fb.correct ? "is-hit" : "is-miss") : ""}`}>
        <div className="flex items-center justify-between gap-3">
          <span className="flex gap-1" data-testid="boss-hearts" aria-label={tx(`${o.hearts} hearts left`, `${N(o.hearts)}টি হৃদয় বাকি`)}>
            {Array.from({ length: BOSS_HEARTS }, (_, k) => <Heart key={k} full={k < o.hearts} />)}
          </span>
          <span className="ih-boss-name">{tx(boss.boss.en, boss.boss.bn)}</span>
        </div>
        <div className="relative mx-auto w-fit">
          <BossArt look={boss.boss.look} hue={boss.boss.hue} size={150} hurt={!!fb?.correct} beaten={o.won} />
          {fb?.correct && <span key={results.length} className="ih-boss-dmg" aria-hidden="true">-1</span>}
        </div>
        <p className="ih-boss-taunt" aria-live="polite">{fb ? (fb.correct ? tx(TAUNTS[2][0], TAUNTS[2][1]) : tx("Ha! Missed me!", "হা! লাগেনি!")) : tx(TAUNTS[i % 2][0], TAUNTS[i % 2][1])}</p>
        <div className="ih-boss-hp" role="progressbar" aria-valuemin={0} aria-valuemax={hp} aria-valuenow={left} aria-label={tx("Boss health", "বসের শক্তি")}>
          <span style={{ width: `${(left / hp) * 100}%` }} />
        </div>
        <p className="text-center text-[13px] font-bold tabular-nums" data-testid="boss-hp">{tx(`${left} / ${hp} HP`, `${N(left)} / ${N(hp)} HP`)}</p>
      </div>
      <div className="ih-pcard p-5 sm:p-6">
        <p className="whitespace-pre-line text-[18px] font-semibold leading-snug" lang={q.language === "bn" ? "bn" : "en"} data-testid="boss-prompt">{q.prompt}</p>
        {q.type === "mcq" && q.options ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {q.options.map((op, k) => {
              const st = fb ? (fb.pick === op.id ? (fb.correct ? "is-right" : "is-wrong") : !fb.correct && fb.answer && op.text.trim() === fb.answer.trim() ? "is-answer" : "") : "";
              return (
                <button key={op.id} type="button" className={`ih-rush-opt ${st}`} onClick={() => void answer(op.id)} disabled={!!fb || busy} data-testid="boss-option">
                  <span className="ih-rush-key" aria-hidden="true">{N(k + 1)}</span>
                  <span className="min-w-0 text-left">{op.text}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <form className="mt-5 flex flex-wrap items-center gap-3" onSubmit={(e) => { e.preventDefault(); void answer(typed); }}>
            <label className="sr-only" htmlFor="boss-in">{tx("Your answer", "তোমার উত্তর")}</label>
            <input id="boss-in" className="ih-boss-input" value={typed} onChange={(e) => { setTyped(e.target.value); setErr(null); }} disabled={!!fb || busy} inputMode={q.type === "numeric" ? "decimal" : "text"} autoComplete="off" autoFocus data-testid="boss-input" placeholder={tx("Type your answer", "উত্তর লেখো")} />
            {q.unit && <span className="font-semibold text-ink-mid">{q.unit}</span>}
            <button type="submit" className="ih-boss-go" disabled={!!fb || busy || !typed.trim()} data-testid="boss-hit">{tx("Hit!", "আঘাত!")}</button>
          </form>
        )}
        {err && !fb && <p role="alert" className="mt-3 text-[14px] font-semibold text-[#a8326e]" data-testid="boss-error">{t(msg(err) ?? msg("unknown")!)}</p>}
        {fb && (
          <div className={`ih-boss-fb ${fb.correct ? "is-right" : "is-wrong"}`} role="status" data-testid="boss-feedback" data-correct={fb.correct ? "1" : "0"}>
            <p className="font-bold">{fb.correct ? tx("Direct hit!", "সরাসরি আঘাত!") : tx("Ouch, a heart lost.", "উফ, একটি হৃদয় গেল।")}</p>
            {!fb.correct && fb.answer && <p className="mt-1 text-[14px]">{tx("Answer", "উত্তর")}: <b>{fb.answer}</b></p>}
            {!fb.correct && fb.explanation && <p className="mt-1 whitespace-pre-line text-[14px] text-ink-mid">{fb.explanation}</p>}
            <button type="button" className="ih-boss-go mt-3" onClick={next} data-testid="boss-next" autoFocus>
              {o.won ? tx("Finish it!", "শেষ করো!") : o.over ? tx("See the result", "ফলাফল দেখো") : tx("Next", "পরের প্রশ্ন")}
            </button>
          </div>
        )}
      </div>
      <button type="button" className="mx-auto block text-[14px] font-semibold text-ink-mid underline" onClick={() => { if (!ended.current) { ended.current = true; onEnd(); } }} data-testid="boss-flee">{tx("Run away", "পালাও")}</button>
    </section>
  );
}

function Result({ boss, d, onAgain, onMap }: { boss: Boss; d: Done; onAgain: () => void; onMap: () => void }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  return (
    <section className="space-y-5" data-testid="boss-result" data-won={d.won ? "1" : "0"} data-stars={d.stars} data-first={d.firstWin ? "1" : "0"}>
      <div className={`ih-boss-stage relative overflow-hidden text-center ${d.won ? "is-won" : ""}`}>
        {d.won && <Confetti big />}
        <p className="ih-rush-kicker">{d.won ? (d.firstWin ? tx("Boss defeated for the first time!", "প্রথমবার বস হারালে!") : tx("Boss defeated!", "বস হেরে গেছে!")) : tx("The boss got away", "বস পালিয়ে গেল")}</p>
        <div className="mx-auto w-fit"><BossArt look={boss.boss.look} hue={boss.boss.hue} size={150} beaten={d.won} /></div>
        <p className="ih-boss-name">{tx(boss.boss.en, boss.boss.bn)}</p>
        {d.won && <span className="mt-2 flex justify-center gap-1" aria-label={tx(`${d.stars} of 3 stars`, `৩টির মধ্যে ${N(d.stars)} তারা`)}>{[1, 2, 3].map((n) => <Star key={n} on={d.stars >= n} size={36} />)}</span>}
        <dl className="ih-rush-stats mt-3">
          <div><dt>{tx("Hits", "আঘাত")}</dt><dd className="tabular-nums">{N(d.hits)}/{N(d.hp)}</dd></div>
          <div><dt>{tx("Hearts left", "হৃদয় বাকি")}</dt><dd className="tabular-nums">{N(d.hearts)}</dd></div>
          <div><dt>{tx("XP earned", "XP পেয়েছ")}</dt><dd className="tabular-nums">+{N(d.xp)}</dd></div>
        </dl>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="ih-boss-go" onClick={onAgain} data-testid="boss-again">{d.won ? tx("Rematch for more stars", "আরও তারার জন্য আবার লড়ো") : tx("Try again", "আবার চেষ্টা করো")}</button>
          <button type="button" className="ih-rush-ghost" onClick={onMap} data-testid="boss-map">{tx("All bosses", "সব বস")}</button>
        </div>
      </div>
      <MascotSays
        lines={d.won ? [["You beat it! It's now a very embarrassed pile of candy.", "তুমি জিতেছ! ও এখন খুব লজ্জিত এক স্তূপ ক্যান্ডি।"]] : [["Bosses always come back for a rematch. Read the answers below and you'll beat it next time.", "বসরা সবসময় আবার লড়তে ফেরে। নিচের উত্তরগুলো পড়ে নাও, পরেরবার জিতবে।"]]}
        seed={d.hits} size={64} mood={d.won ? "cheer" : "oops"}
      />
      {d.missed.length > 0 && (
        <section aria-labelledby="bm-h" className="space-y-3" data-testid="boss-missed">
          <h2 id="bm-h" className="font-display text-[18px] font-bold">{tx("Worth another look", "আরেকবার দেখার মতো")}</h2>
          <ul className="space-y-2">
            {d.missed.map((m) => (
              <li key={m.id} className="ih-pcard p-4 text-[14px]">
                <p className="whitespace-pre-line font-semibold">{m.prompt}</p>
                <p className="mt-1 text-ink-mid">{tx("Answer", "উত্তর")}: <b className="text-ink">{m.correctAnswer}</b></p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
