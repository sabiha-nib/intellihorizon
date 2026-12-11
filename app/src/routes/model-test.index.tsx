import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Button, Empty, LinkButton, Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { cqHome, startCqExam } from "../lib/api/cq.functions";
import { SUBJECTS } from "../lib/curriculum/registry";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/model-test/")({
  beforeLoad: () => requireAccount("/model-test"),
  head: () => ({ meta: [{ title: "Creative-question model test | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: ModelTestHome,
});

type Data = Extract<Awaited<ReturnType<typeof cqHome>>, { ok: true }>;

function ModelTestHome() {
  const { tx, t } = useLearner();
  const nav = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [chapters, setChapters] = useState<string[]>([]);
  const [questions, setQuestions] = useState(3);
  const [answerCount, setAnswerCount] = useState(2);
  const [minutes, setMinutes] = useState(50);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void call(cqHome()).then((r) => (r.ok ? (setD(r as Data), setSubject((r as Data).subjects[0]?.subject ?? "")) : setErr(r.code))); }, []);
  const subj = d?.subjects.find((s) => s.subject === subject) ?? null;
  const max = subj ? (chapters.length ? subj.chapters.filter((c) => chapters.includes(c.id)).reduce((s, c) => s + c.count, 0) : subj.count) : 0;
  // Shown values are clamped to what's available, so the form is never invalid (an out-of-range number input would
  // silently block submitting).
  const qCap = Math.max(1, Math.min(11, max));
  const qShown = Math.max(1, Math.min(questions, qCap));
  const aShown = Math.max(1, Math.min(answerCount, qShown));
  const label = (id: string) => { const s = SUBJECTS.find((x) => x.id === id); return s ? t(s.label) : id; };
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-8">
        <PageTitle title={tx("Creative-question model test", "সৃজনশীল প্রশ্নের মডেল টেস্ট")}
          sub={tx("A timed paper in board format: a stem with parts ক, খ, গ and ঘ, answered in writing. After you submit, mark each part against the reviewed marking scheme. This is practice, not an official board paper or mark.",
            "বোর্ডের ধাঁচে সময় বাঁধা প্রশ্নপত্র: উদ্দীপক আর ক, খ, গ, ঘ অংশ, লিখে উত্তর। জমা দেওয়ার পর যাচাই করা নম্বর-নির্দেশনা দেখে প্রতিটি অংশে নিজে নম্বর দাও। এটি অনুশীলন, বোর্ডের আসল প্রশ্ন বা নম্বর নয়।")} />
        {err && <p role="alert" className="text-again">{t(msg(err)!)}</p>}
        {!d && !err ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : d && d.total === 0 ? (
          <Empty icon="shield" title={tx("No reviewed creative questions yet", "এখনো যাচাই করা সৃজনশীল প্রশ্ন নেই")}
            body={tx("Creative questions appear here only after a teacher has written or checked them and their marking scheme, and they have been published. None has been published for your class and version yet. MCQ and short-answer practice is in IntelliQuiz.", "শিক্ষক প্রশ্ন ও তার নম্বর-নির্দেশনা লিখে বা যাচাই করে প্রকাশ করলে তবেই সৃজনশীল প্রশ্ন এখানে আসে। তোমার শ্রেণি ও ভার্সনে এখনো কোনোটি প্রকাশিত হয়নি। বহুনির্বাচনি ও সংক্ষিপ্ত প্রশ্নের অনুশীলন ইন্টেলিকুইজে।")}
            action={<LinkButton to="/quiz">{tx("Open IntelliQuiz", "ইন্টেলিকুইজ খোলো")}</LinkButton>} />
        ) : d && (
          <Panel className="space-y-4 p-6" aria-labelledby="new-h" data-testid="new-paper">
            <SectionTitle id="new-h" title={tx("Set your paper", "প্রশ্নপত্র ঠিক করো")} sub={tx(`${d.total} reviewed creative question${d.total === 1 ? "" : "s"} available for your class and version.`, `তোমার শ্রেণি ও ভার্সনে ${d.total}টি যাচাই করা সৃজনশীল প্রশ্ন আছে।`)} />
            <form className="space-y-4" onSubmit={async (e) => {
              e.preventDefault(); setBusy(true); setErr(null);
              const r = await call(startCqExam({ data: { subject, chapterIds: chapters, questions: qShown, answerCount: aShown, minutes } }));
              setBusy(false);
              if (r.ok) void nav({ to: "/model-test/$examId", params: { examId: (r as { id: string }).id } }); else setErr(r.code);
            }}>
              <label className="block text-[14px] font-semibold">{tx("Subject", "বিষয়")}
                <select className="mt-1 block h-11 rounded-[12px] border border-line bg-sheet px-3 text-[15px]" value={subject} onChange={(e) => { setSubject(e.target.value); setChapters([]); }}>
                  {d.subjects.map((s) => <option key={s.subject} value={s.subject}>{label(s.subject)} ({s.count})</option>)}
                </select></label>
              {subj && subj.chapters.length > 1 && (
                <fieldset><legend className="text-[14px] font-semibold">{tx("Syllabus (none chosen = all chapters)", "সিলেবাস (কিছু না বাছলে সব অধ্যায়)")}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">{subj.chapters.map((c) => (
                    <label key={c.id} className={`flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-[15px] ${chapters.includes(c.id) ? "border-brand bg-brand-soft" : "border-line"}`}>
                      <input type="checkbox" className="h-4 w-4" checked={chapters.includes(c.id)} onChange={() => setChapters(chapters.includes(c.id) ? chapters.filter((x) => x !== c.id) : [...chapters, c.id])} /><span lang="bn">{c.title}</span> ({c.count})</label>
                  ))}</div>
                </fieldset>
              )}
              <div className="flex flex-wrap gap-4">
                <label className="text-[14px] font-semibold">{tx("Questions on the paper", "প্রশ্নপত্রে প্রশ্ন")}
                  <input type="number" min={1} max={qCap} value={qShown} onChange={(e) => setQuestions(Number(e.target.value))} className="mt-1 block h-11 w-24 rounded-[12px] border border-line bg-sheet px-3 text-[15px]" /></label>
                <label className="text-[14px] font-semibold">{tx("Answer any", "যেকোনো উত্তর")}
                  <input type="number" min={1} max={qShown} value={aShown} onChange={(e) => setAnswerCount(Number(e.target.value))} className="mt-1 block h-11 w-24 rounded-[12px] border border-line bg-sheet px-3 text-[15px]" /></label>
                <label className="text-[14px] font-semibold">{tx("Minutes", "মিনিট")}
                  <input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-1 block h-11 w-24 rounded-[12px] border border-line bg-sheet px-3 text-[15px]" /></label>
              </div>
              <p className="text-[13px] text-ink-low">{tx("Board papers usually set 11 creative questions and ask for 7, in 2 hours 10 minutes. Only the first questions you answer, up to the number asked, are marked.", "বোর্ডে সাধারণত ১১টি সৃজনশীল প্রশ্ন থাকে, ৭টির উত্তর দিতে হয়, ২ ঘণ্টা ১০ মিনিটে। যতটি চাওয়া হয়েছে, প্রথম ততটি উত্তরই নম্বর পায়।")}</p>
              <Button type="submit" disabled={busy || !subject || max === 0}>{busy ? tx("Starting…", "শুরু হচ্ছে…") : tx("Start the paper", "প্রশ্নপত্র শুরু করো")}</Button>
            </form>
          </Panel>
        )}
        {d && d.exams.length > 0 && (
          <section aria-labelledby="past-h">
            <SectionTitle id="past-h" title={tx("Your papers", "তোমার প্রশ্নপত্র")} />
            <ul className="space-y-2">{d.exams.map((e) => (
              <li key={e.id}><Panel as="article" className="flex flex-wrap items-center justify-between gap-2 p-4">
                <p className="text-[15px]">{new Date(e.startedAt).toLocaleString()} · {tx(`${e.questions} questions, answer ${e.answerCount}`, `${e.questions}টি প্রশ্ন, উত্তর ${e.answerCount}টি`)} · {e.status === "marked" && e.result ? tx(`${e.result.awarded} of ${e.result.possible} (self-marked)`, `${e.result.possible}-এর মধ্যে ${e.result.awarded} (নিজে দেওয়া নম্বর)`) : e.status === "submitted" ? tx("to mark", "নম্বর দেওয়া বাকি") : tx("in progress", "চলছে")}</p>
                <LinkButton to="/model-test/$examId" params={{ examId: e.id }} size="sm" variant="secondary">{e.status === "active" ? tx("Continue", "চালিয়ে যাও") : tx("Open", "খোলো")}</LinkButton>
              </Panel></li>
            ))}</ul>
          </section>
        )}
      </div>
    </Frame>
  );
}
