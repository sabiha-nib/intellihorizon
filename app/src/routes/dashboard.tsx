import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Pic, type PicName } from "../components/universe/Pics";
import { HeroPic } from "../components/universe/HeroPic";
import { SubjectPic } from "../components/universe/ModulePics";
import { useEffect, useState, type ReactNode } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { JudgeWelcome } from "../components/app/JudgeWelcome";
import { Icon, type IconName } from "../components/universe/icons";
import { bnDigits } from "../components/universe/learning";
import { Button, Empty, Loading } from "../components/universe/ui";
import { LeagueCard } from "../components/universe/League";
import type { L } from "../content/types";
import { getDashboard, startLearningSession } from "../lib/api/universe.functions";
import { bnClass, subjectById } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
import { MISCONCEPTIONS } from "../lib/learning/lessons";
import { MascotSays, REMARKS } from "../components/universe/Mascot";
import { CandyJar } from "../components/universe/CandyJar";
import { WeekSweets } from "../components/universe/WeekSweets";
import { IceCube } from "../components/universe/Freeze";
import { assessmentTrend, greetingFor, percent, relativeDay } from "../lib/learning/dashboard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => requireAccount("/dashboard"),
  head: () => ({
    meta: [{ title: "Home | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: Dashboard,
});

type Data = Extract<Awaited<ReturnType<typeof getDashboard>>, { ok: true }>;

function Dashboard() {
  const { tx, t, account } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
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

  const name = d.fullName || account?.fullName?.trim() || "";
  return (
    <Frame>
      <div className="mx-auto max-w-[1120px] space-y-6 md:space-y-8">
        {account?.demo && <JudgeWelcome />}
        <Hero d={d} name={name} />
        <div className="grid gap-4 lg:grid-cols-2">
          <CandyJar />
          <WeekSweets />
        </div>
        <QuickTiles />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-10">
          <div className="min-w-0 space-y-8">
            <ContinueCard d={d} />
            <SubjectProgress d={d} />
          </div>
          {/* One rail, sections divided by rules: no card per number. */}
          <aside
            className="space-y-0 lg:border-l lg:border-line lg:pl-8"
            aria-label={tx("Your week", "তোমার সপ্তাহ")}
          >
            <RailSection testid="league">
              <LeagueCard xp={Number(d.level.xp)} compact />
            </RailSection>
            <SetupCard d={d} />
            <SyllabusCard d={d} />
            <StreakCard d={d} />
            <AssessmentCard d={d} />
            <FocusCard d={d} />
          </aside>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── Hero ───────────── */

function Hero({ d, name }: { d: Data; name: string }) {
  const { tx, lang } = useLearner();
  const [hello, setHello] = useState<string | null>(null);
  useEffect(() => setHello(greetingFor(new Date().getHours(), lang)), [lang]);
  const cls = d.ctx.grade ? tx(`Class ${d.ctx.grade}`, `${bnClass(d.ctx.grade)} শ্রেণি`) : null;
  const due = d.insights.find((x) => x.kind === "due");
  const todayLine =
    due && due.kind === "due"
      ? tx(
          `${due.n} question${due.n > 1 ? "s" : ""} to revise today.`,
          `আজ ${bnDigits(due.n)}টি প্রশ্ন পুনরালোচনার আছে।`,
        )
      : d.streak.activeToday
        ? tx("You've studied today.", "আজ তুমি পড়েছ।")
        : tx("Nothing studied yet today.", "আজ এখনো পড়া হয়নি।");
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pt-1" data-testid="hero">
      <div className="min-w-0">
      <p className="ih-kicker text-ink-low">
        {[cls, tx("NCTB · Bangla Medium", "এনসিটিবি · বাংলা মাধ্যম")].filter(Boolean).join("  ·  ")}
      </p>
      <h1
        id="hello-h"
        className="mt-3 font-display text-[28px] font-bold leading-tight tracking-tight text-ink md:text-[34px]"
        data-testid="greeting"
      >
        {hello ?? tx("Welcome", "স্বাগতম")}
        {name ? (
          <>
            ,{" "}
            <span className="text-ink" data-testid="full-name">
              {name}
            </span>
            .
          </>
        ) : (
          "."
        )}
      </h1>
      <p className="mt-2 text-[15px] text-ink-low" data-testid="today">
        {todayLine}
      </p>
      </div>
      <MascotSays lines={REMARKS.hello} seed={new Date().getDate()} size={78} className="ih-says--hero" />
    </header>
  );
}

/* ───────────── Quick actions ───────────── */

function QuickTiles() {
  const { tx } = useLearner();
  const tiles: {
    to: string;
    search?: Record<string, string>;
    pic: PicName;
    c: string;
    title: string;
    sub: string;
    id: string;
  }[] = [
    {
      id: "bank",
      to: "/quiz/bank",
      pic: "bank",
      c: "ih-c-sky",
      title: tx("Question Bank", "প্রশ্নব্যাংক"),
      sub: tx("Every checked question", "সব যাচাই করা প্রশ্ন"),
    },
    {
      id: "quick",
      to: "/quiz",
      pic: "quick",
      c: "ih-c-sun",
      title: tx("Quick practice", "দ্রুত অনুশীলন"),
      sub: tx("Score and keep a combo", "স্কোর করো, কম্বো ধরে রাখো"),
    },
    {
      id: "exam",
      to: "/quiz",
      search: { mode: "exam" },
      pic: "exam",
      c: "ih-c-coral",
      title: tx("Mock exam", "মক পরীক্ষা"),
      sub: tx("Build your own timed test", "নিজের সময় ধরা পরীক্ষা"),
    },
    {
      id: "learn",
      to: "/learn",
      pic: "lessons",
      c: "ih-c-mint",
      title: tx("Lessons", "পাঠ"),
      sub: tx("Chapters from your books", "তোমার বইয়ের অধ্যায়"),
    },
    {
      id: "tutor",
      to: "/tutor",
      pic: "tutor",
      c: "ih-c-violet",
      title: tx("IntelliTutor", "ইন্টেলিটিউটর"),
      sub: tx("Ask about any page", "যেকোনো পাতা নিয়ে প্রশ্ন"),
    },
  ];
  return (
    <nav aria-label={tx("Quick actions", "দ্রুত কাজ")} data-testid="quick-tiles">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((x) => (
          <li key={x.id} className={x.id === "tutor" ? "max-sm:col-span-2" : undefined}>
            <Link
              to={x.to as "/"}
              search={x.search as never}
              className={`ih-qt ${x.c} h-full`}
              data-testid={`qt-${x.id}`}
            >
              <span className="ih-qt-pic" aria-hidden="true">
                <Pic name={x.pic} size={48} />
              </span>
              <span>
                <span className="block font-display text-[16px] font-semibold leading-tight text-ink">
                  {x.title}
                </span>
                <span className="ih-qt-sub mt-0.5 block text-[13px] leading-snug">{x.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ───────────── Get set up ───────────── */

function SetupCard({ d }: { d: Data }) {
  const { tx, lang } = useLearner();
  const s = d.setup;
  const steps: { done: boolean; to: string; search?: Record<string, string>; label: string }[] = [
    {
      done: s.avatar,
      to: "/profile/avatar",
      label: tx("Make your avatar", "তোমার অ্যাভাটার বানাও"),
    },
    {
      done: s.practice,
      to: "/quiz",
      label: tx("Finish one practice set", "একটি অনুশীলন সেট শেষ করো"),
    },
    {
      done: s.exam,
      to: "/quiz",
      search: { mode: "exam" },
      label: tx("Take one mock exam", "একটি মক পরীক্ষা দাও"),
    },
    {
      done: s.tutor,
      to: "/tutor",
      label: tx("Ask IntelliTutor a question", "ইন্টেলিটিউটরকে একটি প্রশ্ন করো"),
    },
    {
      done: s.school,
      to: "/account",
      label: tx(
        "Add your school (it shows on the leaderboard)",
        "তোমার স্কুল যোগ করো (লিডারবোর্ডে দেখা যায়)",
      ),
    },
    { done: s.xp100, to: "/quiz", label: tx("Earn 100 XP", "১০০ XP অর্জন করো") },
    { done: s.streak3, to: "/quiz", label: tx("Study 3 days in a row", "টানা ৩ দিন পড়ো") },
  ];
  const done = steps.filter((x) => x.done).length;
  if (done === steps.length) return null;
  const pct = Math.round((done / steps.length) * 100);
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  return (
    <RailSection testid="setup">
      <CardHead
        kicker={tx("Get set up", "শুরু করার ধাপ")}
        title={tx("Finish your setup", "সেটআপ শেষ করো")}
      />
      <div className="mt-3 flex items-center gap-3">
        <div
          className="ih-qbar flex-1"
          role="progressbar"
          aria-label={tx("Setup progress", "সেটআপের অগ্রগতি")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <i style={{ width: `${Math.max(4, pct)}%`, background: "#ff8b6b" }} />
        </div>
        <span className="tnum text-[13px] font-bold text-ink" data-testid="setup-count">
          {tx(`${done}/${steps.length}`, `${num(done)}/${num(steps.length)}`)}
        </span>
      </div>
      <ul className="mt-3 space-y-1">
        {steps.map((x) => (
          <li key={x.label}>
            <Link
              to={x.to as "/"}
              search={x.search as never}
              className="flex items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 text-[14px] hover:bg-lilac"
              data-done={x.done || undefined}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${x.done ? "ih-c-mint border-transparent text-[#191d23]" : "border-line-strong"}`}
                aria-hidden="true"
              >
                {x.done && <Icon name="check" size={14} />}
              </span>
              <span className={x.done ? "text-ink-mid line-through" : "font-semibold text-ink"}>
                {x.label}
              </span>
              <span className="sr-only">
                {x.done ? tx(" (done)", " (হয়েছে)") : tx(" (to do)", " (বাকি)")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </RailSection>
  );
}

/* ───────────── Continue ───────────── */

function ContinueCard({ d }: { d: Data }) {
  const { tx, t, lang } = useLearner();
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  // Only a real continuation point: the student's own unfinished session, or the chapter they last opened.
  // The "start" suggestion (a chapter the student never opened) is never presented as something to continue.
  const r = d.resume && d.resume.kind !== "start" ? d.resume : null;
  if (!r)
    return (
      <Card className="ih-app-hero flex flex-col justify-between p-6 md:p-8" testid="continue">
        <div>
          <p className="ih-kicker text-pink-text">{tx("Continue learning", "শেখা চালিয়ে যাও")}</p>
          <h2 className="mt-3 font-display text-[26px] font-bold leading-tight text-ink md:text-[30px]">
            {tx("Ready for your next lesson?", "পরের পাঠের জন্য প্রস্তুত?")}
          </h2>
          <p
            className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-ink-mid"
            data-testid="next-action"
          >
            {d.offering
              ? tx(
                  "Open a subject and pick a chapter. When you start one, it will wait for you here.",
                  "একটি বিষয় খুলে অধ্যায় বেছে নাও। শুরু করলে এখানে সেটি তোমার জন্য অপেক্ষা করবে।",
                )
              : tx(
                  "Your class's books aren't imported yet. The Learning Library shows what's available.",
                  "তোমার শ্রেণির বই এখনো যোগ হয়নি। লার্নিং লাইব্রেরিতে যা আছে দেখো।",
                )}
          </p>
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/learn" className="ih-cta">
            <Icon name="book" size={18} />
            {tx("Browse subjects", "বিষয়গুলো দেখো")}
          </Link>
          <Link to="/tutor" className="ih-btn-quiet">
            <Icon name="tutor" size={18} />
            {tx("Ask IntelliTutor", "ইন্টেলিটিউটরকে জিজ্ঞেস করো")}
          </Link>
        </div>
      </Card>
    );

  const subj = subjectById(r.subject);
  const pct =
    r.kind === "session" && r.detail.total
      ? Math.round(((r.detail.answered ?? 0) / r.detail.total) * 100)
      : null;
  const when = d.resumeMeta?.at ? relativeDay(d.resumeMeta.at, d.today.day, lang) : null;
  const completed = d.resumeMeta?.completed ?? false;
  const status = completed
    ? tx("Chapter completed", "অধ্যায় সম্পন্ন")
    : r.kind === "session"
      ? tx(
          `${r.detail.answered ?? 0} of ${r.detail.total ?? 0} answered`,
          `${bnDigits(r.detail.total ?? 0)}টির ${bnDigits(r.detail.answered ?? 0)}টি উত্তর দেওয়া`,
        )
      : tx("In progress", "চলছে");
  const resumeSession = async () => {
    setStarting(true);
    setFailed(false);
    const res = await call(startLearningSession({ data: { chapterId: r.id } }));
    setStarting(false);
    if (res.ok)
      void navigate({
        to: "/practice/session/$sessionId",
        params: { sessionId: (res as { id: string }).id },
      });
    else setFailed(true);
  };
  return (
    <Card
      className="ih-app-hero relative flex flex-col justify-between overflow-hidden p-6 md:p-8"
      testid="continue"
    >
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="ih-kicker text-pink-text">
            {r.kind === "session"
              ? tx("Your session", "তোমার সেশন")
              : tx("Continue learning", "শেখা চালিয়ে যাও")}
          </p>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${completed ? "bg-sage-soft text-sage" : "bg-lilac text-ink-mid"}`}
            data-testid="resume-status"
          >
            {completed && <Icon name="check" size={13} />}
            {status}
          </span>
        </div>
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-mid">
          {subj && (
            <span className="inline-flex items-center gap-2 font-semibold text-ink">
              <SubjectPic id={subj.id} size={26} />
              {t(subj.short)}
            </span>
          )}
          <span aria-hidden className="text-ink-low">
            ·
          </span>
          <span className="truncate">{r.book}</span>
        </p>
        <h2
          className="mt-2 font-display text-[24px] font-bold leading-[1.2] text-ink md:text-[30px]"
          lang={r.subject.startsWith("english") ? "en" : "bn"}
          data-testid="resume-title"
        >
          {r.title}
        </h2>
        {when && (
          <p className="mt-2 text-[13px] text-ink-low" data-testid="resume-when">
            {r.kind === "session"
              ? tx(`Started ${when}`, `শুরু: ${when}`)
              : tx(`Last opened ${when}`, `শেষ খোলা: ${when}`)}
          </p>
        )}
        {pct !== null && (
          <div className="mt-5 flex max-w-[360px] items-center gap-3">
            <div
              role="progressbar"
              aria-label={tx("Progress in this session", "এই সেশনের অগ্রগতি")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="ih-track h-1.5 flex-1 overflow-hidden rounded-full"
            >
              <div
                className="ih-grow h-full rounded-full bg-rose"
                style={{ width: `${Math.max(pct, 3)}%` }}
              />
            </div>
            <span className="shrink-0 text-[13px] tabular-nums text-ink-low">
              {lang === "bn" ? `${bnDigits(pct)}%` : `${pct}%`}
            </span>
          </div>
        )}
      </div>
      <div className="relative mt-7 flex flex-wrap gap-3">
        {r.kind === "session" ? (
          <Link
            to="/practice/session/$sessionId"
            params={{ sessionId: r.id }}
            className="ih-cta"
            data-testid="resume"
          >
            <Icon name="play" size={18} />
            {tx("Resume session", "সেশন চালিয়ে যাও")}
          </Link>
        ) : (
          <>
            <Link
              to="/chapters/$chapterId"
              params={{ chapterId: r.id }}
              className="ih-cta"
              data-testid="resume"
            >
              <Icon name="play" size={18} />
              {tx("Resume chapter", "অধ্যায়ে ফিরে যাও")}
            </Link>
            {(r.detail.questions ?? 0) > 0 && (
              <button
                type="button"
                disabled={starting}
                onClick={() => void resumeSession()}
                className="ih-btn-quiet disabled:opacity-60"
              >
                {starting ? tx("Starting…", "শুরু হচ্ছে…") : tx("Practise it", "অনুশীলন করো")}
              </button>
            )}
          </>
        )}
      </div>
      {failed && (
        <p role="alert" className="relative mt-3 text-[13px] text-again">
          {tx("Couldn't start the session. Try again.", "সেশন শুরু হয়নি। আবার চেষ্টা করো।")}
        </p>
      )}
    </Card>
  );
}

/* ───────────── Syllabus completion ───────────── */

function SyllabusCard({ d }: { d: Data }) {
  const { tx, lang } = useLearner();
  const s = d.syllabus;
  const pct = s.status === "ok" ? percent(s.done, s.total) : null;
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  return (
    <RailSection testid="syllabus">
      <CardHead kicker={tx("Syllabus", "সিলেবাস")} title={tx("Completion", "সম্পন্ন")} />
      {s.status === "ok" && pct !== null ? (
        <div className="mt-4 flex items-center gap-5">
          <Ring
            pct={pct}
            label={tx(`${pct}% of the syllabus completed`, `সিলেবাসের ${num(pct)}% সম্পন্ন`)}
          />
          <div className="min-w-0">
            <p
              className="font-display text-[34px] font-extrabold leading-none tabular-nums text-ink"
              data-testid="syllabus-count"
            >
              {num(s.done)}
              <span className="text-[20px] font-bold text-ink-low"> / {num(s.total)}</span>
            </p>
            <p className="mt-1.5 text-[14px] text-ink-mid">
              {tx("chapters completed", "অধ্যায় সম্পন্ন")}
            </p>
            <p className="mt-3 text-[12.5px] leading-snug text-ink-low">
              {tx(
                "A chapter counts once you've opened it, answered 5+ questions and scored 60%+ — then marked it done in Learning Coach.",
                "অধ্যায় খুলে ৫+ প্রশ্নের উত্তর দিয়ে ৬০%+ পেলে, লার্নিং কোচে ‘সম্পন্ন’ চিহ্নিত করলে গণনা হয়।",
              )}
            </p>
          </div>
        </div>
      ) : (
        <div
          className="mt-3 text-[14px] leading-relaxed text-ink-mid"
          data-testid="syllabus-unavailable"
        >
          {s.status === "no_books"
            ? tx(
                "Your class's chapters aren't available yet, so there's nothing to measure.",
                "তোমার শ্রেণির অধ্যায় এখনো নেই, তাই মাপার কিছু নেই।",
              )
            : tx(
                `Completion tracking isn't switched on here yet, so no percentage is shown. Your class has ${s.total} chapters.`,
                `এখানে সম্পন্ন-হিসাব এখনো চালু হয়নি, তাই কোনো শতাংশ দেখানো হচ্ছে না। তোমার শ্রেণিতে ${num(s.total)}টি অধ্যায়।`,
              )}
        </div>
      )}
      <Link
        to="/coach"
        className="mt-4 inline-flex items-center gap-1 self-start text-[14px] font-semibold text-ink hover:underline"
      >
        {tx("Mark a chapter done", "অধ্যায় সম্পন্ন চিহ্নিত করো")}
        <Icon name="arrow" size={14} />
      </Link>
    </RailSection>
  );
}

function Ring({ pct, label }: { pct: number; label: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--ih-track)" strokeWidth="9" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="var(--color-sage-fill)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${(c * pct) / 100} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text
        x="50"
        y="55"
        textAnchor="middle"
        className="font-display"
        fontSize="18"
        fontWeight="800"
        fill="var(--color-ink)"
      >
        {pct}%
      </text>
    </svg>
  );
}

/* ───────────── Streak ───────────── */

function StreakCard({ d }: { d: Data }) {
  const { tx, lang } = useLearner();
  const st = d.streak;
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const dayName = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
      weekday: "narrow",
      timeZone: "UTC",
    });
  const fresh = st.current === 0 && st.best === 0;
  return (
    <RailSection testid="streak">
      <CardHead
        kicker={tx("Study streak", "পড়ার ধারাবাহিকতা")}
        title={fresh ? tx("Start today", "আজ শুরু করো") : tx("Keep it going", "চালিয়ে যাও")}
      />
      <div className="mt-4 flex items-end gap-6">
        <div>
          <p
            className="font-display text-[44px] font-extrabold leading-none tabular-nums text-coral-deep"
            data-testid="streak-current"
          >
            {num(st.current)}
          </p>
          <p className="mt-1 text-[13px] text-ink-mid">
            {tx(st.current === 1 ? "day in a row" : "days in a row", "দিন টানা")}
          </p>
        </div>
        {st.best > 0 && (
          <div className="pb-1">
            <p
              className="font-display text-[20px] font-bold leading-none tabular-nums text-ink"
              data-testid="streak-best"
            >
              {num(st.best)}
            </p>
            <p className="mt-1 text-[13px] text-ink-low">{tx("longest", "সর্বোচ্চ")}</p>
          </div>
        )}
      </div>
      <ol className="mt-5 grid grid-cols-7 gap-1.5" aria-label={tx("The last 7 days", "গত ৭ দিন")}>
        {d.week.map((w, i) => {
          const isToday = i === d.week.length - 1;
          return (
            <li key={w.day} className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-[12px] ${w.active ? "ih-c-mint text-[#191d23]" : w.frozen ? "ih-week-frozen" : "ih-track text-ink-low"} ${isToday ? "ring-2 ring-rose ring-offset-2 ring-offset-sheet" : ""}`}
                data-frozen={w.frozen ? "1" : undefined}
                aria-label={`${w.day}: ${w.active ? tx("studied", "পড়েছ") : w.frozen ? tx("streak freeze", "ধারা-ফ্রিজ") : tx("no study", "পড়া হয়নি")}${isToday ? tx(" (today)", " (আজ)") : ""}`}
              >
                {w.active ? <Icon name="check" size={14} /> : w.frozen ? <IceCube size={20} /> : ""}
              </span>
              <span className="text-[11px] text-ink-low" aria-hidden>
                {dayName(w.day)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[13px] text-ink-mid" data-testid="streak-today">
        {st.activeToday
          ? tx("You've studied today.", "আজ তুমি পড়েছ।")
          : st.current > 0
            ? tx("Study today to keep your streak.", "ধারাবাহিকতা ধরে রাখতে আজ পড়ো।")
            : tx(
                "Answer one question to start a streak.",
                "একটি প্রশ্নের উত্তর দিলেই ধারাবাহিকতা শুরু।",
              )}
      </p>
      <p className="mt-auto pt-3 text-[12px] leading-snug text-ink-low">
        {tx(
          "A study day: you answered a practice question, explained an idea back, or finished a session (Bangladesh time). Missed a day? A streak freeze covers it.",
          "পড়ার দিন: অনুশীলনের প্রশ্নের উত্তর, নিজের ভাষায় ব্যাখ্যা, বা সেশন শেষ করা (বাংলাদেশ সময়)। একদিন বাদ পড়লে ধারা-ফ্রিজ সেটা ঢেকে দেয়।",
        )}
      </p>
    </RailSection>
  );
}

/* ───────────── Subject progress ───────────── */

function SubjectProgress({ d }: { d: Data }) {
  const { tx, t, lang } = useLearner();
  const by = new Map(d.syllabus.bySubject.map((x) => [x.subject, x]));
  const subjects = d.subjects.filter((s) => s.books > 0);
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  return (
    <section data-testid="subjects">
      <div className="flex items-start justify-between gap-3">
        <CardHead
          kicker={tx("Subjects", "বিষয়")}
          title={tx("Progress by subject", "বিষয়ভিত্তিক অগ্রগতি")}
        />
        <Link
          to="/learn"
          className="inline-flex shrink-0 items-center gap-1 pt-1 text-[14px] font-semibold text-ink hover:underline"
        >
          {tx("Library", "লাইব্রেরি")}
          <Icon name="arrow" size={14} />
        </Link>
      </div>
      {subjects.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink-mid">
          {tx("No books for your class yet.", "তোমার শ্রেণির বই এখনো নেই।")}
        </p>
      ) : (
        <ul className="ih-panel mt-3 divide-y divide-line px-5">
          {subjects.map((s) => {
            const p = by.get(s.id);
            const pct = p && d.syllabus.status === "ok" ? percent(p.done, p.total) : null;
            const acc = s.attempts >= 5 ? percent(s.correct, s.attempts) : null;
            return (
              <li key={s.id}>
                <Link
                  to="/subjects/$subjectId"
                  params={{ subjectId: s.id }}
                  search={{ medium: "bangla" }}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <SubjectPic id={s.id} size={32} />
                    <span className="truncate text-[15px] font-semibold text-ink group-hover:underline">
                      {t(s.short)}
                    </span>
                  </span>
                  <span className="text-right text-[12.5px] tabular-nums text-ink-low">
                    {p
                      ? tx(
                          `${p.done}/${p.total} chapters`,
                          `${num(p.done)}/${num(p.total)} অধ্যায়`,
                        )
                      : ""}
                    {acc !== null && (
                      <span className="ml-2 text-ink-mid">
                        {tx(`· ${acc}% right`, `· ${num(acc)}% সঠিক`)}
                      </span>
                    )}
                  </span>
                  <span
                    className="ih-track col-span-2 h-1.5 overflow-hidden rounded-full"
                    role="progressbar"
                    aria-label={tx(
                      `${t(s.short)} chapters completed`,
                      `${t(s.short)} অধ্যায় সম্পন্ন`,
                    )}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct ?? 0}
                  >
                    {pct !== null && pct > 0 && (
                      <span
                        className="block h-full rounded-full bg-sage-fill"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[12px] text-ink-low">
        {tx(
          "“% right” appears after 5 answers in a subject.",
          "কোনো বিষয়ে ৫টি উত্তরের পর “% সঠিক” দেখা যায়।",
        )}
      </p>
    </section>
  );
}

/* ───────────── Assessments ───────────── */

function AssessmentCard({ d }: { d: Data }) {
  const { tx, lang } = useLearner();
  const a = d.assessments;
  const num = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const latest = a[0];
  const trend = assessmentTrend(a);
  return (
    <RailSection testid="assessment">
      <CardHead
        kicker={tx("Assessment", "মূল্যায়ন")}
        title={tx("Recent results", "সাম্প্রতিক ফলাফল")}
      />
      {!latest ? (
        <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
          <p className="text-[14px] leading-relaxed text-ink-mid">
            {tx(
              "No quiz or session finished yet. Your scores will appear here.",
              "এখনো কোনো কুইজ বা সেশন শেষ হয়নি। তোমার নম্বর এখানে দেখা যাবে।",
            )}
          </p>
          <Link to="/quiz" className="ih-btn-quiet self-start">
            <Icon name="practice" size={18} />
            {tx("Take a quick quiz", "একটি দ্রুত কুইজ দাও")}
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p
                className="font-display text-[34px] font-extrabold leading-none tabular-nums text-ink"
                data-testid="assessment-latest"
              >
                {num(latest.correct)}
                <span className="text-[20px] font-bold text-ink-low">
                  {" "}
                  / {num(latest.answered)}
                </span>
              </p>
              <p className="mt-1.5 truncate text-[13px] text-ink-mid" lang="bn">
                {latest.kind === "session"
                  ? tx("Learning Session", "লার্নিং সেশন")
                  : tx("Quiz", "কুইজ")}
                {latest.chapter ? ` · ${latest.chapter}` : ""} ·{" "}
                {relativeDay(latest.at, d.today.day, lang)}
              </p>
            </div>
            {trend && (
              <Spark
                points={trend}
                label={tx(
                  "Scores of your recent assessments, oldest to newest",
                  "সাম্প্রতিক মূল্যায়নের নম্বর, পুরনো থেকে নতুন",
                )}
              />
            )}
          </div>
          <p className="mt-4 text-[12.5px] text-ink-low" data-testid="assessment-trend-note">
            {trend
              ? tx(
                  `Your last ${trend.length} results, as % correct. Different quizzes cover different chapters, so read this as a rough picture.`,
                  `শেষ ${num(trend.length)}টি ফলাফল, সঠিকের % হিসেবে। ভিন্ন কুইজে ভিন্ন অধ্যায়, তাই এটি মোটামুটি ছবি।`,
                )
              : tx("A trend appears after 3 results.", "৩টি ফলাফলের পর প্রবণতা দেখা যাবে।")}
          </p>
          <Link
            to="/progress"
            className="mt-auto inline-flex items-center gap-1 self-start pt-4 text-[14px] font-semibold text-ink hover:underline"
          >
            {tx("Learning analytics", "শেখার বিশ্লেষণ")}
            <Icon name="arrow" size={14} />
          </Link>
        </>
      )}
    </RailSection>
  );
}

function Spark({ points, label }: { points: number[]; label: string }) {
  const w = 132,
    h = 48,
    pad = 4;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / Math.max(points.length - 1, 1);
  const y = (v: number) => h - pad - (v / 100) * (h - 2 * pad);
  const path = points
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${label}: ${points.join("%, ")}%`}
      className="shrink-0"
    >
      <line
        x1={pad}
        x2={w - pad}
        y1={y(50)}
        y2={y(50)}
        stroke="var(--color-line)"
        strokeDasharray="3 3"
      />
      <path
        d={path}
        fill="none"
        stroke="var(--color-pink-text)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((v, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(v)}
          r={i === points.length - 1 ? 3.5 : 2.2}
          fill="var(--color-pink-text)"
        />
      ))}
    </svg>
  );
}

/* ───────────── Focus: areas to improve ───────────── */

function FocusCard({ d }: { d: Data }) {
  const { tx } = useLearner();
  const items = d.insights.filter((x) => x.kind !== "start");
  return (
    <RailSection testid="focus">
      <CardHead kicker={tx("Focus", "মনোযোগ")} title={tx("What to work on", "কোথায় কাজ করবে")} />
      {items.length === 0 ? (
        <p className="mt-4 text-[14px] leading-relaxed text-ink-mid" data-testid="focus-empty">
          {d.progress.attempts === 0
            ? tx(
                "Nothing to flag yet. After you answer some questions, weak chapters and repeated mistakes show up here.",
                "এখনো কিছু চিহ্নিত নেই। কিছু প্রশ্নের উত্তর দিলে দুর্বল অধ্যায় আর বারবার হওয়া ভুল এখানে দেখা যাবে।",
              )
            : tx(
                "Nothing needs attention right now. Keep practising.",
                "এই মুহূর্তে বিশেষ মনোযোগের কিছু নেই। অনুশীলন চালিয়ে যাও।",
              )}
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((x) => (
            <InsightRow key={x.id} x={x} />
          ))}
        </ul>
      )}
    </RailSection>
  );
}

function InsightRow({ x }: { x: Data["insights"][number] }) {
  const { tx, t } = useLearner();
  let icon: IconName = "spark";
  let text = "";
  let link: ReactNode = null;
  let good = false;
  const go =
    "inline-flex shrink-0 items-center gap-1 text-[13.5px] font-semibold text-ink hover:underline";
  if (x.kind === "due") {
    icon = "revision";
    text = tx(
      `${x.n} question${x.n > 1 ? "s are" : " is"} ready to revise today.`,
      `আজ ${bnDigits(x.n)}টি প্রশ্ন পুনরালোচনার জন্য প্রস্তুত।`,
    );
    link = (
      <Link to="/revision" className={go}>
        {tx("Revise", "পুনরালোচনা")}
        <Icon name="arrow" size={13} />
      </Link>
    );
  } else if (x.kind === "weak") {
    icon = "practice";
    text = tx(
      `“${x.title}”: ${x.n} of your last ${x.m} answers were right.`,
      `“${x.title}”: শেষ ${bnDigits(x.m)}টির ${bnDigits(x.n)}টি সঠিক।`,
    );
    link = x.chapterId ? (
      <Link to="/chapters/$chapterId" params={{ chapterId: x.chapterId }} className={go}>
        {tx("Open", "খোলো")}
        <Icon name="arrow" size={13} />
      </Link>
    ) : null;
  } else if (x.kind === "pattern") {
    const m: L | undefined = x.tag ? MISCONCEPTIONS[x.tag] : undefined;
    icon = "radar";
    text =
      tx(`The same mistake on ${x.n} questions`, `${bnDigits(x.n)}টি প্রশ্নে একই ভুল`) +
      (m ? `: ${t(m)}` : ".");
    link = (
      <Link to="/mistakes" className={go}>
        {tx("See it", "দেখো")}
        <Icon name="arrow" size={13} />
      </Link>
    );
  } else if (x.kind === "improving") {
    icon = "check";
    good = true;
    text = tx(
      `You've fixed ${x.n} earlier mistake${x.n > 1 ? "s" : ""}.`,
      `আগের ${bnDigits(x.n)}টি ভুল শুধরেছ।`,
    );
  }
  return (
    <li
      data-testid="insight"
      className="flex items-center gap-3 rounded-[12px] border border-line px-3 py-2.5"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${good ? "bg-sage-soft text-sage" : "bg-pink-soft text-pink-text"}`}
      >
        <Icon name={icon} size={16} />
      </span>
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-ink-mid" lang="bn">
        {text}
      </p>
      {link}
    </li>
  );
}

/* ───────────── Shared ───────────── */

function RailSection({ children, testid }: { children: ReactNode; testid: string }) {
  return (
    <section
      className="flex flex-col border-b border-line py-6 first:pt-0 last:border-b-0 max-lg:first:pt-6 max-lg:border-t-0"
      data-testid={testid}
    >
      {children}
    </section>
  );
}

function Card({
  children,
  className = "",
  testid,
}: {
  children: ReactNode;
  className?: string;
  testid?: string;
}) {
  return (
    <section
      className={`${className.includes("ih-app-hero") ? "relative rounded-[20px]" : "ih-panel"} ${className}`}
      data-testid={testid}
    >
      {className.includes("ih-app-hero") && (
        <span className="ih-hero-float max-sm:hidden">
          <HeroPic id="sessions" size={58} />
        </span>
      )}
      {children}
    </section>
  );
}

function CardHead({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="ih-kicker text-ink-low">{kicker}</p>
      <h2 className="mt-1 font-display text-[19px] font-bold text-ink">{title}</h2>
    </div>
  );
}
