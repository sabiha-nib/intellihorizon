import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { QuestionCard } from "../components/app/QuestionCard";
import { Frame } from "../components/universe/Shell";
import { bnDigits } from "../components/universe/learning";
import { Badge, Button, Empty, HistoryTabs, Loading, PageTitle, Panel } from "../components/universe/ui";
import type { L } from "../content/types";
import { mistakeBook, startQuiz } from "../lib/api/quiz.functions";
import { requireAccount } from "../lib/guard";
import type { MistakeStatus } from "../lib/learning/quiz";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/quiz/mistake-book")({
  beforeLoad: () => requireAccount("/quiz/mistake-book"),
  head: () => ({
    meta: [{ title: "Mistake Book | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: MistakeBook,
});

type Data = Extract<Awaited<ReturnType<typeof mistakeBook>>, { ok: true }>;
type View = "open" | "fixed_once" | "steady" | "saved" | "all";

const STATUS: Record<MistakeStatus, { label: L; tone: "again" | "amber" | "mint"; help: L }> = {
  open: {
    label: { en: "Still wrong", bn: "এখনো ভুল" },
    tone: "again",
    help: { en: "Your last answer was wrong.", bn: "শেষ উত্তর ভুল ছিল।" },
  },
  fixed_once: {
    label: { en: "Right once", bn: "একবার ঠিক" },
    tone: "amber",
    help: {
      en: "Right once since the mistake. One more right answer in a row makes it steady.",
      bn: "ভুলের পর একবার ঠিক। পরপর আরেকবার ঠিক হলে পোক্ত হবে।",
    },
  },
  steady: {
    label: { en: "Steady", bn: "পোক্ত" },
    tone: "mint",
    help: {
      en: "Right at least twice in a row since the last mistake.",
      bn: "শেষ ভুলের পর অন্তত পরপর দুবার ঠিক।",
    },
  },
};
const VIEWS: [View, L][] = [
  ["open", { en: "Still wrong", bn: "এখনো ভুল" }],
  ["fixed_once", { en: "Right once", bn: "একবার ঠিক" }],
  ["steady", { en: "Steady", bn: "পোক্ত" }],
  ["saved", { en: "Saved", bn: "রাখা" }],
  ["all", { en: "All", bn: "সব" }],
];
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-[14px] font-semibold transition-colors ${on ? "border-[#f9a8d4] bg-brand-soft text-ink" : "border-line bg-sheet text-ink-mid hover:border-line-strong"}`;

function MistakeBook() {
  const { tx, t, lang } = useLearner();
  const nav = useNavigate();
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<View>("open");
  const [chapter, setChapter] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState<Set<string>>(new Set());

  useEffect(() => {
    void call(mistakeBook()).then((r) => {
      if (r.ok) {
        setD(r);
        const open = r.items.some((x) => x.status === "open");
        if (!open) setView("all");
      } else setErr(r.code);
    });
  }, []);

  const items = useMemo(
    () =>
      (d?.items ?? []).filter((x) => {
        if (chapter && x.chapterId !== chapter) return false;
        if (view === "all") return true;
        if (view === "saved") return x.bookmarked && !unsaved.has(x.id);
        return x.status === view;
      }),
    [d, view, chapter, unsaved],
  );
  const count = (v: View) =>
    (d?.items ?? []).filter((x) =>
      v === "all" ? true : v === "saved" ? x.bookmarked && !unsaved.has(x.id) : x.status === v,
    ).length;
  const chapters = useMemo(() => {
    const m = new Map<string, { id: string; title: string; position: number; book: string }>();
    for (const x of d?.items ?? [])
      if (x.chapter) m.set(x.chapterId, { id: x.chapterId, ...x.chapter });
    return [...m.values()].sort((a, b) => a.book.localeCompare(b.book) || a.position - b.position);
  }, [d]);

  const practise = async () => {
    const ids = items.map((x) => x.id).slice(0, 30);
    setBusy(true);
    setErr(null);
    const r = await call(
      startQuiz({ data: { mode: "quick", questionIds: ids, count: ids.length } }),
    );
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    void nav({ to: "/quiz/$setId", params: { setId: r.id } });
  };
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "short",
    });

  return (
    <Frame>
      <div className="space-y-6">
        <HistoryTabs current="mistakes" />
        <PageTitle
          title={tx("Mistake Book", "ভুলের খাতা")}
          sub={tx(
            "Every question you have got wrong, and the ones you saved. Each keeps its full history: one right retry is a start, two in a row make it steady.",
            "যেসব প্রশ্ন ভুল করেছ আর যেগুলো রেখেছ। প্রতিটির পুরো ইতিহাস থাকে: একবার ঠিক হলে শুরু, পরপর দুবার ঠিক হলে পোক্ত।",
          )}
        >
          <Link to="/quiz" className="text-[15px] font-semibold text-brand-deep hover:underline">
            {tx("← IntelliQuiz", "← ইন্টেলিকুইজ")}
          </Link>
        </PageTitle>
        {!d && !err && <Loading label={tx("Loading your Mistake Book", "ভুলের খাতা আসছে")} />}
        {err && (
          <p role="alert" className="text-again">
            {t(msg(err) ?? msg("unknown")!)}
          </p>
        )}
        {d && d.items.length === 0 && (
          <Empty
            title={
              d.attempts
                ? tx("No mistakes so far", "এখনো কোনো ভুল নেই")
                : tx("Nothing here yet", "এখানে এখনো কিছু নেই")
            }
            body={
              d.attempts
                ? tx(
                    "Every answer you've given has been right. Questions you get wrong, or save, will collect here.",
                    "তোমার দেওয়া সব উত্তর ঠিক। ভুল করা বা রাখা প্রশ্ন এখানে জমা হবে।",
                  )
                : tx(
                    "Answer some questions first. Anything you get wrong, or save from the Question Bank, will collect here.",
                    "আগে কিছু প্রশ্নের উত্তর দাও। ভুল করা বা প্রশ্ন ব্যাংক থেকে রাখা প্রশ্ন এখানে জমা হবে।",
                  )
            }
            action={
              <Link to="/quiz" className="font-semibold text-brand-deep hover:underline">
                {tx("Start a quick practice", "দ্রুত অনুশীলন শুরু করো")}
              </Link>
            }
          />
        )}
        {d && d.items.length > 0 && (
          <>
            <Panel className="space-y-3 p-4 md:p-5" aria-labelledby="mb-filters">
              <h2 id="mb-filters" className="sr-only">
                {tx("Filters", "ফিল্টার")}
              </h2>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={tx("Status", "অবস্থা")}
                data-testid="mb-views"
              >
                {VIEWS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    className={chip(view === v)}
                    onClick={() => setView(v)}
                  >
                    {t(l)} <span className="font-normal text-ink-low">({N(count(v))})</span>
                  </button>
                ))}
              </div>
              {chapters.length > 1 && (
                <label className="block max-w-md text-[15px] font-semibold">
                  {tx("Chapter", "অধ্যায়")}
                  <select
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    className="mt-1 h-12 w-full rounded-[12px] border border-line bg-lilac px-3 text-[16px] text-ink"
                    lang="bn"
                  >
                    <option value="">{tx("All chapters", "সব অধ্যায়")}</option>
                    {chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.book} · {N(c.position)}. {c.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-[15px] text-ink-mid">
                {tx(
                  `${items.length} question${items.length === 1 ? "" : "s"}`,
                  `${N(items.length)}টি প্রশ্ন`,
                )}
              </p>
              {items.length > 0 && (
                <Button onClick={() => void practise()} disabled={busy} data-testid="mb-practise">
                  {tx(
                    `Practise ${Math.min(30, items.length)} now`,
                    `${N(Math.min(30, items.length))}টি এখন অনুশীলন করো`,
                  )}
                </Button>
              )}
            </div>
            {items.length === 0 ? (
              <Empty
                title={tx("None in this view", "এই ভাগে কিছু নেই")}
                body={
                  view === "open"
                    ? tx(
                        "No question is still wrong. Well done; keep the 'Right once' ones going until they are steady.",
                        "কোনো প্রশ্ন এখন আর ভুল নেই। দারুণ; 'একবার ঠিক' গুলো পোক্ত হওয়া পর্যন্ত চালিয়ে যাও।",
                      )
                    : tx("Choose another view above.", "ওপর থেকে অন্য ভাগ বাছো।")
                }
              />
            ) : (
              <ol className="space-y-3" data-testid="mb-list">
                {items.map((x) => {
                  const st = x.status ? STATUS[x.status] : null;
                  return (
                    <li key={x.id}>
                      <QuestionCard
                        q={x}
                        meta={
                          x.chapter
                            ? `${x.chapter.book}, ${tx("chapter", "অধ্যায়")} ${N(x.chapter.position)}`
                            : undefined
                        }
                        onBookmarked={(on) =>
                          setUnsaved((s) => {
                            const n = new Set(s);
                            if (on) n.delete(x.id);
                            else n.add(x.id);
                            return n;
                          })
                        }
                        top={
                          <div
                            className="mb-2 flex flex-wrap items-center gap-2"
                            data-testid="mb-status"
                          >
                            {st ? (
                              <Badge tone={st.tone}>{t(st.label)}</Badge>
                            ) : (
                              <Badge tone="brand">
                                {tx("Saved, not tried", "রাখা, চেষ্টা হয়নি")}
                              </Badge>
                            )}
                            {x.history.length > 0 && (
                              <span
                                className="flex items-center gap-1"
                                role="img"
                                aria-label={tx(
                                  `History: ${x.history.map((h) => (h.correct ? "right" : "wrong")).join(", ")}`,
                                  `ইতিহাস: ${x.history.map((h) => (h.correct ? "ঠিক" : "ভুল")).join(", ")}`,
                                )}
                                data-testid="mb-history"
                              >
                                {x.history.slice(-12).map((h, k) => (
                                  <span
                                    key={k}
                                    title={day(h.at)}
                                    aria-hidden="true"
                                    className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold leading-none ${h.correct ? "border-mint bg-mint-soft text-mint" : "border-again bg-again-soft text-again"}`}
                                  >
                                    {h.correct ? "✓" : "✕"}
                                  </span>
                                ))}
                              </span>
                            )}
                            {st && <span className="text-[13px] text-ink-low">{t(st.help)}</span>}
                          </div>
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
