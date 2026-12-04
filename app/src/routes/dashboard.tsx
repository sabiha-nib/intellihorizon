import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { JourneyList } from "../components/universe/dash";
import { Frame } from "../components/universe/Shell";
import { JudgeWelcome } from "../components/app/JudgeWelcome";
import { Icon, SubjectDot, type IconName } from "../components/universe/icons";
import { bnDigits } from "../components/universe/learning";
import {
  Button,
  Empty,
  LevelRing,
  Loading,
  Panel,
  ProgressBar,
} from "../components/universe/ui";
import type { L } from "../content/types";
import { getDashboard, startLearningSession } from "../lib/api/universe.functions";
import { subjectById } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
import { ACHIEVEMENTS } from "../lib/learning/rules";
import { MISCONCEPTIONS } from "../lib/learning/lessons";
import { useLearner } from "../lib/store";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => requireAccount("/dashboard"),
  head: () => ({
    meta: [{ title: "Dashboard | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: Dashboard,
});

type Data = Extract<Awaited<ReturnType<typeof getDashboard>>, { ok: true }>;

function greeting(tx: (en: string, bn: string) => string) {
  const h = new Date().getHours();
  return h < 12
    ? tx("Good morning", "শুভ সকাল")
    : h < 17
      ? tx("Good afternoon", "শুভ অপরাহ্ন")
      : tx("Good evening", "শুভ সন্ধ্যা");
}

function Dashboard() {
  const { tx, t, lang, account } = useLearner();
  const navigate = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    void call(getDashboard()).then((r) => (r.ok ? setD(r as Data) : setErr(r.code)));
  }, []);
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));

  if (err)
    return (
      <Frame>
        <Empty
          icon="home"
          title={tx("Your dashboard didn't load", "ড্যাশবোর্ড লোড হয়নি")}
          body={t(msg(err)!)}
          action={
            <Button onClick={() => location.reload()}>{tx("Try again", "আবার চেষ্টা করো")}</Button>
          }
        />
      </Frame>
    );
  if (!d)
    return (
      <Frame>
        <Loading label={tx("Loading your dashboard", "ড্যাশবোর্ড লোড হচ্ছে")} />
      </Frame>
    );

  const startSession = async (chapterId: string) => {
    setStarting(true);
    const r = await call(startLearningSession({ data: { chapterId } }));
    setStarting(false);
    if (r.ok)
      void navigate({
        to: "/practice/session/$sessionId",
        params: { sessionId: (r as { id: string }).id },
      });
    else setErr(r.code);
  };
  const r = d.resume;
  const rs = r ? subjectById(r.subject) : null;
  const latest = d.achievements.latest
    ? ACHIEVEMENTS.find((a) => a.id === d.achievements.latest!.achievement_id)
    : null;

  const plan = d.plan.slice(0, 3);
  const doneToday = d.plan.filter((x) => x.status === "done").length;
  const pct = r?.kind === "session" && r.detail.total ? Math.round(((r.detail.answered ?? 0) / r.detail.total) * 100) : null;
  const nextLine = !r
    ? d.offering
      ? tx("Pick a subject in your Learning Library to begin.", "শুরু করতে লার্নিং লাইব্রেরি থেকে একটি বিষয় বেছে নাও।")
      : tx("Your class's books aren't imported yet. You can explore Class 7, Bangla Version meanwhile.", "তোমার শ্রেণির বই এখনো যোগ হয়নি। ততক্ষণ ৭ম শ্রেণি, বাংলা ভার্সন দেখতে পারো।")
    : r.kind === "session"
      ? tx(`Next: finish your session on “${r.title}”.`, `এরপর: “${r.title}” সেশনটি শেষ করো।`)
      : r.kind === "chapter"
        ? tx(`Next: continue “${r.title}”, where you left off.`, `এরপর: “${r.title}” — যেখানে থেমেছিলে সেখান থেকে।`)
        : tx(`Next: start with “${r.title}”. It takes about 10 minutes.`, `এরপর: “${r.title}” দিয়ে শুরু করো। প্রায় ১০ মিনিট লাগে।`);
  const weak = d.insights.find((x) => x.kind === "weak" || x.kind === "due") ?? d.insights[0] ?? null;
  const explore: { to: "/learn" | "/tutor" | "/quiz"; icon: IconName; title: string; body: string; tint: string; id: string }[] = [
    { id: "library", to: "/learn", icon: "book", title: tx("Learning Library", "লার্নিং লাইব্রেরি"), body: tx("Your subjects, book by book, chapter by chapter.", "তোমার বিষয়গুলো, বই ও অধ্যায় ধরে।"), tint: "bg-[#eef3f4] text-[#3f535b]" },
    { id: "tutor", to: "/tutor", icon: "tutor", title: "IntelliTutor", body: tx("Ask anything. Answers come from your own textbook.", "যেকোনো প্রশ্ন করো। উত্তর আসে তোমার নিজের পাঠ্যবই থেকে।"), tint: "bg-[#fce7f3] text-[#191d23]" },
    { id: "quiz", to: "/quiz", icon: "practice", title: "IntelliQuiz", body: tx("Short practice, chosen for what you need.", "ছোট অনুশীলন, তোমার যা দরকার সেই অনুযায়ী।"), tint: "bg-[#f1eef4] text-[#191d23]" },
  ];

  return (
    <Frame>
      <div className="space-y-8 md:space-y-10">
        {account?.demo && <JudgeWelcome />}

        {/* A. Welcome: one greeting, one clear next step */}
        <section aria-labelledby="hello-h" className="pt-1">
          <p className="text-[16px] font-semibold text-ink-mid">{greeting(tx)}{d.name ? `, ${d.name}` : ""}</p>
          <h1 id="hello-h" className="mt-1 max-w-[22ch] font-display text-[34px] font-extrabold leading-[1.05] tracking-tight md:text-[48px]">
            {tx("Ready to learn something new?", "নতুন কিছু শিখতে প্রস্তুত?")}
          </h1>
          <p className="mt-3 max-w-[62ch] text-[17px] leading-relaxed text-ink-mid" data-testid="next-action">{nextLine}</p>
        </section>

        {/* B + C. Continue learning, and today's few steps */}
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-label={tx("Continue learning", "শেখা চালিয়ে যাও")}>
          <div className="relative overflow-hidden rounded-[32px] bg-[#191d23] p-7 text-white shadow-[0_30px_60px_-36px_rgba(25,29,35,0.8)] md:p-9" aria-labelledby="cont-h">
            <svg aria-hidden="true" className="pointer-events-none absolute -right-16 -top-10 h-64 w-96" viewBox="0 0 380 240">
              <circle cx="300" cy="70" r="120" fill="#f9a8d4" opacity=".14" />
              <circle cx="330" cy="40" r="60" fill="#f9a8d4" opacity=".18" />
              <path d="M10 220 C 120 200, 160 90, 250 110 S 360 60, 375 20" fill="none" stroke="#f9a8d4" strokeOpacity=".55" strokeWidth="2" strokeDasharray="6 8" />
            </svg>
            <p id="cont-h" className="relative text-[14px] font-bold uppercase tracking-[0.12em] text-[#f9a8d4]">
              {r?.kind === "session" ? tx("Pick up your session", "সেশন চালিয়ে যাও") : r?.kind === "chapter" ? tx("Continue learning", "শেখা চালিয়ে যাও") : tx("Start here", "এখান থেকে শুরু")}
            </p>
            {r ? (
              <div className="relative">
                <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-[#dedcdc]">
                  {rs && <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-semibold text-white"><SubjectDot hue={rs.hue} size={8} />{t(rs.short)}</span>}
                  <span>{r.book}</span>
                </p>
                <h2 className="mt-3 max-w-[26ch] font-display text-[28px] font-bold leading-tight md:text-[34px]" lang={r.subject.startsWith("english") ? "en" : "bn"}>{r.title}</h2>
                <p className="mt-2 max-w-[52ch] text-[16px] text-[#dedcdc]">
                  {r.kind === "session"
                    ? tx(`${r.detail.answered} of ${r.detail.total} questions answered.`, `${bnDigits(r.detail.total ?? 0)}টির মধ্যে ${bnDigits(r.detail.answered ?? 0)}টির উত্তর দেওয়া হয়েছে।`)
                    : r.kind === "chapter"
                      ? r.detail.questions
                        ? tx(`You opened this last. ${r.detail.questions} checked questions are ready.`, `সবশেষে এটি খুলেছিলে। ${bnDigits(r.detail.questions)}টি যাচাই করা প্রশ্ন প্রস্তুত।`)
                        : tx("You opened this last. A short lesson and explain-it-back are ready.", "সবশেষে এটি খুলেছিলে।")
                      : tx(`${r.detail.questions} checked questions are ready. A session takes about 10 minutes.`, `${bnDigits(r.detail.questions ?? 0)}টি যাচাই করা প্রশ্ন প্রস্তুত। একটি সেশনে প্রায় ১০ মিনিট লাগে।`)}
                </p>
                {pct !== null && (
                  <div className="mt-5 max-w-md">
                    <div role="progressbar" aria-label={tx("Session progress", "সেশনের অগ্রগতি")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2.5 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full rounded-full bg-[#f9a8d4] transition-[width] duration-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )}
                <div className="mt-7 flex flex-wrap gap-3">
                  {r.kind === "session" ? (
                    <Link to="/practice/session/$sessionId" params={{ sessionId: r.id }} className="inline-flex h-14 items-center gap-2 rounded-full bg-[#f9a8d4] px-7 text-[17px] font-bold text-[#191d23] transition-[background-color,transform] hover:bg-[#f7bfdf] active:scale-[0.98]">
                      <Icon name="play" size={20} />{tx("Continue Learning", "শেখা চালিয়ে যাও")}
                    </Link>
                  ) : (
                    <button type="button" disabled={starting} onClick={() => void startSession(r.id)} className="inline-flex h-14 items-center gap-2 rounded-full bg-[#f9a8d4] px-7 text-[17px] font-bold text-[#191d23] transition-[background-color,transform] hover:bg-[#f7bfdf] active:scale-[0.98] disabled:opacity-60">
                      <Icon name="play" size={20} />{starting ? tx("Starting…", "শুরু হচ্ছে…") : tx("Continue Learning", "শেখা চালিয়ে যাও")}
                    </button>
                  )}
                  {r.kind !== "session" && (
                    <Link to="/chapters/$chapterId" params={{ chapterId: r.id }} className="inline-flex h-14 items-center rounded-full border border-white/25 px-6 text-[16px] font-semibold text-white hover:bg-white/10">
                      {tx("Open the chapter", "অধ্যায় খোলো")}
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="relative">
                <h2 className="mt-3 font-display text-[28px] font-bold leading-tight md:text-[34px]">{tx("Choose a subject to begin", "শুরু করতে একটি বিষয় বেছে নাও")}</h2>
                <div className="mt-7"><Link to="/learn" className="inline-flex h-14 items-center gap-2 rounded-full bg-[#f9a8d4] px-7 text-[17px] font-bold text-[#191d23] hover:bg-[#f7bfdf]"><Icon name="book" size={20} />{tx("Open the Learning Library", "লার্নিং লাইব্রেরি খোলো")}</Link></div>
              </div>
            )}
          </div>

          <Panel className="p-6 md:p-7" aria-labelledby="today-h">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 id="today-h" className="font-display text-[22px] font-bold">{tx("Today's learning", "আজকের শেখা")}</h2>
              {d.plan.length > 0 && <span className="tnum text-[14px] font-semibold text-ink-mid">{tx(`${doneToday} of ${d.plan.length} done`, `${bnDigits(d.plan.length)}টির ${bnDigits(doneToday)}টি হয়েছে`)}</span>}
            </div>
            {plan.length ? (
              <JourneyList tasks={plan} />
            ) : (
              <p className="text-[15px] leading-relaxed text-ink-mid">{tx("Your plan fills in once you've opened a chapter or answered a question.", "একটি অধ্যায় খুললে বা প্রশ্নের উত্তর দিলে পরিকল্পনা তৈরি হবে।")}</p>
            )}
            {d.plan.length > 3 && <Link to="/plan" className="mt-4 inline-block text-[15px] font-semibold text-ink underline-offset-4 hover:underline">{tx("See the whole plan", "পুরো পরিকল্পনা দেখো")}</Link>}
          </Panel>
        </section>

        {/* D. Explore: three clear doors */}
        <section aria-labelledby="explore-h">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="explore-h" className="font-display text-[22px] font-bold">{tx("Explore your learning", "তোমার শেখা ঘুরে দেখো")}</h2>
            <Link to="/more" className="text-[15px] font-semibold text-ink underline-offset-4 hover:underline" data-testid="all-tools">{tx("All learning tools", "সব শেখার টুল")} →</Link>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {explore.map((x) => (
              <li key={x.id}>
                <Link to={x.to} data-explore={x.id} className="ih-card-link group flex h-full flex-col gap-4 rounded-[28px] border border-line bg-sheet p-6 shadow-[var(--shadow-quiet)]">
                  <span className={`flex h-14 w-14 items-center justify-center rounded-[20px] ${x.tint}`}><Icon name={x.icon} size={26} /></span>
                  <span>
                    <span className="block font-display text-[22px] font-bold">{x.title}</span>
                    <span className="mt-1 block text-[15px] leading-relaxed text-ink-mid">{x.body}</span>
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1 text-[15px] font-semibold text-ink">{tx("Open", "খোলো")}<Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-0.5" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* E. Progress snapshot: four honest numbers, one area to improve */}
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Panel className="p-6 md:p-7" aria-labelledby="prog-h">
            <div className="mb-5 flex items-baseline justify-between gap-3">
              <h2 id="prog-h" className="font-display text-[22px] font-bold">{tx("Your progress", "তোমার অগ্রগতি")}</h2>
              <Link to="/progress" className="text-[15px] font-semibold text-ink underline-offset-4 hover:underline">{tx("See more", "আরও দেখো")}</Link>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
              <SnapStat value={N(d.progress.mastery.demonstrated)} label={tx("chapters understood", "অধ্যায় বোঝা হয়েছে")} hint={tx(`${d.progress.mastery.developing} more growing`, `আরও ${bnDigits(d.progress.mastery.developing)}টি এগোচ্ছে`)} />
              <SnapStat value={N(d.progress.learningDays)} label={tx("days you learned", "শেখার দিন")} hint={d.streak.current > 0 ? tx(`${d.streak.current} in a row`, `টানা ${bnDigits(d.streak.current)} দিন`) : tx("any day counts", "যেকোনো দিনই গোনা হয়")} />
              <SnapStat value={N(d.progress.correctQuestions)} label={tx("questions right", "সঠিক উত্তর")} hint={tx(`of ${d.progress.attempts} answered`, `${bnDigits(d.progress.attempts)}টি উত্তরের মধ্যে`)} />
              <SnapStat value={N(d.progress.due)} label={tx("ready to revise", "পুনরালোচনার জন্য")} hint={d.progress.due ? tx("best done today", "আজ করলে ভালো") : tx("nothing due", "এখন কিছু নেই")} />
            </dl>
            {d.progress.attempts > 0 && (
              <div className="mt-6">
                <ProgressBar value={d.progress.correctQuestions} max={d.progress.attempts} label={tx("Share of answers right", "সঠিক উত্তরের অংশ")} />
                <p className="mt-2 text-[14px] text-ink-mid">{tx("Share of your answers that were right.", "তোমার উত্তরের কতটা সঠিক ছিল।")}</p>
              </div>
            )}
          </Panel>
          <Panel className="p-6 md:p-7" aria-labelledby="ins-h">
            <h2 id="ins-h" className="mb-4 font-display text-[22px] font-bold">{tx("One thing to improve", "উন্নতির একটি জায়গা")}</h2>
            {weak ? (
              <ul className="space-y-3"><Insight x={weak} /></ul>
            ) : (
              <p className="text-[15px] leading-relaxed text-ink-mid">{tx("Suggestions appear after a few answers. Nothing is guessed before then.", "কয়েকটি উত্তরের পর পরামর্শ দেখা যাবে। তার আগে কিছুই অনুমান করা হয় না।")}</p>
            )}
          </Panel>
        </section>

        {/* F. Encouragement: effort, not pressure */}
        <section aria-label={tx("Encouragement", "উৎসাহ")} className="flex flex-wrap items-center gap-4 rounded-[28px] bg-sheet/60 px-6 py-5">
          <LevelRing level={d.level.level} progress={d.level.progress} size={56} label={tx(`Level ${d.level.level}, ${Math.round(d.level.progress * 100)}% of the way to the next`, `লেভেল ${d.level.level}, পরের লেভেলের ${Math.round(d.level.progress * 100)}% পথে`)} />
          <p className="min-w-0 flex-1 font-editorial text-[20px] italic leading-snug text-ink">
            {d.progress.attempts === 0
              ? tx("Every question you answer helps IntelliHorizon understand you a little better.", "প্রতিটি উত্তরে ইন্টেলিহরাইজন তোমাকে একটু বেশি বুঝতে পারে।")
              : d.streak.activeToday
                ? tx("You've learned today. Small steps, every day, add up.", "আজ তুমি শিখেছ। প্রতিদিনের ছোট পদক্ষেপই বড় হয়ে ওঠে।")
                : tx("Welcome back. Pick up wherever feels right.", "আবার স্বাগতম। যেখান থেকে ভালো লাগে শুরু করো।")}
          </p>
          {latest && (
            <Link to="/achievements" className="inline-flex items-center gap-2 rounded-full bg-[#fce7f3] px-4 py-2 text-[14px] font-semibold text-ink">
              <Icon name="achievements" size={16} />{t(latest.title)}
            </Link>
          )}
        </section>
      </div>
    </Frame>
  );
}

function SnapStat({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="tnum block font-display text-[34px] font-extrabold leading-none tracking-tight">{value}</span>
        <span className="mt-2 block text-[15px] font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-[13px] text-ink-mid">{hint}</span>
      </dd>
    </div>
  );
}

function Insight({ x }: { x: Data["insights"][number] }) {
  const { tx, t } = useLearner();
  const box = "flex gap-3 rounded-[16px] bg-lilac p-4";
  if (x.kind === "due")
    return (
      <li className={box}>
        <Icon name="revision" className="shrink-0 text-brand" />
        <div>
          <p className="font-semibold">
            {tx(
              `${x.n} question${x.n > 1 ? "s are" : " is"} due for revision`,
              `${bnDigits(x.n)}টি প্রশ্ন পুনরালোচনার সময় হয়েছে`,
            )}
          </p>
          <p className="text-[14px] text-ink-mid">
            {tx(
              "Why: you answered them a while ago, and revising at the right time helps you keep them.",
              "কেন: কিছুদিন আগে উত্তর দিয়েছিলে, সঠিক সময়ে পুনরালোচনা মনে রাখতে সাহায্য করে।",
            )}
          </p>
          <Link
            to="/revision"
            className="text-[14px] font-semibold text-brand-deep hover:underline"
          >
            {tx("Start revising", "পুনরালোচনা শুরু করো")}
          </Link>
        </div>
      </li>
    );
  if (x.kind === "weak")
    return (
      <li className={box}>
        <Icon name="practice" className="shrink-0 text-pink" />
        <div>
          <p className="font-semibold">
            {tx(`Practise "${x.title}" again`, `"${x.title}" আবার অনুশীলন করো`)}
          </p>
          <p className="text-[14px] text-ink-mid">
            {tx(
              `Why: ${x.n} of your last ${x.m} answers there were right.`,
              `কেন: সেখানে শেষ ${bnDigits(x.m)}টি উত্তরের ${bnDigits(x.n)}টি সঠিক ছিল।`,
            )}
          </p>
          {x.chapterId && (
            <Link
              to="/chapters/$chapterId"
              params={{ chapterId: x.chapterId }}
              className="text-[14px] font-semibold text-brand-deep hover:underline"
            >
              {tx("Open the chapter", "অধ্যায় খোলো")}
            </Link>
          )}
        </div>
      </li>
    );
  if (x.kind === "pattern") {
    const m: L | undefined = x.tag ? MISCONCEPTIONS[x.tag] : undefined;
    return (
      <li className={box}>
        <Icon name="radar" className="shrink-0 text-again" />
        <div>
          <p className="font-semibold">{tx("A repeated mistake", "একটি বারবার হওয়া ভুল")}</p>
          <p className="text-[14px] text-ink-mid">
            {tx(
              `Why: on ${x.n} different questions, your answer suggests: `,
              `কেন: ${bnDigits(x.n)}টি ভিন্ন প্রশ্নে তোমার উত্তর ইঙ্গিত দেয়: `,
            )}
            {m ? t(m) : ""}
          </p>
          <Link
            to="/mistakes"
            className="text-[14px] font-semibold text-brand-deep hover:underline"
          >
            {tx("Open Misconception Radar", "ভুল ধারণার রাডার খোলো")}
          </Link>
        </div>
      </li>
    );
  }
  if (x.kind === "improving")
    return (
      <li className={box}>
        <Icon name="check" className="shrink-0 text-mint" />
        <div>
          <p className="font-semibold">
            {tx(
              `You've fixed ${x.n} earlier mistake${x.n > 1 ? "s" : ""}`,
              `আগের ${bnDigits(x.n)}টি ভুল শুধরেছ`,
            )}
          </p>
          <p className="text-[14px] text-ink-mid">
            {tx(
              "Why: these questions were wrong before and right on a later try.",
              "কেন: এই প্রশ্নগুলো আগে ভুল ছিল, পরে সঠিক হয়েছে।",
            )}
          </p>
        </div>
      </li>
    );
  return (
    <li className={box}>
      <Icon name="spark" className="shrink-0 text-brand" />
      <div>
        <p className="font-semibold">
          {tx(`A good place to start: "${x.title}"`, `শুরুর ভালো জায়গা: "${x.title}"`)}
        </p>
        <p className="text-[14px] text-ink-mid">
          {tx(
            `Why: it has ${x.n} checked questions, more than any other chapter right now.`,
            `কেন: এতে ${bnDigits(x.n)}টি যাচাই করা প্রশ্ন আছে, এখন যেকোনো অধ্যায়ের চেয়ে বেশি।`,
          )}
        </p>
      </div>
    </li>
  );
}

