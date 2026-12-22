import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { BookStatus, EmptyState } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { SubjectDot } from "../components/universe/icons";
import { getSubject } from "../lib/api/learning.functions";
import { BOOKS, bnClass, isSubjectId, subjectById } from "../lib/curriculum/registry";
import { chapterState, completionGap, nextChapter, type ChapterFacts } from "../lib/learning/chapter-path";
import { STATE_NEXT, StateChip, StepMeter } from "../components/app/ChapterPath";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/subjects/$subjectId")({
  validateSearch: (s: Record<string, unknown>): { medium?: "bangla" } => ({ medium: s.medium === "bangla" ? "bangla" : undefined }),
  head: ({ params }) => ({ meta: [{ title: `${subjectById(params.subjectId)?.label.en ?? "Subject"} | IntelliHorizon` }] }),
  component: SubjectPage,
});

type Data = Extract<Awaited<ReturnType<typeof getSubject>>, { ok: true }>;

function SubjectPage() {
  const { subjectId } = Route.useParams();
  const { medium } = Route.useSearch();
  const { t, tx, account } = useLearner();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!isSubjectId(subjectId)) return;
    setData(null);
    void call(getSubject({ data: { subjectId, medium: medium ?? null } })).then((r) => (r.ok ? setData(r as Data) : setErr(true)));
  }, [subjectId, medium]);

  if (!isSubjectId(subjectId)) {
    return (
      <PaperPage>
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <EmptyState title={tx("Not one of our subjects", "আমাদের কোনো বিষয় নয়")} body={tx("This link doesn't match any subject IntelliHorizon covers.", "এই লিংক ইন্টেলিহরাইজনের কোনো বিষয়ের সাথে মেলে না।")} action={<Link to="/learn" className="font-semibold underline decoration-dashed underline-offset-4">{tx("See your subjects", "তোমার বিষয়গুলো দেখো")}</Link>} />
        </main>
      </PaperPage>
    );
  }
  const s = subjectById(subjectId)!;
  const pct = (c: number, a: number) => (a ? Math.round((c / a) * 100) : 0);
  const facts = (c: { id: string; questions: number }): ChapterFacts => ({
    opened: data?.mine?.opened.includes(c.id) ?? false, tutored: data?.mine?.tutored.includes(c.id) ?? false,
    attempts: data?.mine?.stats[c.id]?.attempts ?? 0, correct: data?.mine?.stats[c.id]?.correct ?? 0,
    completed: data?.mine?.completed?.includes(c.id) ?? false, questions: c.questions,
  });
  const touched = (c: { id: string }) => [data?.mine?.openedAt[c.id] ?? "", data?.mine?.stats[c.id]?.last ?? ""].sort().pop() ?? "";
  const upNext = data ? nextChapter(data.chapters, facts, touched) : null;
  const active = !!data?.mine && (data.mine.attempts > 0 || data.mine.opened.length > 0 || data.mine.threads > 0);
  return (
    <PaperPage>
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pt-6 md:px-6">
        <Link to="/learn" className="text-sm text-ink-mid hover:text-ink">{tx("All your subjects", "তোমার সব বিষয়")}</Link>
        <header>
          <span aria-hidden="true" className="block h-1.5 w-14 rounded-full" style={{ background: s.hue }} />
          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight md:text-4xl">{t(s.label)}</h1>
          <p className="mt-1 text-ink-mid">{t({ en: s.label.bn, bn: s.label.en })} · {data ? tx(`Class ${data.grade}`, `${bnClass(data.grade)} শ্রেণি`) : ""} · {data ? tx("Bangla medium", "বাংলা মাধ্যম") : ""}</p>
          {data && !data.inClass && <p className="mt-3 max-w-[64ch] border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-mid" data-testid="not-in-class">{data.grade >= 9 ? tx(`${s.label.en} is not one of the Class ${data.grade} subjects here: the Class 9-10 books supplied are Physics, Chemistry and Biology (no general Science book).`, `${s.label.bn} এখানে ${bnClass(data.grade)} শ্রেণির বিষয় নয়: ৯ম-১০ম শ্রেণির জন্য পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান বই দেওয়া হয়েছে (সাধারণ বিজ্ঞান বই নেই)।`) : tx(`${s.label.en} starts in Class 9. In Class ${data.grade}, these topics are part of your subjects (physics, chemistry and biology are in Science).`, `${s.label.bn} শুরু হয় ৯ম শ্রেণিতে। ${bnClass(data.grade)} শ্রেণিতে এসব বিষয় তোমার বইয়েই আছে (পদার্থ, রসায়ন ও জীববিজ্ঞান বিজ্ঞান বইয়ে)।`)}</p>}
          {s.id === "bangla-1st" && (data?.grade === 9 || data?.grade === 10) && <p className="mt-3 max-w-[64ch] border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-mid">{tx("One subject, two books: Bangla Sahitya (prose and poems) and Bangla Sahapath (the novel 1971 and the play Bohipir). Classes 9 and 10 use the same books.", "একটি বিষয়, দুটি বই: বাংলা সাহিত্য (গদ্য ও কবিতা) এবং বাংলা সহপাঠ (উপন্যাস ১৯৭১ ও নাটক বহিপীর)। ৯ম ও ১০ম শ্রেণি একই বই পড়ে।")}</p>}
          {s.id === "bangla-1st" && data?.grade === 6 && <p className="mt-3 max-w-[64ch] border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-mid">{tx("One subject, two books: Charupath (prose and poems) and Anandapath (stories, a short play and a travel piece for quick reading). The tutor searches both unless you pick one, and every excerpt says which book it came from.", "একটি বিষয়, দুটি বই: চারুপাঠ (গদ্য ও কবিতা) আর আনন্দপাঠ (দ্রুতপঠনের গল্প, নাটিকা ও ভ্রমণকাহিনি)। একটি না বাছলে টিউটর দুটোতেই খোঁজে, আর প্রতিটি উদ্ধৃতিতে লেখা থাকে কোন বই থেকে।")}</p>}
          {s.id === "bangla-1st" && data?.grade === 8 && <p className="mt-3 max-w-[64ch] border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-mid">{tx("One subject, two books: Sahitya Kanika (prose and poems) and Anandapath (stories and a play for quick reading). The tutor searches both unless you pick one, and every excerpt says which book it came from.", "একটি বিষয়, দুটি বই: সাহিত্য-কণিকা (গদ্য ও কবিতা) আর আনন্দপাঠ (দ্রুতপঠনের গল্প ও নাটক)। একটি না বাছলে টিউটর দুটোতেই খোঁজে, আর প্রতিটি উদ্ধৃতিতে লেখা থাকে কোন বই থেকে।")}</p>}
          {s.id === "bangla-1st" && data?.grade === 7 && <p className="mt-3 max-w-[64ch] border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-mid">{tx("One subject, two books: Soptoborna (prose and poems) and Anandapath (stories and a short play for quick reading). The tutor searches both unless you pick one, and every excerpt says which book it came from.", "একটি বিষয়, দুটি বই: সপ্তবর্ণা (গদ্য ও কবিতা) আর আনন্দপাঠ (দ্রুতপঠনের গল্প ও নাটিকা)। একটি না বাছলে টিউটর দুটোতেই খোঁজে, আর প্রতিটি উদ্ধৃতিতে লেখা থাকে কোন বই থেকে।")}</p>}
        </header>
        <nav aria-label={tx("Quick actions", "দ্রুত কাজ")} className="flex flex-wrap gap-2">
          <Link to="/tutor" search={{ subject: s.id }} className="ih-cta">{tx(`Ask about ${s.short.en}`, `${s.short.bn} নিয়ে প্রশ্ন করো`)}</Link>
          <Link to="/search" search={{ subject: s.id }} className="ih-btn-quiet">{tx("Search this subject", "এই বিষয়ে খোঁজো")}</Link>
          {account && <Link to="/saved" className="ih-btn-quiet">{tx("Saved notes", "সংরক্ষিত নোট")}{data?.mine ? ` (${data.mine.saved})` : ""}</Link>}
          {data?.mine && data.mine.due > 0 && <Link to="/practice/review" className="ih-btn-quiet">{tx(`Review due (${data.mine.due})`, `পুনরালোচনা বাকি (${data.mine.due})`)}</Link>}
        </nav>
        {upNext && (() => {
          const st = chapterState(facts(upNext));
          const gap = completionGap(facts(upNext));
          return (
            <section className="ih-pcard ih-continue flex flex-wrap items-center gap-4 p-5" data-testid="subject-next" aria-labelledby="next-h">
              <div className="min-w-0 flex-1">
                <p id="next-h" className="text-[13px] font-semibold text-pink-text">{st === "not_started" ? tx("Up next", "এরপর") : tx("You're in the middle of", "তুমি এটার মাঝখানে আছ")}</p>
                <h2 className="mt-1 font-display text-[20px] font-bold leading-snug" lang={data?.books[0]?.language}>{upNext.label ? `${upNext.label}: ` : ""}{upNext.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-ink-mid">
                  <StateChip state={st} /><StepMeter state={st} />
                  {st === "practising" && <span>{gap.answersLeft > 0 ? tx(`${gap.answersLeft} more answers to complete it`, `সম্পন্ন করতে আরও ${gap.answersLeft}টি উত্তর`) : tx("Get a few more right to complete it", "সম্পন্ন করতে আরও কয়েকটি সঠিক করো")}</span>}
                </div>
              </div>
              <Link to="/chapters/$chapterId" params={{ chapterId: upNext.id }} className="ih-cta">{t(STATE_NEXT[st])}</Link>
            </section>
          );
        })()}
        {data && !upNext && data.chapters.length > 0 && data.mine?.completed && (
          <p className="ih-pcard p-5 font-semibold text-sage" data-testid="subject-all-done">{tx("You've completed every chapter in this subject. Revision keeps it fresh.", "এই বিষয়ের সব অধ্যায় তুমি সম্পন্ন করেছ। পুনরালোচনা মনে রাখতে সাহায্য করে।")}</p>
        )}
        {err && <EmptyState title={tx("Couldn't load this subject", "বিষয়টি লোড হয়নি")} body={tx("Check your connection and try again.", "সংযোগ দেখে আবার চেষ্টা করো।")} />}
        {!data && !err && (
          <div className="ih-panel p-6" aria-busy="true" aria-label={tx("Loading chapters", "অধ্যায় লোড হচ্ছে")}>
            <div className="h-6 w-48 rounded-[6px] bg-lilac" />
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="mt-4 flex gap-3"><span className="h-6 w-6 rounded-full bg-lilac" /><span className="h-5 flex-1 animate-pulse rounded-[6px] bg-lilac motion-reduce:animate-none" /></div>)}
          </div>
        )}
        {data?.mine && active && (
          <dl className="ih-rule grid grid-cols-2 gap-y-4 pt-4 md:grid-cols-4 md:divide-x md:divide-line">
            {[
              [tx("Practice answers", "অনুশীলনের উত্তর"), String(data.mine.attempts)],
              [tx("Right", "সঠিক"), data.mine.attempts ? `${data.mine.correct} (${pct(data.mine.correct, data.mine.attempts)}%)` : "0"],
              [tx("Tutor conversations", "টিউটরের সাথে কথোপকথন"), String(data.mine.threads)],
              data.mine.completed ? [tx("Chapters completed", "সম্পন্ন অধ্যায়"), `${data.mine.completed.length} / ${data.chapters.length}`] : [tx("Chapters opened", "খোলা অধ্যায়"), `${data.mine.opened.length} / ${data.chapters.length}`],
            ].map(([k, v]) => (
              <div key={k} className="md:px-5 md:first:pl-0"><dt className="text-[13px] text-ink-low">{k}</dt><dd className="font-display mt-0.5 text-xl font-bold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        )}
        {data && data.books.length === 0 && (
          <EmptyState title={tx("No book for this version yet", "এই ভার্সনের বই এখনো নেই")} body={data.offering ? t(data.offering.note) : tx("This class isn't offered yet.", "এই শ্রেণি এখনো নেই।")} action={<Link to="/subjects/$subjectId" params={{ subjectId: s.id }} search={{ medium: "bangla" }} className="font-semibold underline decoration-dashed underline-offset-4">{tx("See the Bangla-medium book", "বাংলা মাধ্যমের বই দেখো")}</Link>} />
        )}
        {data?.books.map((b) => {
          const reg = BOOKS.find((x) => x.id === b.id);
          const chs = data.chapters.filter((c) => c.textbook_id === b.id);
          return (
            <section key={b.id} className="ih-panel p-5 md:p-6" aria-labelledby={`b-${b.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id={`b-${b.id}`} className="font-display text-2xl font-bold" lang={b.language}>{b.title}</h2>
                  <p className="mt-1 text-sm text-ink-mid">{reg ? `${reg.titleLatin} · ` : ""}{b.language === "bn" ? tx("printed in Bangla", "বাংলায় ছাপা") : tx("printed in English", "ইংরেজিতে ছাপা")}{b.edition ? ` · ${b.edition}` : ""}{b.page_count ? ` · ${tx(`${b.page_count} PDF pages`, `${b.page_count} পিডিএফ পৃষ্ঠা`)}` : ""}</p>
                </div>
                <div className="flex items-center gap-2"><BookStatus status={b.status} /><Link to="/books/$bookId" params={{ bookId: b.id }} className="text-sm font-semibold underline decoration-dashed underline-offset-4">{tx("Book page", "বইয়ের পাতা")}</Link></div>
              </div>
              <ol className="mt-4 divide-y divide-line border-t border-line">
                {chs.map((c) => {
                  const st = data.mine?.stats[c.id];
                  const done = data.mine?.completed?.includes(c.id) ?? false;
                  const printed = reg && c.start_page !== null && c.end_page !== null ? `${c.start_page - reg.pageOffset}–${c.end_page - reg.pageOffset}` : null;
                  return (
                    <li key={c.id}>
                      <Link to="/chapters/$chapterId" params={{ chapterId: c.id }} className="-mx-2 flex items-start gap-3 rounded-[8px] px-2 py-3 transition-colors hover:bg-lilac" data-testid="chapter-row" data-done={done ? "1" : undefined}>
                        <span className={`mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${done ? "bg-sage-fill text-[#191d23]" : "bg-paper"}`}>{done ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-label={tx("Completed", "সম্পন্ন")}><path d="M5 12.5 10 17l9-10" /></svg> : c.position}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug" lang={b.language}>{c.label ? `${c.label}: ` : ""}{c.title}</span>
                          <span className="block text-xs text-ink-mid">
                            {printed && tx(`pages ${printed}`, `পৃষ্ঠা ${printed}`)}
                            {st && <> · {tx(`${st.correct}/${st.attempts} right`, `${st.attempts}টির ${st.correct}টি সঠিক`)}</>}
                            {c.questions > 0 ? <> · {tx(`${c.questions} practice questions`, `${c.questions}টি অনুশীলনী প্রশ্ন`)}</> : <> · {tx("practice questions coming", "অনুশীলনী প্রশ্ন আসছে")}</>}
                          </span>
                        </span>
                        {data.mine && <StateChip state={chapterState(facts(c))} className="mt-0.5 shrink-0" />}
                        {upNext?.id === c.id && !data.mine && <span className="ih-state ih-state--learning mt-0.5 shrink-0">{tx("Start here", "এখান থেকে শুরু")}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </main>
    </PaperPage>
  );
}
