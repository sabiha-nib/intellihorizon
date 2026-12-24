import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { call } from "../components/auth/messages";
import { Confetti } from "../components/universe/Confetti";
import { MascotSays } from "../components/universe/Mascot";
import { Frame } from "../components/universe/Shell";
import { Loading } from "../components/universe/ui";
import { answerQuiz, finishRush, getQuiz, rushDuel, rushStats, startDuel, startRush } from "../lib/api/quiz.functions";
import { requireAccount } from "../lib/guard";
import { RUSH_SECONDS, rushCombo, rushTitle } from "../lib/learning/rush";
import { useLearner } from "../lib/store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/rush")({
  validateSearch: (s: Record<string, unknown>): { duel?: string } => (UUID.test(String(s.duel ?? "")) ? { duel: String(s.duel) } : {}),
  beforeLoad: ({ search }) => requireAccount(search.duel ? `/rush?duel=${search.duel}` : "/rush"),
  head: () => ({ meta: [{ title: "Candy Rush | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Rush,
});

type Stats = Extract<Awaited<ReturnType<typeof rushStats>>, { ok: true }>;
type Quiz = Extract<Awaited<ReturnType<typeof getQuiz>>, { ok: true }>;
type Done = Extract<Awaited<ReturnType<typeof finishRush>>, { ok: true }>;
type Q = Quiz["questions"][number];
type Duel = Extract<Awaited<ReturnType<typeof rushDuel>>, { ok: true }>;

const SAYS = {
  lobby: [["Sixty seconds, as many right answers as you can. I'll hold your candy.", "ষাট সেকেন্ড, যত বেশি সঠিক উত্তর পারো। তোমার ক্যান্ডি আমি ধরে রাখছি।"], ["Fast fingers, sweet brain. Ready when you are.", "দ্রুত আঙুল, মিষ্টি মাথা। তুমি তৈরি হলেই শুরু।"]],
  best: [["NEW RECORD! I'm telling everyone. Well, everyone who's a jelly bean.", "নতুন রেকর্ড! সবাইকে বলে দেব। মানে, যারা জেলি বিন তাদের।"]],
  ok: [["Nice round! Every right answer here counts in your book too.", "দারুণ রাউন্ড! এখানের প্রতিটি সঠিক উত্তর তোমার পড়াতেও গোনা হয়।"], ["The candy jar is happier than before. One more?", "ক্যান্ডির বয়াম আগের চেয়ে খুশি। আরেকবার?"]],
  zero: [["Zero is just a donut-shaped start. Try a calmer round, accuracy beats speed.", "শূন্য মানে ডোনাট আকারের শুরু। শান্তভাবে আবার চেষ্টা করো, দ্রুততার চেয়ে নির্ভুলতা ভালো।"]],
} as const;

/**
 * Candy Rush: a 60-second speed round. Questions are the student's own multiple-choice questions, each answer is
 * graded on the server (normal XP), and the score is what the server counted in time. Rules: lib/learning/rush.ts.
 */
function Rush() {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const [stats, setStats] = useState<Stats | null>(null);
  const [phase, setPhase] = useState<"lobby" | "count" | "play" | "done">("lobby");
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(3);
  const loadedAt = useRef(0);
  const { duel: duelId } = Route.useSearch();
  const navigate = useNavigate();
  const [duel, setDuel] = useState<Duel | "missing" | null>(null);
  const loadDuel = useCallback(() => {
    if (!duelId) return setDuel(null);
    void call(rushDuel({ data: { id: duelId } })).then((r) => setDuel(r.ok ? (r as Duel) : "missing"));
  }, [duelId]);
  useEffect(loadDuel, [loadDuel]);
  const loadStats = useCallback(() => void call(rushStats()).then((r) => r.ok && setStats(r as Stats)), []);
  useEffect(loadStats, [loadStats]);

  const begin = async (asDuel = false) => {
    setError(null);
    setDone(null);
    const r = asDuel && duelId ? await call(startDuel({ data: { id: duelId } })) : await call(startRush());
    if (!r.ok) {
      const why: Record<string, [string, string]> = {
        already_played: ["You've already played this duel. Each duel is one try.", "এই ডুয়েল তুমি আগেই খেলেছ। প্রতিটি ডুয়েলে একবারই সুযোগ।"],
        other_class: ["This duel is for another class's questions.", "এই ডুয়েল অন্য শ্রেণির প্রশ্নের।"],
        own_round: ["That's your own round. Send the link to a friend instead.", "এটা তোমার নিজের রাউন্ড। লিংকটা বরং বন্ধুকে পাঠাও।"],
        no_questions: ["Some of that round's questions have been retired, so this duel can't be played fairly.", "ওই রাউন্ডের কিছু প্রশ্ন সরানো হয়েছে, তাই এই ডুয়েল ন্যায্যভাবে খেলা যাবে না।"],
      };
      const w = why[(r as { code?: string }).code ?? ""];
      return setError(w ? tx(w[0], w[1]) : tx("Couldn't start a round. Try again in a moment.", "রাউন্ড শুরু করা গেল না। একটু পরে আবার চেষ্টা করো।"));
    }
    const q = await call(getQuiz({ data: { id: r.id } }));
    if (!q.ok) return setError(tx("Couldn't load the questions. Try again.", "প্রশ্ন লোড হলো না। আবার চেষ্টা করো।"));
    loadedAt.current = Date.now();
    setQuiz(q as Quiz);
    setCount(3);
    setPhase("count");
  };
  // 3, 2, 1, go: short, because the round's 60 seconds are already running on the server.
  useEffect(() => {
    if (phase !== "count") return;
    if (count === 0) return setPhase("play");
    const t = setTimeout(() => setCount((c) => c - 1), 500);
    return () => clearTimeout(t);
  }, [phase, count]);

  const finish = useCallback(async (id: string) => {
    const r = await call(finishRush({ data: { id } }));
    if (r.ok) setDone(r as Done);
    setPhase("done");
    loadStats();
    loadDuel();
  }, [loadStats, loadDuel]);
  const toLobby = () => {
    setPhase("lobby");
    if (duelId) void navigate({ to: "/rush", search: {} });
  };

  if (!stats) return <Frame><Loading label={tx("Loading", "লোড হচ্ছে")} /></Frame>;
  return (
    <Frame>
      <div className="mx-auto max-w-2xl space-y-6">
        {phase === "lobby" && (
          <>
            {duelId && duel && <DuelCard duel={duel} error={error} onAccept={() => void begin(true)} />}
            <section className="ih-rush-hero" data-testid="rush-lobby">
              <RushArt />
              <h1 className="ih-rush-title">{tx("Candy Rush", "ক্যান্ডি রাশ")}</h1>
              <p className="ih-rush-sub">{tx(`${RUSH_SECONDS} seconds. Multiple choice from your books. Every right answer is a candy.`, `${N(RUSH_SECONDS)} সেকেন্ড। তোমার বই থেকে বহুনির্বাচনি প্রশ্ন। প্রতিটি সঠিক উত্তর একটি ক্যান্ডি।`)}</p>
              <dl className="ih-rush-stats">
                <div><dt>{tx("Personal best", "নিজের সেরা")}</dt><dd className="tabular-nums" data-testid="rush-best">{N(stats.best)}</dd></div>
                <div><dt>{tx("Rounds played", "খেলা রাউন্ড")}</dt><dd className="tabular-nums">{N(stats.plays)}</dd></div>
              </dl>
              {stats.available === 0 ? (
                <p className="text-[15px] font-semibold" data-testid="rush-empty">{tx("There are no multiple-choice questions for your class yet.", "তোমার শ্রেণির জন্য এখনো বহুনির্বাচনি প্রশ্ন নেই।")}</p>
              ) : (
                <button type="button" className="ih-rush-go" onClick={() => void begin()} data-testid="rush-start">{tx("Start the rush", "রাশ শুরু করো")}</button>
              )}
              {error && !(duelId && duel) && <p role="alert" className="mt-3 text-[14px] font-semibold">{error}</p>}
            </section>
            <MascotSays lines={SAYS.lobby} seed={stats.plays} size={64} />
            {stats.duels.length > 0 && <DuelList stats={stats} />}
            {stats.recent.length > 0 && <RecentRounds stats={stats} />}
            <ul className="grid gap-3 sm:grid-cols-3 text-[13px] text-ink-mid">
              {[
                [tx("Real questions", "সত্যিকারের প্রশ্ন"), tx("From your class's books, checked like any quiz.", "তোমার শ্রেণির বই থেকে, যেকোনো কুইজের মতোই যাচাই।")],
                [tx("Real XP", "সত্যিকারের XP"), tx("A first right answer earns XP as usual.", "প্রথমবার সঠিক উত্তরে আগের মতোই XP।")],
                [tx("Keys 1 to 4", "১ থেকে ৪ চাবি"), tx("Pick options fast with your keyboard.", "কিবোর্ড দিয়ে দ্রুত উত্তর বাছো।")],
              ].map(([h, t]) => (
                <li key={h} className="ih-pcard p-4"><b className="block text-[14px] text-ink">{h}</b>{t}</li>
              ))}
            </ul>
          </>
        )}
        {phase === "count" && (
          <div className="ih-rush-count" data-testid="rush-countdown" aria-live="assertive">
            <span key={count}>{count > 0 ? N(count) : tx("Go!", "শুরু!")}</span>
          </div>
        )}
        {phase === "play" && quiz && <Play quiz={quiz} loadedAt={loadedAt.current} onEnd={() => void finish(quiz.set.id)} />}
        {phase === "done" && <Results done={done} onAgain={() => { if (duelId) void navigate({ to: "/rush", search: {} }); void begin(); }} onLobby={toLobby} />}
      </div>
    </Frame>
  );
}

function Play({ quiz, loadedAt, onEnd }: { quiz: Quiz; loadedAt: number; onEnd: () => void }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const qs = quiz.questions.filter((q) => q.options?.length);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [flash, setFlash] = useState<{ pick: string; correct: boolean; answer: string | null } | null>(null);
  // The server's clock started with the round, before the countdown: the deadline is the seconds left when the
  // round loaded, counted from that moment, so the countdown comes out of the 60 seconds and the two clocks agree.
  const deadline = useRef(loadedAt + Math.min(RUSH_SECONDS, quiz.set.secondsLeft ?? RUSH_SECONDS) * 1000);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
  const busy = useRef(false);
  const ended = useRef(false);
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    onEnd();
  }, [onEnd]);
  useEffect(() => {
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) end();
    }, 200);
    return () => clearInterval(t);
  }, [end]);
  const q: Q | undefined = qs[i];
  const pick = useCallback(async (optionId: string) => {
    if (!q || busy.current || ended.current) return;
    busy.current = true;
    const r = await call(answerQuiz({ data: { id: quiz.set.id, questionId: q.id, response: optionId, flagged: false, check: true } }));
    const correct = !!(r.ok && r.result?.correct);
    setResults((x) => [...x, correct]);
    setFlash({ pick: optionId, correct, answer: r.ok ? (r.result?.correctAnswer ?? null) : null });
    // A right answer moves on quickly; a wrong one stays a moment so the right answer can be seen.
    setTimeout(() => {
      setFlash(null);
      busy.current = false;
      if (i + 1 >= qs.length) end();
      else setI(i + 1);
    }, correct ? 380 : 900);
  }, [q, quiz.set.id, i, qs.length, end]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (q?.options && n >= 1 && n <= q.options.length) void pick(q.options[n - 1].id);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [q, pick]);
  const score = results.filter(Boolean).length;
  const combo = rushCombo(results);
  if (!q) return null;
  return (
    <section className="space-y-4" data-testid="rush-play" data-score={score}>
      <div className="flex items-center justify-between gap-3">
        <span className="ih-rush-chip" aria-label={tx(`${score} right`, `${N(score)}টি সঠিক`)} data-testid="rush-score"><CandyDot /> <b className="tabular-nums">{N(score)}</b></span>
        {combo >= 3 && <span key={combo} className="ih-rush-combo" role="status">{tx(`${combo} in a row!`, `টানা ${N(combo)}টি!`)}</span>}
        <span className={`ih-rush-chip tabular-nums ${left <= 10 ? "is-hurry" : ""}`} data-testid="rush-clock" aria-label={tx(`${left} seconds left`, `${N(left)} সেকেন্ড বাকি`)}>0:{String(left).padStart(2, "0")}</span>
      </div>
      <div className="ih-rush-time" aria-hidden="true"><span style={{ width: `${(left / RUSH_SECONDS) * 100}%` }} /></div>
      <div className="ih-pcard p-5 sm:p-6">
        <p className="text-[13px] font-semibold text-ink-mid">{tx(`Question ${i + 1}`, `প্রশ্ন ${N(i + 1)}`)}</p>
        <p className="mt-2 whitespace-pre-line text-[18px] font-semibold leading-snug" lang={q.language === "bn" ? "bn" : "en"} data-testid="rush-prompt">{q.prompt}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {q.options!.map((o, k) => {
            const state = flash ? (flash.pick === o.id ? (flash.correct ? "is-right" : "is-wrong") : !flash.correct && flash.answer && o.text.trim() === flash.answer.trim() ? "is-answer" : "") : "";
            return (
              <button key={o.id} type="button" className={`ih-rush-opt ${state}`} onClick={() => void pick(o.id)} disabled={!!flash} data-testid="rush-option">
                <span className="ih-rush-key" aria-hidden="true">{N(k + 1)}</span>
                <span className="min-w-0 text-left">{o.text}</span>
              </button>
            );
          })}
        </div>
        {flash && !flash.correct && flash.answer && <p className="mt-3 text-[14px] font-semibold text-ink-mid" role="status">{tx(`Answer: ${flash.answer}`, `উত্তর: ${flash.answer}`)}</p>}
      </div>
      <button type="button" className="mx-auto block text-[14px] font-semibold text-ink-mid underline" onClick={end} data-testid="rush-stop">{tx("End round", "রাউন্ড শেষ করো")}</button>
    </section>
  );
}

