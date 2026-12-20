import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { QuestionCard } from "../components/app/QuestionCard";
import { Frame } from "../components/universe/Shell";
import { bnDigits } from "../components/universe/learning";
import { Button, Empty, Loading, PageTitle, Panel } from "../components/universe/ui";
import type { L } from "../content/types";
import { questionBank, startQuiz } from "../lib/api/quiz.functions";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/quiz/bank")({
  beforeLoad: () => requireAccount("/quiz/bank"),
  head: () => ({
    meta: [{ title: "Question Bank | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: QuestionBank,
});

type Data = Extract<Awaited<ReturnType<typeof questionBank>>, { ok: true }>;
type QType = "mcq" | "numeric" | "short";
type Status = "any" | "new" | "wrong" | "right" | "saved";
type Origin = "textbook_exercise" | "intellihorizon_reviewed" | "ai_generated" | "open_dataset";
type Filters = {
  chapterIds: string[];
  types: QType[];
  difficulty: number | null;
  origin: Origin | null;
  status: Status;
  text: string;
};
const none: Filters = {
  chapterIds: [],
  types: [],
  difficulty: null,
  origin: null,
  status: "any",
  text: "",
};

const STATUS: [Status, L][] = [
  ["any", { en: "All", bn: "সব" }],
  ["new", { en: "Not tried", bn: "চেষ্টা করা হয়নি" }],
  ["wrong", { en: "Last answer wrong", bn: "শেষ উত্তর ভুল" }],
  ["right", { en: "Last answer right", bn: "শেষ উত্তর ঠিক" }],
  ["saved", { en: "Saved", bn: "রাখা" }],
];
const TYPES: [QType, L][] = [
  ["mcq", { en: "Multiple choice", bn: "বহুনির্বাচনি" }],
  ["numeric", { en: "Numeric", bn: "সংখ্যায় উত্তর" }],
  ["short", { en: "Short answer", bn: "সংক্ষিপ্ত" }],
];
const DIFFS: [number | null, L][] = [
  [null, { en: "Any difficulty", bn: "যেকোনো কাঠিন্য" }],
  [1, { en: "Foundation", bn: "ভিত্তি" }],
  [2, { en: "Developing", bn: "উন্নয়নশীল" }],
  [3, { en: "Applied", bn: "প্রয়োগ" }],
];
const ORIGINS: [Origin, L][] = [
  ["textbook_exercise", { en: "Textbook exercises", bn: "পাঠ্যবইয়ের অনুশীলনী" }],
  ["intellihorizon_reviewed", { en: "IntelliHorizon questions", bn: "ইন্টেলিহরাইজনের প্রশ্ন" }],
  ["ai_generated", { en: "AI-drafted, reviewed", bn: "এআই-খসড়া, পর্যালোচিত" }],
  ["open_dataset", { en: "Open datasets (credited)", bn: "উন্মুক্ত ডেটাসেট (কৃতজ্ঞতাসহ)" }],
];
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-[14px] font-semibold transition-colors ${on ? "border-brand bg-brand-soft text-ink" : "border-line bg-sheet text-ink-mid hover:border-line-strong"}`;

function QuestionBank() {
  const { tx, t, lang } = useLearner();
  const nav = useNavigate();
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const [f, setF] = useState<Filters>(none);
  const [text, setText] = useState("");
  const [offset, setOffset] = useState(0);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [more, setMore] = useState(false);

  useEffect(() => {
    let live = true;
    void call(questionBank({ data: { ...f, offset } })).then((r) => {
      if (!live) return;
      if (r.ok) {
        setD(r);
        setErr(null);
      } else setErr(r.code);
    });
    return () => {
      live = false;
    };
  }, [f, offset]);
  // Debounce the search box so each keystroke is not a request.
  useEffect(() => {
    const id = setTimeout(() => {
      if (text !== f.text) {
        setOffset(0);
        setF((x) => ({ ...x, text }));
      }
    }, 350);
    return () => clearTimeout(id);
  }, [text, f.text]);

  const set = (p: Partial<Filters>) => {
    setOffset(0);
    setF((x) => ({ ...x, ...p }));
  };
  const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const practise = async (ids: string[]) => {
    setBusy(true);
    setErr(null);
    const r = await call(
      startQuiz({
        data: { mode: "quick", questionIds: ids.slice(0, 30), count: Math.min(30, ids.length) },
      }),
    );
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    void nav({ to: "/quiz/$setId", params: { setId: r.id } });
  };
  const filtered = JSON.stringify(f) !== JSON.stringify(none);

  return (
    <Frame>
      <div className="space-y-6">
        <PageTitle
          title={tx("Question Bank", "প্রশ্ন ব্যাংক")}
          sub={tx(
            "Every checked question for your class, with where it comes from. Study with answers, or pick some and practise them as a set.",
            "তোমার শ্রেণির প্রতিটি যাচাই করা প্রশ্ন, কোনটি কোথা থেকে তাসহ। উত্তর দেখে পড়ো, বা কয়েকটি বেছে সেট হিসেবে অনুশীলন করো।",
          )}
        >
          <Link to="/quiz" className="text-[15px] font-semibold text-brand-deep hover:underline">
            {tx("← IntelliQuiz", "← ইন্টেলিকুইজ")}
          </Link>
        </PageTitle>
        {!d && !err && <Loading label={tx("Loading questions", "প্রশ্ন আসছে")} />}
        {err && (
          <p role="alert" className="text-again">
            {t(msg(err) ?? msg("unknown")!)}
          </p>
        )}
        {d && (
          <>
            <Panel className="space-y-4 p-4 md:p-5" aria-labelledby="bank-filters">
              <h2 id="bank-filters" className="sr-only">
                {tx("Filters", "ফিল্টার")}
              </h2>
              <label className="block">
                <span className="sr-only">{tx("Search question text", "প্রশ্নের লেখা খোঁজো")}</span>
                <input
                  type="search"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={80}
                  placeholder={tx("Search the question text…", "প্রশ্নের লেখায় খোঁজো…")}
                  className="h-12 w-full rounded-[12px] border border-line bg-lilac px-4 text-[16px] text-ink"
                  data-testid="bank-search"
                />
              </label>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={tx("Your record", "তোমার রেকর্ড")}
              >
                {STATUS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={f.status === v}
                    className={chip(f.status === v)}
                    onClick={() => set({ status: v })}
                  >
                    {t(l)}
                  </button>
                ))}
              </div>
              {d.chapters.length > 0 && (
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label={tx("Chapters", "অধ্যায়")}
                  data-testid="bank-chapters"
                >
                  {d.chapters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={f.chapterIds.includes(c.id)}
                      className={chip(f.chapterIds.includes(c.id))}
                      onClick={() => set({ chapterIds: toggle(f.chapterIds, c.id) })}
                      lang="bn"
                    >
                      {N(c.position)}. {c.title}{" "}
                      <span className="font-normal text-ink-low">({N(c.n)})</span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                aria-expanded={more}
                onClick={() => setMore(!more)}
                className="text-[15px] font-semibold text-brand-deep hover:underline"
              >
                {more
                  ? tx("Fewer filters", "কম ফিল্টার")
                  : tx("More filters: type, difficulty, source", "আরও ফিল্টার: ধরন, কাঠিন্য, উৎস")}
              </button>
              {more && (
                <div className="space-y-3">
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={tx("Question type", "প্রশ্নের ধরন")}
                  >
                    {TYPES.map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={f.types.includes(v)}
                        className={chip(f.types.includes(v))}
                        onClick={() => set({ types: toggle(f.types, v) })}
                      >
                        {t(l)}
                      </button>
                    ))}
                  </div>
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={tx("Difficulty", "কাঠিন্য")}
                  >
                    {DIFFS.map(([v, l]) => (
                      <button
                        key={String(v)}
                        type="button"
                        aria-pressed={f.difficulty === v}
                        className={chip(f.difficulty === v)}
                        onClick={() => set({ difficulty: v })}
                      >
                        {t(l)}
                      </button>
                    ))}
                  </div>
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={tx("Source", "উৎস")}
                  >
                    {ORIGINS.map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={f.origin === v}
                        disabled={d.counts[v] === 0}
                        className={`${chip(f.origin === v)} disabled:opacity-50`}
                        onClick={() => set({ origin: f.origin === v ? null : v })}
                      >
                        {t(l)} ({N(d.counts[v])})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Panel>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-[15px] text-ink-mid" data-testid="bank-count">
                {tx(
                  `${d.matched} of ${d.total} questions`,
                  `${N(d.total)}টির মধ্যে ${N(d.matched)}টি প্রশ্ন`,
                )}
                {filtered && (
                  <>
                    {" "}
                    ·{" "}
                    <button
                      type="button"
                      className="font-semibold text-brand-deep hover:underline"
                      onClick={() => {
                        setText("");
                        setOffset(0);
                        setF(none);
                      }}
                    >
                      {tx("Clear filters", "ফিল্টার মুছো")}
                    </button>
                  </>
                )}
              </p>
              {d.items.length > 0 && (
                <Button
                  onClick={() => void practise(picked.length ? picked : d.items.map((q) => q.id))}
                  disabled={busy}
                  data-testid="practise-these"
                >
                  {picked.length
                    ? tx(
                        `Practise ${picked.length} selected`,
                        `বাছাই করা ${N(picked.length)}টি অনুশীলন করো`,
                      )
                    : tx(
                        `Practise these ${d.items.length}`,
                        `এই ${N(d.items.length)}টি অনুশীলন করো`,
                      )}
                </Button>
              )}
            </div>

            {d.total === 0 ? (
              <Empty
                title={tx(
                  "No checked questions for your class yet",
                  "তোমার শ্রেণির জন্য এখনো যাচাই করা প্রশ্ন নেই",
                )}
                body={tx(
                  "Questions appear here only after a person has checked them. Until then, ask IntelliTutor about any chapter of your textbook.",
                  "কেউ যাচাই করার পরই প্রশ্ন এখানে আসে। ততদিন পাঠ্যবইয়ের যেকোনো অধ্যায় নিয়ে ইন্টেলিটিউটরকে জিজ্ঞেস করো।",
                )}
                action={
                  <Link to="/tutor" className="font-semibold text-brand-deep hover:underline">
                    {tx("Open IntelliTutor", "ইন্টেলিটিউটর খোলো")}
                  </Link>
                }
              />
            ) : d.items.length === 0 ? (
              <Empty
                title={tx("No question matches these filters", "এই ফিল্টারে কোনো প্রশ্ন নেই")}
                body={tx(
                  "Remove a filter or search for something shorter.",
                  "একটি ফিল্টার সরাও বা ছোট কিছু খোঁজো।",
                )}
              />
            ) : (
              <ol className="space-y-3" data-testid="bank-list">
                {d.items.map((q, k) => {
                  const ch = d.chapters.find((c) => c.id === q.chapterId);
                  const mine = q.mine
                    ? tx(
                        `you: ${q.mine.right} right, ${q.mine.wrong} wrong`,
                        `তুমি: ${N(q.mine.right)} ঠিক, ${N(q.mine.wrong)} ভুল`,
                      )
                    : tx("not tried yet", "এখনো চেষ্টা করোনি");
                  return (
                    <li key={q.id}>
                      <QuestionCard
                        q={q}
                        meta={`${ch ? tx(`chapter ${ch.position}`, `অধ্যায় ${N(ch.position)}`) + " · " : ""}${mine}`}
                        top={
                          <label className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-ink-mid">
                            <input
                              type="checkbox"
                              className="h-5 w-5 accent-[var(--color-brand)]"
                              checked={picked.includes(q.id)}
                              disabled={!picked.includes(q.id) && picked.length >= 30}
                              onChange={() => setPicked(toggle(picked, q.id))}
                            />
                            {tx(`Question ${d.offset + k + 1}`, `প্রশ্ন ${N(d.offset + k + 1)}`)}
                          </label>
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            )}
            {d.matched > 30 && (
              <nav
                className="flex items-center justify-between gap-3"
                aria-label={tx("Pages", "পৃষ্ঠা")}
              >
                <Button
                  variant="secondary"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - 30))}
                >
                  {tx("Previous", "আগের")}
                </Button>
                <span className="text-[14px] text-ink-low">
                  {tx(
                    `${offset + 1}–${Math.min(offset + 30, d.matched)} of ${d.matched}`,
                    `${N(d.matched)}টির ${N(offset + 1)}–${N(Math.min(offset + 30, d.matched))}`,
                  )}
                </span>
                <Button
                  variant="secondary"
                  disabled={offset + 30 >= d.matched}
                  onClick={() => setOffset(offset + 30)}
                >
                  {tx("Next", "পরের")}
                </Button>
              </nav>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
