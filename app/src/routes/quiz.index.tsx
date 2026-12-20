import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ModulePic } from "../components/universe/ModulePics";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Icon, type IconName } from "../components/universe/icons";
import { bnDigits } from "../components/universe/learning";
import { Badge, Button, Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import type { L } from "../content/types";
import { quizHome, startQuiz } from "../lib/api/quiz.functions";
import { requireAccount } from "../lib/guard";
import { EXAM_SECONDS_PER_QUESTION, QUIZ_MODES, filterPool, type QuizMode } from "../lib/learning/quiz";
import { SUBJECTS } from "../lib/curriculum/registry";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/quiz/")({
  // ?mode= opens a mode directly (the dashboard's DailyHorizon, Mistake Replay and Weak Spots cards).
  validateSearch: (s: Record<string, unknown>): { mode?: QuizMode } => ({ mode: (QUIZ_MODES as readonly string[]).includes(String(s.mode)) ? (s.mode as QuizMode) : undefined }),
  beforeLoad: () => requireAccount("/quiz"),
  head: () => ({ meta: [{ title: "IntelliQuiz | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: QuizHome,
});

type Data = Extract<Awaited<ReturnType<typeof quizHome>>, { ok: true }>;

/** The picture for each mode, from the module picture set. */
const MODE_PIC: Record<QuizMode, string> = { daily: "daily", quick: "quiz", chapter: "library", topic: "map", mistakes: "replay", weakness: "weak", exam: "mock" };

export const MODE_INFO: Record<QuizMode, { icon: IconName; title: L; body: L }> = {
  daily: { icon: "sun", title: { en: "Daily Five", bn: "দৈনিক পাঁচ" }, body: { en: "Five questions a day: due revision first, then past mistakes, then new ones.", bn: "দিনে পাঁচটি প্রশ্ন: আগে পুনরালোচনা, তারপর পুরোনো ভুল, তারপর নতুন।" } },
  quick: { icon: "play", title: { en: "Quick practice", bn: "দ্রুত অনুশীলন" }, body: { en: "A short mixed set with feedback after each answer.", bn: "প্রতিটি উত্তরের পর ফিডব্যাকসহ ছোট মিশ্র সেট।" } },
  chapter: { icon: "book", title: { en: "Chapter practice", bn: "অধ্যায় অনুশীলন" }, body: { en: "Questions from across one chapter.", bn: "একটি অধ্যায়ের সব জায়গা থেকে প্রশ্ন।" } },
  topic: { icon: "layers", title: { en: "Topic practice", bn: "টপিক অনুশীলন" }, body: { en: "Questions on one reviewed topic.", bn: "একটি পর্যালোচিত টপিকের প্রশ্ন।" } },
  mistakes: { icon: "revision", title: { en: "Mistake replay", bn: "ভুল আবার করো" }, body: { en: "Questions whose last answer was wrong.", bn: "যেসব প্রশ্নের শেষ উত্তর ভুল ছিল।" } },
  weakness: { icon: "radar", title: { en: "Weak spots", bn: "দুর্বল জায়গা" }, body: { en: "Skills with two or more answers and under 60% right.", bn: "যে দক্ষতায় দুই বা বেশি উত্তরের ৬০%-এর কম ঠিক।" } },
  exam: { icon: "shield", title: { en: "Mock exam", bn: "মক পরীক্ষা" }, body: { en: "Build a timed exam from the chapters you choose; answers are checked when you submit. Practice, not a prediction of your exam.", bn: "নিজের বাছাই করা অধ্যায় দিয়ে সময় বাঁধা পরীক্ষা বানাও; জমা দিলে উত্তর মেলানো। এটি অনুশীলন, পরীক্ষার ফলের পূর্বাভাস নয়।" } },
};

function QuizHome() {
  const { tx, t, lang } = useLearner();
  const nav = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const initialMode = Route.useSearch().mode;
  const [mode, setMode] = useState<QuizMode>(initialMode ?? "quick");
  const [chapterId, setChapterId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  useEffect(() => { void call(quizHome()).then((r) => { if (r.ok) { setD(r as Data); setChapterId((r as Data).chapters[0]?.id ?? ""); setTopicId((r as Data).topics[0]?.id ?? ""); } }); }, []);
  const [mock, setMock] = useState<MockConfig>(emptyMock);
  const start = async () => {
    if (mode === "exam") return startMock();
    setBusy(true); setErr(null);
    const r = await call(startQuiz({ data: { mode, chapterId: mode === "chapter" ? chapterId || null : null, topicId: mode === "topic" ? topicId || null : null, count } }));
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    void nav({ to: "/quiz/$setId", params: { setId: r.id } });
  };
  const fits = d ? filterPool(d.pool.map((q) => ({ chapter_id: q.c, type: q.t, difficulty: q.d })), { chapterIds: mock.chapters, types: mock.types, difficulty: mock.difficulty }).length : 0;
  const mockCount = Math.min(count, fits);
  const startMock = async () => {
    setBusy(true); setErr(null);
    const r = await call(startQuiz({ data: { mode: "exam", chapterIds: mock.chapters, types: mock.types as ("mcq" | "numeric" | "short")[], difficulty: mock.difficulty, count: mockCount, minutes: mock.minutes, strict: true } }));
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    void nav({ to: "/quiz/$setId", params: { setId: r.id } });
  };
  const ERR: Record<string, L> = {
    not_enough: { en: "Fewer questions fit this choice than you asked for. Pick fewer questions or more chapters.", bn: "তোমার বাছাইয়ে চাওয়ার চেয়ে কম প্রশ্ন আছে। প্রশ্ন কমাও বা আরও অধ্যায় বাছো।" },
    no_mistakes: { en: "No past mistakes to replay. Every question you've answered is right on its latest try.", bn: "আবার করার মতো পুরোনো ভুল নেই। যত প্রশ্নের উত্তর দিয়েছ, শেষবার সব ঠিক।" },
    no_weakness: { en: "No weak spot yet: a skill needs two or more answers with under 60% right before it shows up here.", bn: "এখনো দুর্বল জায়গা নেই: কোনো দক্ষতায় দুই বা বেশি উত্তরের ৬০%-এর কম ঠিক হলে এখানে আসবে।" },
    no_questions: { en: "There are no checked questions for this choice yet.", bn: "এই বাছাইয়ের জন্য এখনো যাচাই করা প্রশ্ন নেই।" },
  };
  return (
    <Frame>
      <div className="space-y-8">
        <PageTitle icon="practice" title={tx("IntelliQuiz", "ইন্টেলিকুইজ")} sub={tx("Checked textbook questions, with the reason behind every answer.", "যাচাই করা পাঠ্যবইয়ের প্রশ্ন, প্রতিটি উত্তরের কারণসহ।")} />
        {!d ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : (
          <>
            {d.total === 0 && <p className="text-ink-mid">{d.grade !== null ? tx("No checked questions have been published for your class yet. The tutor still works with your textbooks.", "তোমার শ্রেণির জন্য এখনো যাচাই করা প্রশ্ন প্রকাশিত হয়নি। টিউটর তবুও তোমার পাঠ্যবই দিয়ে কাজ করে।") : tx("No checked questions have been published yet.", "এখনো কোনো যাচাই করা প্রশ্ন প্রকাশিত হয়নি।")}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Link to="/quiz/bank" className="flex items-start gap-3 rounded-[16px] border border-line bg-sheet p-4 hover:border-line-strong" data-testid="link-bank">
                <span className="ih-pic-tile"><ModulePic id="bank" size={34} /></span>
                <span><span className="block font-semibold">{tx("Question Bank", "প্রশ্ন ব্যাংক")}</span><span className="block text-[14px] text-ink-low">{tx("Browse every checked question by chapter, type and difficulty; see where each one comes from.", "অধ্যায়, ধরন ও কাঠিন্য ধরে প্রতিটি যাচাই করা প্রশ্ন দেখো; কোনটি কোথা থেকে, তাও।")}</span></span>
              </Link>
              <Link to="/quiz/mistake-book" className="flex items-start gap-3 rounded-[16px] border border-line bg-sheet p-4 hover:border-line-strong" data-testid="link-mistake-book">
                <span className="ih-pic-tile"><ModulePic id="mistakebook" size={34} /></span>
                <span><span className="block font-semibold">{tx("Mistake Book", "ভুলের খাতা")}{d.mistakes ? ` · ${N(d.mistakes)}` : ""}</span><span className="block text-[14px] text-ink-low">{tx("Questions you got wrong or saved, with every attempt, until you get them right twice in a row.", "যেসব প্রশ্ন ভুল করেছ বা রেখেছ, প্রতিটি চেষ্টাসহ, যতক্ষণ না পরপর দুবার ঠিক হয়।")}</span></span>
              </Link>
            </div>
            <p className="text-[14px] text-ink-low">{tx(`${d.total} checked questions · ${d.chapters.length === 1 ? "1 chapter" : `${d.chapters.length} chapters`}`, `${N(d.total)}টি যাচাই করা প্রশ্ন · ${N(d.chapters.length)}টি অধ্যায়`)}</p>
            <section aria-labelledby="modes-h" className="space-y-3">
              <SectionTitle id="modes-h" title={tx("Choose a mode", "একটি ধরন বাছো")} />
              <div role="radiogroup" aria-labelledby="modes-h" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(MODE_INFO) as QuizMode[]).map((m) => {
                  const off = (m === "topic" && !d.topics.length) || (m === "mistakes" && d.mistakes === 0);
                  return (
                    <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={off} onClick={() => setMode(m)}
                      className={`flex items-start gap-3 rounded-[16px] border p-4 text-left transition-colors disabled:opacity-50 ${mode === m ? "border-brand bg-brand-soft" : "border-line bg-sheet hover:border-line-strong"}`}>
                      <span className="ih-pic-tile"><ModulePic id={MODE_PIC[m]} size={34} /></span>
                      <span>
                        <span className="block font-semibold text-ink">{t(MODE_INFO[m].title)}{m === "daily" && d.daily ? (d.daily.status === "submitted" ? tx(" · done today", " · আজ শেষ") : tx(" · in progress", " · চলছে")) : ""}{m === "mistakes" ? ` · ${N(d.mistakes)}` : ""}</span>
                        <span className="mt-0.5 block text-[14px] text-ink-low">{t(MODE_INFO[m].body)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
            <Panel className="space-y-4 p-5">
              {mode === "exam" && <MockBuilder d={d} mock={mock} setMock={setMock} count={count} setCount={setCount} fits={fits} N={N} />}
              {mode === "chapter" && (
                <label className="block text-[15px] font-semibold">{tx("Chapter", "অধ্যায়")}
                  <select value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="mt-1 h-12 w-full rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink">
                    {d.chapters.map((c) => <option key={c.id} value={c.id}>{c.book}: {c.position}. {c.title} ({N(c.n)})</option>)}
                  </select>
                </label>
              )}
              {mode === "topic" && (
                <label className="block text-[15px] font-semibold">{tx("Topic", "টপিক")}
                  <select value={topicId} onChange={(e) => setTopicId(e.target.value)} className="mt-1 h-12 w-full rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink">
                    {d.topics.map((tp) => <option key={tp.id} value={tp.id}>{tp.title}{tp.title_en ? ` (${tp.title_en})` : ""} · {N(tp.n)}</option>)}
                  </select>
                </label>
              )}
              {mode !== "daily" && mode !== "exam" && (
                <label className="block text-[15px] font-semibold">{tx("Number of questions", "প্রশ্নের সংখ্যা")}
                  <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 h-12 w-full max-w-[12rem] rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink">
                    {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{N(n)}</option>)}
                  </select>
                  <span className="mt-1 block text-[13px] font-normal text-ink-low">{tx("If fewer checked questions fit your choice, you get all of them.", "তোমার বাছাইয়ে এর চেয়ে কম যাচাই করা প্রশ্ন থাকলে সবগুলো পাবে।")}</span>
                </label>
              )}
              {err && <p role="alert" className="text-again">{ERR[err] ? t(ERR[err]) : t(msg(err) ?? msg("unknown")!)}</p>}
              <Button onClick={() => void start()} disabled={busy || d.total === 0 || (mode === "exam" && mockCount === 0)} data-testid="start-quiz">{busy ? tx("Preparing…", "তৈরি হচ্ছে…") : mode === "daily" && d.daily ? tx("Open today's Daily Five", "আজকের দৈনিক পাঁচ খোলো") : mode === "exam" ? tx(`Start a ${mockCount}-question exam · ${examMinutes(mockCount, mock.minutes)} min`, `${N(mockCount)} প্রশ্নের পরীক্ষা শুরু · ${N(examMinutes(mockCount, mock.minutes))} মিনিট`) : tx("Start", "শুরু করো")}</Button>
            </Panel>
            {d.recent.length > 0 && (
              <section aria-labelledby="recent-h" className="space-y-3">
                <SectionTitle id="recent-h" title={tx("Recent practice", "সাম্প্রতিক অনুশীলন")} />
                <ul className="space-y-2">
                  {d.recent.map((r) => (
                    <li key={r.id}>
                      <a href={`/quiz/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line bg-sheet px-4 py-3 hover:border-line-strong">
                        <span className="font-semibold">{t(MODE_INFO[r.mode as QuizMode]?.title ?? { en: r.mode, bn: r.mode })} <span className="font-normal text-ink-mid">· {r.startedAt.slice(0, 10)}</span></span>
                        {r.status === "submitted" ? <Badge tone="brand">{tx(`${r.correct} right of ${r.attempted} answered (${r.total} questions)`, `${N(r.total ?? 0)}টির মধ্যে ${N(r.attempted ?? 0)}টির উত্তর, ${N(r.correct ?? 0)}টি ঠিক`)}</Badge> : <Badge tone="amber">{tx("Not submitted", "জমা হয়নি")}</Badge>}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}

/* ─────────── Mock exam builder ─────────── */

type MockConfig = { chapters: string[]; types: string[]; difficulty: number | null; minutes: number | null };
const emptyMock: MockConfig = { chapters: [], types: [], difficulty: null, minutes: null };
const examMinutes = (count: number, minutes: number | null) => minutes ?? Math.max(1, Math.round((count * EXAM_SECONDS_PER_QUESTION) / 60));
const TYPE_LABEL: Record<string, L> = { mcq: { en: "Multiple choice", bn: "বহুনির্বাচনি" }, numeric: { en: "Numeric answer", bn: "সংখ্যায় উত্তর" }, short: { en: "Short answer", bn: "সংক্ষিপ্ত উত্তর" } };
const DIFF_LABEL: [number | null, L][] = [[null, { en: "Any", bn: "যেকোনো" }], [1, { en: "Foundation", bn: "ভিত্তি" }], [2, { en: "Developing", bn: "উন্নয়নশীল" }], [3, { en: "Applied", bn: "প্রয়োগ" }]];
const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-[14px] font-semibold transition-colors ${on ? "border-brand bg-brand-soft text-ink" : "border-line bg-sheet text-ink-mid hover:border-line-strong"}`;

function MockBuilder({ d, mock, setMock, count, setCount, fits, N }: { d: Data; mock: MockConfig; setMock: (m: MockConfig) => void; count: number; setCount: (n: number) => void; fits: number; N: (n: number) => string }) {
  const { tx, t } = useLearner();
  const [more, setMore] = useState(false);
  const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const subjects = [...new Set(d.chapters.map((c) => c.subject_key))];
  const typesHere = [...new Set(d.pool.map((q) => q.t))];
  const subjectName = (k: string) => { const s = SUBJECTS.find((x) => x.id === k); return s ? t(s.label) : k; };
  return (
    <div className="space-y-5" data-testid="mock-builder">
      <fieldset className="space-y-2">
        <legend className="text-[15px] font-semibold">{tx("Chapters", "অধ্যায়")} <span className="font-normal text-ink-low">· {mock.chapters.length ? tx(`${mock.chapters.length} chosen`, `${N(mock.chapters.length)}টি বাছাই`) : tx("all chapters", "সব অধ্যায়")}</span></legend>
        {subjects.map((sk) => (
          <div key={sk} className="space-y-1.5">
            {subjects.length > 1 && <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-low">{subjectName(sk)}</p>}
            <div className="flex flex-wrap gap-1.5">
              {d.chapters.filter((c) => c.subject_key === sk).map((c) => (
                <button key={c.id} type="button" aria-pressed={mock.chapters.includes(c.id)} onClick={() => setMock({ ...mock, chapters: toggle(mock.chapters, c.id) })} className={chip(mock.chapters.includes(c.id))} lang="bn">
                  {N(c.position)}. {c.title} <span className="font-normal text-ink-low">({N(c.n)})</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {mock.chapters.length > 0 && <button type="button" className="text-[14px] font-semibold text-brand-deep hover:underline" onClick={() => setMock({ ...mock, chapters: [] })}>{tx("Use all chapters", "সব অধ্যায় নাও")}</button>}
      </fieldset>
      <label className="block text-[15px] font-semibold">{tx("Number of questions", "প্রশ্নের সংখ্যা")}
        <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 h-12 w-full max-w-[12rem] rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink" data-testid="mock-count">
          {[5, 10, 15, 20, 25, 30, 40, 50].map((n) => <option key={n} value={n}>{N(n)}</option>)}
        </select>
      </label>
      <p className="text-[14px]" role="status" data-testid="mock-fits">
        {fits === 0 ? <span className="text-again">{tx("No checked questions fit this choice. Choose other chapters or remove a filter.", "এই বাছাইয়ে কোনো যাচাই করা প্রশ্ন নেই। অন্য অধ্যায় বাছো বা একটি ফিল্টার সরাও।")}</span>
          : fits < count ? tx(`Only ${fits} checked question${fits === 1 ? "" : "s"} fit this choice, so the exam will have ${fits}.`, `এই বাছাইয়ে মাত্র ${N(fits)}টি যাচাই করা প্রশ্ন আছে, তাই পরীক্ষায় ${N(fits)}টি থাকবে।`)
          : tx(`${fits} checked questions fit this choice.`, `এই বাছাইয়ে ${N(fits)}টি যাচাই করা প্রশ্ন আছে।`)}
      </p>
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="text-[15px] font-semibold text-brand-deep hover:underline">{more ? tx("Fewer options", "কম অপশন") : tx("More options: time, question type, difficulty", "আরও অপশন: সময়, প্রশ্নের ধরন, কাঠিন্য")}</button>
      {more && (
        <div className="space-y-4 rounded-[14px] border border-line p-4">
          <label className="block text-[15px] font-semibold">{tx("Time limit", "সময়সীমা")}
            <select value={mock.minutes ?? ""} onChange={(e) => setMock({ ...mock, minutes: e.target.value ? Number(e.target.value) : null })} className="mt-1 h-12 w-full max-w-[16rem] rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink" data-testid="mock-minutes">
              <option value="">{tx("Standard: 90 seconds a question", "সাধারণ: প্রতি প্রশ্নে ৯০ সেকেন্ড")}</option>
              {[5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{tx(`${m} minutes`, `${N(m)} মিনিট`)}</option>)}
            </select>
          </label>
          {typesHere.length > 1 && (
            <fieldset><legend className="text-[15px] font-semibold">{tx("Question type", "প্রশ্নের ধরন")}</legend>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{typesHere.map((ty) => <button key={ty} type="button" aria-pressed={mock.types.includes(ty)} onClick={() => setMock({ ...mock, types: toggle(mock.types, ty) })} className={chip(mock.types.includes(ty))}>{t(TYPE_LABEL[ty] ?? { en: ty, bn: ty })}</button>)}</div>
            </fieldset>
          )}
          <fieldset><legend className="text-[15px] font-semibold">{tx("Difficulty", "কাঠিন্য")}</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">{DIFF_LABEL.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={mock.difficulty === v} onClick={() => setMock({ ...mock, difficulty: v })} className={chip(mock.difficulty === v)}>{t(l)}</button>)}</div>
          </fieldset>
        </div>
      )}
      <p className="text-[13px] text-ink-low">{tx("Questions come only from your own class's checked questions. No question is labelled an official board question unless its source says so.", "প্রশ্ন আসে শুধু তোমার শ্রেণির যাচাই করা প্রশ্ন থেকে। উৎসে না থাকলে কোনো প্রশ্নকে বোর্ডের আনুষ্ঠানিক প্রশ্ন বলা হয় না।")}</p>
    </div>
  );
}