function Results({ done, onAgain, onLobby }: { done: Done | null; onAgain: () => void; onLobby: () => void }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  if (!done) return <Loading label={tx("Counting your candy", "ক্যান্ডি গোনা হচ্ছে")} />;
  const title = rushTitle(done.score);
  return (
    <section className="space-y-5" data-testid="rush-done" data-score={done.score} data-new-best={done.newBest ? "1" : "0"}>
      <div className={`ih-rush-hero relative overflow-hidden ${done.newBest ? "is-best" : ""}`}>
        {done.newBest && <Confetti big />}
        <p className="ih-rush-kicker">{done.newBest ? tx("New personal best!", "নিজের নতুন সেরা!") : tx("Time's up!", "সময় শেষ!")}</p>
        {done.duel && <DuelVerdict mine={done.score} theirs={done.duel.theirs} outcome={done.duel.outcome} name={done.duel.owner.name} />}
        <p className="ih-rush-score tabular-nums" data-testid="rush-final">{N(done.score)}</p>
        <p className="ih-rush-sub">{tx(done.score === 1 ? "right answer" : "right answers", "টি সঠিক উত্তর")} · {tx(title.en, title.bn)}</p>
        <dl className="ih-rush-stats">
          <div><dt>{tx("Answered", "উত্তর দিয়েছ")}</dt><dd className="tabular-nums">{N(done.answered)}</dd></div>
          <div><dt>{tx("XP earned", "XP পেয়েছ")}</dt><dd className="tabular-nums">+{N(done.xp)}</dd></div>
          <div><dt>{tx("Best", "সেরা")}</dt><dd className="tabular-nums">{N(done.best)}</dd></div>
        </dl>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="ih-rush-go" onClick={onAgain} data-testid="rush-again">{tx("Play again", "আবার খেলো")}</button>
          {!done.duel && <ShareDuel id={done.id} score={done.score} />}
          <button type="button" className="ih-rush-ghost" onClick={onLobby}>{tx("Back", "ফিরে যাও")}</button>
        </div>
      </div>
      <MascotSays lines={done.newBest ? SAYS.best : done.score === 0 ? SAYS.zero : SAYS.ok} seed={done.score} size={64} mood={done.newBest ? "cheer" : done.score === 0 ? "oops" : "happy"} />
      {done.missed.length > 0 && (
        <section aria-labelledby="rush-miss-h" className="space-y-3" data-testid="rush-missed">
          <h2 id="rush-miss-h" className="font-display text-[18px] font-bold">{tx("Worth another look", "আরেকবার দেখার মতো")}</h2>
          <ul className="space-y-2">
            {done.missed.map((m) => (
              <li key={m.id} className="ih-pcard p-4 text-[14px]">
                <p className="whitespace-pre-line font-semibold">{m.prompt}</p>
                <p className="mt-1 text-ink-mid">{tx("Answer", "উত্তর")}: <b className="text-ink">{m.correctAnswer}</b></p>
              </li>
            ))}
          </ul>
          <Link to="/quiz/mistake-book" className="inline-block text-[14px] font-semibold text-pink-text underline">{tx("Practise them in the Mistake Book", "ভুলের খাতায় অনুশীলন করো")}</Link>
        </section>
      )}
    </section>
  );
}

