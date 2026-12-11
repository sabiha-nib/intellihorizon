// Study goals and the seven-day plan built from them and the student's record. Used on /plan.
import { useEffect, useState } from "react";

import { call, msg } from "../auth/messages";
import { Badge, Button, LinkButton, Loading, Panel, SectionTitle } from "../universe/ui";
import { SUBJECTS } from "../../lib/curriculum/registry";
import { getStudyPlan, saveStudyGoals } from "../../lib/api/study.functions";
import { useLearner } from "../../lib/store";

type PlanData = Extract<Awaited<ReturnType<typeof getStudyPlan>>, { ok: true }>;
type Task = NonNullable<PlanData["plan"]>["days"][number]["tasks"][number];
const MINUTES = [15, 20, 30, 45, 60, 90, 120, 180];

export function WeekPlan() {
  const { tx, t, lang } = useLearner();
  const [d, setD] = useState<PlanData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const load = () =>
    void call(getStudyPlan()).then((r) => (r.ok ? setD(r as PlanData) : setErr(r.code)));
  useEffect(load, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const subj = (id: string | null) => {
    const s = SUBJECTS.find((x) => x.id === id);
    return s ? t(s.short) : "";
  };
  if (err)
    return (
      <p role="alert" className="text-again">
        {t(msg(err)!)}
      </p>
    );
  if (!d) return <Loading label={tx("Loading your plan", "পরিকল্পনা লোড হচ্ছে")} />;
  const showForm = editing || !d.goals;
  return (
    <>
      <Panel className="space-y-4 p-6" aria-labelledby="goals-h" data-testid="goals">
        <SectionTitle
          id="goals-h"
          title={tx("Your study goals", "তোমার পড়ার লক্ষ্য")}
          sub={tx(
            "Your weekly plan is built from these and from your own answers. Only chapters from your class and version are ever suggested.",
            "এগুলো আর তোমার নিজের উত্তর থেকে সাপ্তাহিক পরিকল্পনা তৈরি হয়। শুধু তোমার শ্রেণি ও ভার্সনের অধ্যায়ই সুপারিশ করা হয়।",
          )}
          action={
            d.goals && !editing ? (
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                {tx("Change goals", "লক্ষ্য বদলাও")}
              </Button>
            ) : undefined
          }
        />
        {showForm ? (
          <GoalsForm
            d={d}
            onSaved={() => {
              setEditing(false);
              load();
            }}
            onCancel={d.goals ? () => setEditing(false) : undefined}
          />
        ) : (
          <p className="text-[15px]">
            {tx(
              `${d.goals!.minutesPerDay} minutes a day`,
              `দিনে ${N(d.goals!.minutesPerDay)} মিনিট`,
            )}{" "}
            ·{" "}
            {d.goals!.subjects.length
              ? d.goals!.subjects.map(subj).join(", ")
              : tx("all subjects", "সব বিষয়")}
            {d.goals!.examDate
              ? tx(` · exam on ${d.goals!.examDate}`, ` · পরীক্ষা ${d.goals!.examDate}`)
              : ""}
          </p>
        )}
      </Panel>
      {d.plan && (
        <Panel className="space-y-4 p-6" aria-labelledby="week-h" data-testid="week-plan">
          <SectionTitle
            id="week-h"
            title={tx("Your next seven days", "পরের সাত দিন")}
            sub={tx(
              `Rebuilt from your record each time you open it. ${d.plan.opened} of ${d.plan.chapters} chapters in your chosen subjects opened so far.`,
              `প্রতিবার খুললে তোমার রেকর্ড থেকে নতুন করে তৈরি হয়। বাছাই করা বিষয়ের ${N(d.plan.chapters)}টি অধ্যায়ের মধ্যে ${N(d.plan.opened)}টি খোলা হয়েছে।`,
            )}
          />
          {d.plan.exam && (
            <p className="rounded-[14px] bg-lilac p-3 text-[15px]" data-testid="exam-pace">
              {d.plan.exam.daysLeft === 0
                ? tx("Your exam is today.", "আজ তোমার পরীক্ষা।")
                : tx(
                    `${d.plan.exam.daysLeft} days to your exam. ${d.plan.exam.chaptersUnopened} chapters not opened yet: about ${d.plan.exam.perWeek} a week to cover them all.`,
                    `পরীক্ষার ${N(d.plan.exam.daysLeft)} দিন বাকি। ${N(d.plan.exam.chaptersUnopened)}টি অধ্যায় এখনো খোলা হয়নি: সব শেষ করতে সপ্তাহে প্রায় ${N(d.plan.exam.perWeek)}টি।`,
                  )}
            </p>
          )}
          <ol className="space-y-3">
            {d.plan.days.map((day, i) => (
              <li key={day.date} className="rounded-[16px] border border-line p-4">
                <p className="text-[14px] font-semibold text-ink-mid">
                  {i === 0
                    ? tx("Today", "আজ")
                    : new Date(day.date + "T00:00:00Z").toLocaleDateString(
                        lang === "bn" ? "bn-BD" : "en-GB",
                        { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" },
                      )}{" "}
                  · {tx(`${day.minutes} min`, `${N(day.minutes)} মিনিট`)}
                </p>
                {day.tasks.length ? (
                  <ul className="mt-2 space-y-2">
                    {day.tasks.map((task, k) => (
                      <TaskRow key={k} task={task} subj={subj} N={N} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[15px] text-ink-low">
                    {tx(
                      "Nothing planned: everything in your chosen subjects is covered for now.",
                      "কিছু পরিকল্পিত নেই: বাছাই করা বিষয়ের সব আপাতত শেষ।",
                    )}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </>
  );
}

function TaskRow({
  task,
  subj,
  N,
}: {
  task: Task;
  subj: (id: string | null) => string;
  N: (n: number) => string;
}) {
  const { tx } = useLearner();
  const [, a, b] = task.reason.split(":");
  const label =
    task.kind === "revise"
      ? tx(`Revise ${a} due questions`, `${N(Number(a))}টি বাকি প্রশ্ন রিভিশন`)
      : task.kind === "fix_weak"
        ? tx("Practise again", "আবার অনুশীলন")
        : task.kind === "check_untested"
          ? tx("Test yourself", "নিজেকে যাচাই")
          : tx("Study the next chapter", "পরের অধ্যায় পড়ো");
  const why =
    task.kind === "revise"
      ? tx("Spaced revision is due.", "নির্ধারিত রিভিশনের সময়।")
      : task.kind === "fix_weak"
        ? tx(
            `${a} of ${b} answers right so far.`,
            `এ পর্যন্ত ${N(Number(b))}টির মধ্যে ${N(Number(a))}টি ঠিক।`,
          )
        : task.kind === "check_untested"
          ? tx(
              `Opened, but only ${a} answers so far.`,
              `খোলা হয়েছে, কিন্তু এ পর্যন্ত মাত্র ${N(Number(a))}টি উত্তর।`,
            )
          : tx("Next in your book, not opened yet.", "বইয়ে পরের অধ্যায়, এখনো খোলা হয়নি।");
  const to =
    task.kind === "revise"
      ? { to: "/revision" }
      : task.kind === "study_new"
        ? { to: "/chapters/$chapterId", params: { chapterId: task.chapterId! } }
        : { to: "/practice/$chapterId", params: { chapterId: task.chapterId! } };
  return (
    <li
      className="flex flex-wrap items-center justify-between gap-2"
      data-testid={`task-${task.kind}`}
    >
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">
          {label}
          {task.title ? <span lang="bn">: {task.title}</span> : null}{" "}
          {task.subject && <Badge tone="neutral">{subj(task.subject)}</Badge>}
        </p>
        <p className="text-[13px] text-ink-low">
          {why} · {tx(`${task.minutes} min`, `${N(task.minutes)} মিনিট`)}
        </p>
      </div>
      <LinkButton {...to} size="sm" variant="secondary">
        {tx("Start", "শুরু")}
      </LinkButton>
    </li>
  );
}

function GoalsForm({
  d,
  onSaved,
  onCancel,
}: {
  d: PlanData;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const { tx, t } = useLearner();
  const [subjects, setSubjects] = useState<string[]>(d.goals?.subjects ?? []);
  const [minutes, setMinutes] = useState(d.goals?.minutesPerDay ?? 30);
  const [exam, setExam] = useState(d.goals?.examDate ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const avail = SUBJECTS.filter((s) => d.subjects.includes(s.id));
  if (!avail.length)
    return (
      <p className="text-[15px] text-ink-mid">
        {tx(
          "No textbooks are available for your class and version yet, so a plan can't be built from the curriculum.",
          "তোমার শ্রেণি ও ভার্সনের পাঠ্যবই এখনো নেই, তাই পাঠ্যক্রম থেকে পরিকল্পনা তৈরি করা যাচ্ছে না।",
        )}
      </p>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const r = await call(
          saveStudyGoals({
            data: { subjects: subjects as never, minutesPerDay: minutes, examDate: exam || null },
          }),
        );
        setBusy(false);
        if (r.ok) onSaved();
        else setErr(r.code);
      }}
    >
      <fieldset>
        <legend className="text-[14px] font-semibold">
          {tx("Subjects to focus on (none chosen = all)", "যে বিষয়ে মনোযোগ (কিছু না বাছলে সব)")}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {avail.map((s) => {
            const on = subjects.includes(s.id);
            return (
              <label
                key={s.id}
                className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-[15px] ${on ? "border-brand bg-brand-soft" : "border-line"}`}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={on}
                  onChange={() =>
                    setSubjects(on ? subjects.filter((x) => x !== s.id) : [...subjects, s.id])
                  }
                />
                {t(s.short)}
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-4">
        <label className="text-[14px] font-semibold">
          {tx("Minutes a day", "দিনে কত মিনিট")}
          <select
            className="mt-1 block h-11 rounded-[12px] border border-line bg-sheet px-3 text-[15px]"
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          >
            {MINUTES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[14px] font-semibold">
          {tx("Exam date (optional)", "পরীক্ষার তারিখ (ইচ্ছা হলে)")}
          <input
            type="date"
            className="mt-1 block h-11 rounded-[12px] border border-line bg-sheet px-3 text-[15px]"
            value={exam}
            onChange={(e) => setExam(e.target.value)}
          />
        </label>
      </div>
      {err && (
        <p role="alert" className="text-again">
          {t(msg(err)!)}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy
            ? tx("Saving…", "রাখা হচ্ছে…")
            : tx("Save and build my plan", "রাখো ও পরিকল্পনা বানাও")}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {tx("Cancel", "বাতিল")}
          </Button>
        )}
      </div>
    </form>
  );
}
