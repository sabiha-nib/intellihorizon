import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { JudgeWelcome } from "../components/app/JudgeWelcome";
import { Icon, SubjectDot, type IconName } from "../components/universe/icons";
import { bnDigits } from "../components/universe/learning";
import { Button, Empty, Loading } from "../components/universe/ui";
import type { L } from "../content/types";
import { getDashboard, startLearningSession } from "../lib/api/universe.functions";
import { subjectById } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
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
  const { tx, t, account } = useLearner();
  const navigate = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    void call(getDashboard()).then((r) => (r.ok ? setD(r as Data) : setErr(r.code)));
  }, []);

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
  const pct = r?.kind === "session" && r.detail.total ? Math.round(((r.detail.answered ?? 0) / r.detail.total) * 100) : null;
  const status = !r
    ? null
    : r.kind === "session"
      ? tx(`${r.detail.answered} of ${r.detail.total} answered`, `${bnDigits(r.detail.total ?? 0)}টির ${bnDigits(r.detail.answered ?? 0)}টি উত্তর দেওয়া`)
      : r.detail.questions
        ? tx(`${r.detail.questions} checked questions · about 10 min`, `${bnDigits(r.detail.questions)}টি যাচাই করা প্রশ্ন · প্রায় ১০ মিনিট`)
        : tx("A short lesson · about 10 min", "ছোট পাঠ · প্রায় ১০ মিনিট");
  const insight = d.insights.find((x) => x.kind === "weak" || x.kind === "due" || x.kind === "pattern") ?? d.insights.find((x) => x.kind === "improving") ?? null;
  const doors: { id: string; to: "/learn" | "/tutor" | "/quiz"; icon: IconName; title: string; hint: string }[] = [
    { id: "library", to: "/learn", icon: "book", title: tx("Learning Library", "লার্নিং লাইব্রেরি"), hint: tx("Your books", "তোমার বই") },
    { id: "tutor", to: "/tutor", icon: "tutor", title: "IntelliTutor", hint: tx("Ask a question", "প্রশ্ন করো") },
    { id: "quiz", to: "/quiz", icon: "practice", title: "IntelliQuiz", hint: tx("Quick practice", "দ্রুত অনুশীলন") },
  ];
  const cta = "ih-cta h-14 px-7 text-[17px]";

  return (
    <Frame>
      <div className="mx-auto max-w-[920px] space-y-8 md:space-y-10">
        {account?.demo && <JudgeWelcome />}

        {/* 1. Welcome */}
        <header>
          <p className="text-[15px] font-semibold text-ink-low">{greeting(tx)}{d.name ? `, ${d.name}` : ""}</p>
          <h1 id="hello-h" className="mt-2 font-display text-[32px] font-extrabold leading-[1.08] tracking-[-0.02em] text-white md:text-[44px]">
            {tx("Ready to learn something ", "নতুন কিছু ")}<span className="font-editorial font-medium italic ih-gradient-word">{tx("new?", "শিখতে প্রস্তুত?")}</span>
          </h1>
        </header>

        {/* 2. Continue learning: the one thing to do */}
        <section aria-labelledby="cont-h" className="ih-app-hero relative overflow-hidden rounded-[24px] p-6 md:p-10" data-testid="continue">
          <HorizonLines />
          <div className="relative max-w-[560px]">
            <p id="cont-h" className="font-display text-[13px] font-bold uppercase tracking-[0.14em] text-[#f9a8d4]">
              {r?.kind === "session" ? tx("Your session", "তোমার সেশন") : tx("Continue learning", "শেখা চালিয়ে যাও")}
            </p>
            {r ? (
              <>
                <p className="mt-4 flex flex-wrap items-center gap-2 text-[15px] text-ink-mid">
                  {rs && <span className="inline-flex items-center gap-2 font-semibold text-white"><SubjectDot hue={rs.hue} size={8} />{t(rs.short)}</span>}
                  {rs && <span aria-hidden className="text-[#4a525d]">·</span>}
                  <span className="truncate">{r.book}</span>
                </p>
                <h2 className="mt-2 font-display text-[28px] font-bold leading-[1.15] text-white md:text-[38px]" lang={r.subject.startsWith("english") ? "en" : "bn"}>{r.title}</h2>
                <div className="mt-5 flex max-w-[360px] items-center gap-3">
                  <div role="progressbar" aria-label={tx("Progress in this chapter", "এই অধ্যায়ের অগ্রগতি")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? 0}
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#323943]">
                    <div className="ih-grow h-full rounded-full bg-[#f9a8d4]" style={{ width: `${Math.max(pct ?? 0, 2)}%` }} />
                  </div>
                  <span className="shrink-0 text-[14px] text-ink-low" data-testid="next-action">{status}</span>
                </div>
                <div className="mt-8">
                  {r.kind === "session" ? (
                    <Link to="/practice/session/$sessionId" params={{ sessionId: r.id }} className={cta}>
                      <Icon name="play" size={20} />{tx("Continue Learning", "শেখা চালিয়ে যাও")}
                    </Link>
                  ) : (
                    <button type="button" disabled={starting} onClick={() => void startSession(r.id)} className={`${cta} disabled:opacity-60`}>
                      <Icon name="play" size={20} />{starting ? tx("Starting…", "শুরু হচ্ছে…") : tx("Continue Learning", "শেখা চালিয়ে যাও")}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-3 font-display text-[28px] font-bold leading-tight text-white md:text-[36px]">{tx("Choose a subject to begin", "শুরু করতে একটি বিষয় বেছে নাও")}</h2>
                <p className="mt-2 text-[15px] text-ink-low" data-testid="next-action">
                  {d.offering ? tx("Your books are ready in the Learning Library.", "তোমার বই লার্নিং লাইব্রেরিতে আছে।") : tx("Your class's books aren't imported yet. Class 7 is open meanwhile.", "তোমার শ্রেণির বই এখনো যোগ হয়নি। ততক্ষণ ৭ম শ্রেণি খোলা আছে।")}
                </p>
                <div className="mt-8"><Link to="/learn" className={cta}><Icon name="book" size={20} />{tx("Open the Learning Library", "লার্নিং লাইব্রেরি খোলো")}</Link></div>
              </>
            )}
          </div>
        </section>

        {/* 3. Quick access: three doors, nothing more */}
        <nav aria-label={tx("Quick access", "দ্রুত যাও")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {doors.map((x) => (
              <li key={x.id}>
                <Link to={x.to} data-explore={x.id} className="ih-card-link group flex items-center gap-3.5 rounded-[16px] border border-line bg-sheet px-4 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#2a3039] text-[#f9a8d4]"><Icon name={x.icon} size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[16px] font-bold leading-tight text-white">{x.title}</span>
                    <span className="mt-0.5 block text-[13px] text-ink-low">{x.hint}</span>
                  </span>
                  <Icon name="arrow" size={16} className="shrink-0 text-ink-low transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* 4. One insight, only when the answers support one */}
        {insight && <InsightRow x={insight} />}

        {/* 5. One sentence */}
        <p className="font-editorial text-[19px] italic leading-snug text-ink-mid" data-testid="encouragement">
          {d.progress.attempts === 0
            ? tx("Every answer helps IntelliHorizon understand you a little better.", "প্রতিটি উত্তরে ইন্টেলিহরাইজন তোমাকে একটু বেশি বুঝতে পারে।")
            : d.streak.activeToday
              ? tx("You've learned today. Small steps add up.", "আজ তুমি শিখেছ। ছোট পদক্ষেপই বড় হয়ে ওঠে।")
              : tx("Welcome back. Pick up wherever feels right.", "আবার স্বাগতম। যেখান থেকে ভালো লাগে শুরু করো।")}
        </p>
      </div>
    </Frame>
  );
}

/** The landing page's horizon motif, drawn quietly behind the continue card. */
function HorizonLines() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute -right-10 bottom-0 hidden h-full w-[52%] md:block" viewBox="0 0 400 300" preserveAspectRatio="xMaxYMax meet">
      <path d="M0 290 C 120 250, 230 230, 400 240" fill="none" stroke="#f9a8d4" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M40 300 C 150 270, 250 262, 400 272" fill="none" stroke="#c5bac4" strokeOpacity=".18" strokeWidth="1" />
      <g stroke="#dedcdc" strokeOpacity=".16" strokeWidth="1">
        <line x1="150" y1="120" x2="250" y2="70" /><line x1="250" y1="70" x2="340" y2="130" /><line x1="150" y1="120" x2="230" y2="190" /><line x1="230" y1="190" x2="340" y2="130" />
      </g>
      <g fill="#f9a8d4">
        <circle cx="150" cy="120" r="4" opacity=".55" /><circle cx="250" cy="70" r="5" opacity=".8" /><circle cx="340" cy="130" r="4" opacity=".5" /><circle cx="230" cy="190" r="3.5" opacity=".45" />
      </g>
      <g fill="none" stroke="#f9a8d4" strokeOpacity=".25"><circle cx="250" cy="70" r="13" /><circle cx="150" cy="120" r="11" /></g>
    </svg>
  );
}

function InsightRow({ x }: { x: Data["insights"][number] }) {
  const { tx, t } = useLearner();
  let icon: IconName = "spark";
  let text = "";
  let link: ReactNode = null;
  const go = "inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[#fce7f3] hover:text-white";
  if (x.kind === "due") {
    icon = "revision";
    text = tx(`${x.n} question${x.n > 1 ? "s are" : " is"} ready to revise today.`, `আজ ${bnDigits(x.n)}টি প্রশ্ন পুনরালোচনার জন্য প্রস্তুত।`);
    link = <Link to="/revision" className={go}>{tx("Revise", "পুনরালোচনা")}<Icon name="arrow" size={14} /></Link>;
  } else if (x.kind === "weak") {
    icon = "practice";
    text = tx(`“${x.title}” needs another look: ${x.n} of your last ${x.m} answers were right.`, `“${x.title}” আরেকবার দেখো: শেষ ${bnDigits(x.m)}টির ${bnDigits(x.n)}টি সঠিক ছিল।`);
    link = x.chapterId ? <Link to="/chapters/$chapterId" params={{ chapterId: x.chapterId }} className={go}>{tx("Open", "খোলো")}<Icon name="arrow" size={14} /></Link> : null;
  } else if (x.kind === "pattern") {
    const m: L | undefined = x.tag ? MISCONCEPTIONS[x.tag] : undefined;
    icon = "radar";
    text = tx(`A repeated mistake on ${x.n} questions`, `${bnDigits(x.n)}টি প্রশ্নে একই ভুল`) + (m ? `: ${t(m)}` : ".");
    link = <Link to="/mistakes" className={go}>{tx("See it", "দেখো")}<Icon name="arrow" size={14} /></Link>;
  } else if (x.kind === "improving") {
    icon = "check";
    text = tx(`You've fixed ${x.n} earlier mistake${x.n > 1 ? "s" : ""}.`, `আগের ${bnDigits(x.n)}টি ভুল শুধরেছ।`);
  } else {
    text = tx(`A good place to start: “${x.title}”.`, `শুরুর ভালো জায়গা: “${x.title}”।`);
  }
  return (
    <section aria-label={tx("One thing to know", "একটি কথা")} data-testid="insight" className="flex items-center gap-3.5 rounded-[16px] border border-line px-4 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2a3039] text-ink-mid"><Icon name={icon} size={18} /></span>
      <p className="min-w-0 flex-1 text-[15px] leading-snug text-ink-mid">{text}</p>
      {link}
    </section>
  );
}