function RecentRounds({ stats }: { stats: Stats }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const max = Math.max(1, ...stats.recent.map((r) => r.score));
  return (
    <section className="ih-pcard p-5" aria-labelledby="rush-recent-h" data-testid="rush-recent">
      <h2 id="rush-recent-h" className="font-display text-[18px] font-bold">{tx("Your latest rounds", "তোমার সাম্প্রতিক রাউন্ড")}</h2>
      <ol className="ih-rush-bars mt-4">
        {[...stats.recent].reverse().map((r) => (
          <li key={r.id} aria-label={tx(`${r.score} right of ${r.answered}`, `${N(r.answered)}টির মধ্যে ${N(r.score)}টি সঠিক`)} className={r.score === stats.best && r.score > 0 ? "is-best" : ""}>
            <span className="tabular-nums">{N(r.score)}</span>
            <i style={{ height: `${Math.max(6, (r.score / max) * 100)}%` }} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function CandyDot() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="7" fill="#ff7aa8" stroke="#ffffff" strokeWidth="2" />
      <path d="M5 12 1.5 8.5v7zM19 12l3.5-3.5v7z" fill="#ffb8da" />
      <path d="M9 9.5q2-2 4.5-1" stroke="#ffffff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** A wrapped candy with speed streaks: the Candy Rush picture. */
function RushArt() {
  return (
    <svg width="132" height="92" viewBox="0 0 132 92" aria-hidden="true" className="ih-rush-art">
      <defs>
        <linearGradient id="rushc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb8da" /><stop offset="1" stopColor="#ff7aa8" /></linearGradient>
        <linearGradient id="rushw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ffc3a6" /></linearGradient>
      </defs>
      <path d="M6 30h22M2 46h28M10 62h18" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
      <path d="M48 46 30 28v36zM104 46l18-18v36z" fill="url(#rushw)" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="76" cy="46" r="30" fill="url(#rushc)" stroke="#ffffff" strokeWidth="4" />
      <path d="M58 34q10-12 26-8M60 58q14 8 30-4" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.8" />
      <circle cx="68" cy="47" r="3" fill="#5b4466" /><circle cx="84" cy="47" r="3" fill="#5b4466" />
      <path d="M71 54q5 4 10 0" stroke="#5b4466" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const OUTCOME = {
  win: ["You won!", "তুমি জিতেছ!"],
  lose: ["So close!", "অল্পের জন্য!"],
  tie: ["A sweet tie!", "মিষ্টি ড্র!"],
} as const;

function DuelVerdict({ mine, theirs, outcome, name }: { mine: number; theirs: number; outcome: "win" | "lose" | "tie"; name: string }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  return (
    <div className={`ih-duel-verdict is-${outcome}`} data-testid="duel-verdict" data-outcome={outcome}>
      <b>{tx(OUTCOME[outcome][0], OUTCOME[outcome][1])}</b>
      <span className="ih-duel-vs">
        <span><i className="tabular-nums">{N(mine)}</i>{tx("You", "তুমি")}</span>
        <em aria-hidden="true">vs</em>
        <span><i className="tabular-nums">{N(theirs)}</i>{name}</span>
      </span>
    </div>
  );
}

/** Send a friend this round's duel link: the phone's share sheet where there is one, otherwise the clipboard. */
function ShareDuel({ id, score }: { id: string; score: number }) {
  const { tx } = useLearner();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const url = `${window.location.origin}/rush?duel=${id}`;
    const text = tx(`I got ${score} in Candy Rush. Same questions, 60 seconds. Can you beat me?`, `ক্যান্ডি রাশে আমি ${score} পেয়েছি। একই প্রশ্ন, ৬০ সেকেন্ড। আমাকে হারাতে পারবে?`);
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) return void (await navigator.share({ title: "Candy Duel", text, url }));
      await navigator.clipboard.writeText(`${text} ${url}`);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <>
      <button type="button" className="ih-rush-duel-btn" onClick={() => void share()} data-testid="duel-share" data-link={`/rush?duel=${id}`}>
        {tx("Challenge a friend", "বন্ধুকে চ্যালেঞ্জ করো")}
      </button>
      <span className="sr-only" aria-live="polite">{state === "copied" ? tx("Duel link copied", "ডুয়েল লিংক কপি হয়েছে") : ""}</span>
      {state !== "idle" && (
        <p className="w-full text-center text-[13px] font-semibold" data-testid="duel-share-note">
          {state === "copied" ? tx("Link copied! Send it to a friend in your class.", "লিংক কপি হয়েছে! তোমার শ্রেণির বন্ধুকে পাঠাও।") : tx(`Copy this link: ${window.location.origin}/rush?duel=${id}`, `এই লিংকটি কপি করো: ${window.location.origin}/rush?duel=${id}`)}
        </p>
      )}
    </>
  );
}

function DuelCard({ duel, error, onAccept }: { duel: Duel | "missing"; error: string | null; onAccept: () => void }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const body = (() => {
    if (duel === "missing") return <p className="text-[15px] font-semibold">{tx("This duel link doesn't work. Ask your friend to send it again.", "এই ডুয়েল লিংকটি কাজ করছে না। বন্ধুকে আবার পাঠাতে বলো।")}</p>;
    const who = duel.owner.username ? `@${duel.owner.username}` : duel.owner.name;
    if (duel.own) return (
      <>
        <p className="text-[15px] font-semibold">{tx(`This is your round: ${duel.score} right answers. Send the link to a friend and see who wins.`, `এটা তোমার রাউন্ড: ${N(duel.score)}টি সঠিক। লিংকটা বন্ধুকে পাঠাও, দেখো কে জেতে।`)}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-3"><ShareDuel id={duel.id} score={duel.score} /></div>
      </>
    );
    if (duel.played) return <DuelVerdict mine={duel.played.score} theirs={duel.score} outcome={duel.played.outcome} name={duel.owner.name} />;
    if (!duel.sameClass) return <p className="text-[15px] font-semibold">{tx(`${who}'s round uses another class's questions, so you can't duel it.`, `${who}-এর রাউন্ডে অন্য শ্রেণির প্রশ্ন, তাই এটা খেলা যাবে না।`)}</p>;
    return (
      <>
        <p className="ih-duel-call"><b>{duel.owner.name}</b>{duel.owner.username && <span> @{duel.owner.username}</span>}</p>
        <p className="text-[15px]">{tx(`scored ${duel.score} in Candy Rush. Same questions, 60 seconds, one try. Can you beat it?`, `ক্যান্ডি রাশে ${N(duel.score)} পেয়েছে। একই প্রশ্ন, ৬০ সেকেন্ড, একবার সুযোগ। হারাতে পারবে?`)}</p>
        <button type="button" className="ih-rush-go mt-4" onClick={onAccept} data-testid="duel-accept">{tx("Accept the duel", "ডুয়েল গ্রহণ করো")}</button>
      </>
    );
  })();
  return (
    <section className="ih-duel-card" data-testid="duel-card" data-state={duel === "missing" ? "missing" : duel.own ? "own" : duel.played ? "played" : duel.sameClass ? "open" : "other-class"} aria-labelledby="duel-h">
      <DuelArt />
      <h2 id="duel-h" className="font-display text-[22px] font-bold">{tx("Candy Duel", "ক্যান্ডি ডুয়েল")}</h2>
      <div className="mt-1">{body}</div>
      {error && <p role="alert" className="mt-3 text-[14px] font-semibold" data-testid="duel-error">{error}</p>}
    </section>
  );
}

function DuelList({ stats }: { stats: Stats }) {
  const { tx, lang } = useLearner();
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const r = stats.duelRecord;
  return (
    <section className="ih-pcard p-5" aria-labelledby="duel-list-h" data-testid="duel-list">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="duel-list-h" className="font-display text-[18px] font-bold">{tx("Your duels", "তোমার ডুয়েল")}</h2>
        <span className="text-[13px] font-semibold text-ink-mid" data-testid="duel-record">{tx(`${r.wins} won · ${r.losses} lost · ${r.ties} tied`, `${N(r.wins)} জয় · ${N(r.losses)} হার · ${N(r.ties)} ড্র`)}</span>
      </div>
      <ul className="mt-3 space-y-2">
        {stats.duels.map((d) => (
          <li key={d.id} className={`ih-duel-row is-${d.outcome}`} data-kind={d.kind} data-outcome={d.outcome}>
            <span className="ih-duel-badge">{tx(OUTCOME[d.outcome][0].replace("!", ""), OUTCOME[d.outcome][1].replace("!", ""))}</span>
            <span className="min-w-0 flex-1 truncate text-[14px]">
              {d.kind === "played" ? tx(`You took on ${d.other.name}'s round`, `তুমি ${d.other.name}-এর রাউন্ড খেলেছ`) : tx(`${d.other.name} took on your round`, `${d.other.name} তোমার রাউন্ড খেলেছে`)}
            </span>
            <span className="shrink-0 font-display text-[15px] font-bold tabular-nums">{N(d.mine)} – {N(d.theirs)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Two candy wrappers facing off. */
function DuelArt() {
  return (
    <svg width="96" height="56" viewBox="0 0 96 56" aria-hidden="true" className="mx-auto">
      <g transform="rotate(-14 26 30)">
        <path d="M6 30 0 22v16zM46 30l6-8v16z" fill="#ffb8da" stroke="#ffffff" strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="26" cy="30" rx="20" ry="14" fill="#ff7aa8" stroke="#ffffff" strokeWidth="3" />
        <path d="M18 24q8-5 16 0" stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
      </g>
      <g transform="rotate(14 70 30)">
        <path d="M50 30l-6-8v16zM90 30l6-8v16z" fill="#c2b0ff" stroke="#ffffff" strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="70" cy="30" rx="20" ry="14" fill="#8a74e8" stroke="#ffffff" strokeWidth="3" />
        <path d="M62 24q8-5 16 0" stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
      </g>
      <path d="M48 6v10M43 9l10 4M53 9l-10 4" stroke="#ffd45c" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
