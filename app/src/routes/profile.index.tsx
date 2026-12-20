import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AccountAvatar } from "../components/auth/Avatar";
import { call, msg } from "../components/auth/messages";
import { LeagueBadge, LeagueCard } from "../components/universe/League";
import { Frame } from "../components/universe/Shell";
import { Icon } from "../components/universe/icons";
import { Button, Empty, Loading, Panel } from "../components/universe/ui";
import { getProfile } from "../lib/api/universe.functions";
import { subjectById } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
import { leagueFor } from "../lib/learning/leagues";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/profile/")({
  beforeLoad: () => requireAccount("/profile"),
  head: () => ({ meta: [{ title: "My profile | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Profile,
});

type Data = Extract<Awaited<ReturnType<typeof getProfile>>, { ok: true }>;

function Profile() {
  const { tx, t, lang, account } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    void call(getProfile()).then((r) => (r.ok ? setD(r as Data) : setErr(r.code)));
  }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  if (err)
    return (
      <Frame>
        <Empty icon="user" title={tx("Your profile didn't load", "প্রোফাইল লোড হয়নি")} body={t(msg(err)!)} action={<Button onClick={() => location.reload()}>{tx("Try again", "আবার চেষ্টা করো")}</Button>} />
      </Frame>
    );
  if (!d)
    return (
      <Frame>
        <Loading label={tx("Loading your profile", "প্রোফাইল লোড হচ্ছে")} />
      </Frame>
    );
  const L = leagueFor(Number(d.level.xp));
  const name = d.fullName || account?.fullName || "";
  const stats = [
    { k: "xp", c: "ih-c-sun", icon: "spark" as const, v: N(Number(d.level.xp)), l: tx("XP", "XP") },
    { k: "streak", c: "ih-c-coral", icon: "sun" as const, v: N(d.streak.current), l: tx("day streak", "দিনের ধারা") },
    { k: "exams", c: "ih-c-sky", icon: "pen" as const, v: N(d.totals.exams), l: tx("mock exams", "মক পরীক্ষা") },
    { k: "sets", c: "ih-c-violet", icon: "practice" as const, v: N(d.totals.sets), l: tx("sets finished", "সেট শেষ") },
    { k: "right", c: "ih-c-mint", icon: "check" as const, v: N(d.totals.correctQuestions), l: tx("questions got right", "প্রশ্ন ঠিক") },
  ];
  return (
    <Frame>
      <div className="mx-auto max-w-[1040px] space-y-6">
        <section className="ih-banner p-6 md:p-8" style={{ ["--league" as string]: L.league.color }} data-testid="profile-banner">
          <div className="relative z-[1] flex flex-wrap items-center gap-5">
            <div className="rounded-full border border-line bg-sheet p-1">
              {account ? <AccountAvatar avatar={account.avatar} name={name} size={96} /> : null}
            </div>
            <div className="min-w-0 flex-1 text-ink">
              <h1 className="font-display text-[28px] font-bold leading-tight" data-testid="profile-name">{name}</h1>
              <p className="text-[15px] font-medium text-ink-mid">
                {[d.grade ? tx(`Class ${d.grade}`, `${N(d.grade)}ম শ্রেণি`) : null, tx(`${L.league.en} league`, `${L.league.bn} লীগ`)].filter(Boolean).join(" · ")}
              </p>
              {d.joined && <p className="text-[13px] text-ink-low">{tx(`Learning since ${d.joined.slice(0, 10)}`, `${d.joined.slice(0, 10)} থেকে শিখছে`)}</p>}
            </div>
            <div className="hidden md:block" aria-hidden="true">
              <LeagueBadge id={L.league.id} size={56} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/profile/avatar" className="ih-on-brand inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[14px] font-semibold" data-testid="edit-avatar">
                <Icon name="user" size={18} />
                {tx("Edit avatar", "অ্যাভাটার বদলাও")}
              </Link>
              <Link to="/settings" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-sheet px-4 text-[14px] font-semibold text-ink hover:bg-lilac">
                <Icon name="settings" size={18} />
                {tx("Settings", "সেটিংস")}
              </Link>
            </div>
          </div>
        </section>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="profile-stats">
          {stats.map((s) => (
            <li key={s.k} className={`ih-qt ${s.c} min-h-0 gap-1.5`} data-testid={`ps-${s.k}`}>
              <Icon name={s.icon} size={20} />
              <span className="font-display text-[28px] font-extrabold leading-none tnum">{s.v}</span>
              <span className="text-[13px] font-semibold">{s.l}</span>
            </li>
          ))}
        </ul>

        <div className="grid gap-6 lg:grid-cols-2">
          <Activity d={d} N={N} />
          <SubjectReport d={d} N={N} />
          <Calendar d={d} N={N} />
          <Panel className="p-6" aria-labelledby="pl-h">
            <h2 id="pl-h" className="sr-only">{tx("League", "লীগ")}</h2>
            <LeagueCard xp={Number(d.level.xp)} />
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

function Activity({ d, N }: { d: Data; N: (n: number) => string }) {
  const { tx, lang } = useLearner();
  const max = Math.max(5, ...d.last7.map((x) => x.answered));
  const total = d.last7.reduce((a, x) => a + x.answered, 0);
  const dayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "UTC" });
  return (
    <Panel className="p-6" aria-labelledby="act-h" data-testid="activity">
      <h2 id="act-h" className="font-display text-[20px] font-bold">{tx("This week", "এই সপ্তাহ")}</h2>
      <p className="text-[14px] text-ink-mid">{tx(`${total} questions answered in the last 7 days`, `গত ৭ দিনে ${N(total)}টি প্রশ্নের উত্তর`)}</p>
      <ol className="mt-5 flex h-40 items-end gap-2" aria-label={tx("Questions answered each day", "প্রতিদিন কত প্রশ্নের উত্তর")}>
        {d.last7.map((x, i) => {
          const h = Math.round((x.answered / max) * 100);
          return (
            <li key={x.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="tnum text-[12px] font-bold text-ink">{x.answered ? N(x.answered) : ""}</span>
              <span
                className={`ih-bar w-full ${i === d.last7.length - 1 ? "ih-bar--today" : ""}`}
                style={{ height: `${Math.max(x.answered ? 6 : 2, h)}%`, opacity: x.answered ? 1 : 0.35 }}
                aria-label={tx(`${x.day}: ${x.answered} answered, ${x.correct} right`, `${x.day}: ${N(x.answered)}টি উত্তর, ${N(x.correct)}টি ঠিক`)}
                role="img"
              />
              <span className="text-[12px] text-ink-mid" aria-hidden="true">{dayName(x.day)}</span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function SubjectReport({ d, N }: { d: Data; N: (n: number) => string }) {
  const { tx, t } = useLearner();
  return (
    <Panel className="p-6" aria-labelledby="sr-h" data-testid="subject-report">
      <h2 id="sr-h" className="font-display text-[20px] font-bold">{tx("Subject report", "বিষয়ভিত্তিক রিপোর্ট")}</h2>
      {d.subjects.length === 0 ? (
        <p className="mt-2 text-[15px] text-ink-mid">
          {tx("Answer a few practice questions and each subject's results appear here.", "কিছু অনুশীলনের প্রশ্নের উত্তর দিলে প্রতিটি বিষয়ের ফল এখানে দেখাবে।")}{" "}
          <Link to="/quiz" className="font-bold text-ink underline">{tx("Start practising", "অনুশীলন শুরু করো")}</Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {d.subjects.map((s) => {
            const sub = subjectById(s.subject);
            const pct = s.attempts ? Math.round((s.correct / s.attempts) * 100) : 0;
            return (
              <li key={s.subject}>
                <details className="group rounded-[14px] border border-line px-3 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center gap-3">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: sub?.hue ?? "#c5bac4" }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-semibold">{sub ? t(sub.label) : s.subject}</span>
                    <span className="tnum text-[14px] font-bold">{N(pct)}%</span>
                    <span className="text-ink-mid transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                  </summary>
                  <div className="ih-qbar mt-2 h-2"><i style={{ width: `${Math.max(3, pct)}%` }} /></div>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                    <span><b className="text-mint-deep">● </b>{tx(`${s.correct} right`, `${N(s.correct)} ঠিক`)}</span>
                    <span><b className="text-coral-deep">● </b>{tx(`${s.attempts - s.correct} wrong`, `${N(s.attempts - s.correct)} ভুল`)}</span>
                    <span><b className="text-sky-deep">● </b>{tx(`${s.questions} different questions`, `${N(s.questions)}টি আলাদা প্রশ্ন`)}</span>
                  </p>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Calendar({ d, N }: { d: Data; N: (n: number) => string }) {
  const { tx, lang } = useLearner();
  const [offset, setOffset] = useState(0);
  const base = new Date(`${d.today}T12:00:00Z`);
  const first = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - offset, 1, 12));
  const y = first.getUTCFullYear();
  const m = first.getUTCMonth();
  const daysIn = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 1) % 7; // weeks start on Saturday, as in Bangladesh
  const on = new Set(d.studyDays);
  const iso = (day: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const month = first.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const heads = lang === "bn" ? ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র"] : ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"];
  const count = Array.from({ length: daysIn }, (_, i) => iso(i + 1)).filter((x) => on.has(x)).length;
  return (
    <Panel className="p-6" aria-labelledby="cal-h" data-testid="calendar">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setOffset((o) => Math.min(3, o + 1))} disabled={offset >= 3} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-lilac disabled:opacity-30" aria-label={tx("Previous month", "আগের মাস")}>‹</button>
        <h2 id="cal-h" className="font-display text-[20px] font-bold">{month}</h2>
        <button type="button" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-lilac disabled:opacity-30" aria-label={tx("Next month", "পরের মাস")}>›</button>
      </div>
      <p className="text-center text-[14px] text-ink-mid">{tx(`${count} study day${count === 1 ? "" : "s"} this month`, `এ মাসে ${N(count)} দিন পড়া`)}</p>
      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center" role="grid" aria-labelledby="cal-h">
        {heads.map((h) => <span key={h} className="text-[12px] font-bold text-ink-mid" role="columnheader">{h}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const day = iso(i + 1);
          const studied = on.has(day);
          return (
            <span key={day} role="gridcell" className={`ih-cal-day ${studied ? "ih-cal-day--on" : "text-ink-mid"} ${day === d.today ? "ih-cal-day--today" : ""}`} aria-label={`${day}${studied ? tx(", studied", ", পড়েছ") : ""}`}>
              {N(i + 1)}
            </span>
          );
        })}
      </div>
    </Panel>
  );
}
