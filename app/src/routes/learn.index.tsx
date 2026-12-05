import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { BookStatus, EmptyState, PageHeader, card } from "../components/app/kit";
import { PaperPage } from "../components/edu/ui";
import { btnClass } from "../components/universe/ui";
import { getCatalog } from "../lib/api/learning.functions";
import { bnClass } from "../lib/curriculum/registry";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/learn/")({
  head: () => ({ meta: [{ title: "Learn | IntelliHorizon" }] }),
  component: Learn,
});

type Cat = Extract<Awaited<ReturnType<typeof getCatalog>>, { ok: true }>;

function Learn() {
  const { tx, t, account, prefs } = useLearner();
  const [medium, setMedium] = useState<"bangla" | "english">(account ? (account.curriculum === "nctb-english" ? "english" : "bangla") : prefs.medium ?? "bangla");
  const [data, setData] = useState<Cat | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    setData(null);
    setErr(false);
    void call(getCatalog({ data: { grade: null, medium } })).then((r) => (r.ok ? setData(r as Cat) : setErr(true)));
  }, [medium]);

  const ready = data?.books.filter((b) => b.status === "indexed").length ?? 0;
  return (
    <PaperPage>
      <main className="mx-auto w-full max-w-[1240px] space-y-7 px-4 pt-4 md:px-8 md:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageHeader title={tx("Your subjects", "তোমার বিষয়")} subtitle={data ? tx(`Class ${data.grade} · NCTB textbooks, 2026`, `${bnClass(data.grade)} শ্রেণি · এনসিটিবি পাঠ্যবই, ২০২৬`) : tx("NCTB textbooks, 2026", "এনসিটিবি পাঠ্যবই, ২০২৬")} />
          <div role="radiogroup" aria-label={tx("Which official books", "কোন সরকারি বই")} className="flex gap-1 rounded-full border border-line bg-sheet p-1">
            {(["bangla", "english"] as const).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={medium === x} onClick={() => setMedium(x)} className={`h-9 rounded-full px-4 text-[14px] font-semibold transition-colors ${medium === x ? "bg-[#f9a8d4] text-[#191d23]" : "text-ink-mid hover:text-ink"}`}>
                {x === "bangla" ? tx("Bangla Version", "বাংলা ভার্সন") : tx("English Version", "ইংলিশ ভার্সন")}
              </button>
            ))}
          </div>
        </div>
        {data && data.profileGrade !== null && data.profileGrade !== data.grade && (
          <p className="rounded-[14px] bg-sheet p-4 text-ink-mid">{tx(`Your profile says Class ${data.profileGrade}. IntelliHorizon is built for Classes 6–10, but so far only Classes ${data.supportedGrades.join(" and ")} have textbooks, so these are the Class ${data.grade} books.`, `তোমার প্রোফাইলে ${data.profileGrade} শ্রেণি দেওয়া আছে। ইন্টেলিহরাইজন ৬ষ্ঠ–১০ম শ্রেণির জন্য তৈরি, তবে এখন পর্যন্ত শুধু ${data.supportedGrades.map(bnClass).join(" ও ")} শ্রেণির পাঠ্যবই আছে, তাই এগুলো ${bnClass(data.grade)} শ্রেণির বই।`)}</p>
        )}
        {err && <EmptyState title={tx("Couldn't load the subjects", "বিষয়গুলো লোড হয়নি")} body={tx("Check your connection and try again.", "সংযোগ দেখে আবার চেষ্টা করো।")} />}
        {!err && data === null && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className={`${card} h-40 animate-pulse motion-reduce:animate-none`} />)}</div>}
        {data && (
          <>
            <p className="text-[14px] text-ink-low" aria-live="polite">
              {data.offering?.status === "books_not_supplied"
                ? t(data.offering.note)
                : tx(`${data.books.length} books · ${ready} ready for the tutor`, `${data.books.length}টি বই · ${ready}টি টিউটরের জন্য প্রস্তুত`)}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.subjects.map((s) => (
                <li key={s.id} className={`${card} flex flex-col p-5 transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-line-strong motion-reduce:hover:translate-y-0`}>
                  <Link to="/subjects/$subjectId" params={{ subjectId: s.id }} search={{ medium }} className="group">
                    <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-[12px]" style={{ background: `${s.hue}26`, color: s.hue }}>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2.5Z" /><path d="M8 7h7" /></svg>
                    </span>
                    <span className="font-display mt-4 block text-[18px] font-bold leading-snug text-ink group-hover:underline">{t(s.label)}</span>
                    <span className="block text-sm text-ink-low">{t({ en: s.label.bn, bn: s.label.en })}</span>
                  </Link>
                  <ul className="mt-3 space-y-2">
                    {s.books.length === 0 && <li className="text-sm text-ink-mid">{tx("English-version book not added yet.", "ইংলিশ ভার্সনের বই এখনো যোগ হয়নি।")}</li>}
                    {s.books.map((b) => (
                      <li key={b.id}>
                        <Link to="/books/$bookId" params={{ bookId: b.id }} className="flex flex-col gap-1 rounded-[10px] bg-lilac/60 p-2.5 transition-colors hover:bg-lilac">
                          <span className="font-semibold" lang={b.language}>{b.title}</span>
                          <span className="flex flex-wrap items-center gap-2 text-xs text-ink-mid"><BookStatus status={b.status} />{b.chapters > 0 && <span>{tx(`${b.chapters} chapters`, `${b.chapters}টি অধ্যায়`)}</span>}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {s.books.length === 0 && medium === "english" && (
                    <button type="button" onClick={() => setMedium("bangla")} className="mt-auto pt-3 text-left text-sm font-semibold underline decoration-dashed underline-offset-4">{tx("See the Bangla-medium book", "বাংলা মাধ্যমের বই দেখো")}</button>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-low">{tx("Books are the owner-supplied NCTB PDFs. A book becomes searchable by the tutor only after its text is imported and an admin approves it. Excerpts are short and cited; NCTB permission is pending.", "বইগুলো মালিকের দেওয়া এনসিটিবি পিডিএফ। লেখা আমদানি ও অ্যাডমিনের অনুমোদনের পরেই টিউটর বইয়ে খুঁজতে পারে। উদ্ধৃতি সংক্ষিপ্ত ও উৎসসহ; এনসিটিবির অনুমতি প্রক্রিয়াধীন।")}</p>
          </>
        )}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-line bg-sheet p-6">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{tx("Interactive lessons", "ইন্টারঅ্যাকটিভ পাঠ")}</h2>
            <p className="mt-1 max-w-[52ch] text-[15px] text-ink-low">{tx("Three hands-on lessons: falling objects, comparing fractions and where a tree's mass comes from.", "ইন্টেলিহরাইজনের লেখা তিনটি হাতে-কলমে পাঠ: পড়ন্ত বস্তু, ভগ্নাংশ তুলনা আর গাছের ভর কোথা থেকে আসে।")}</p>
          </div>
          <Link to="/sky" className={btnClass("secondary", "sm")}>{tx("Open the sky", "আকাশ খোলো")}</Link>
        </section>
      </main>
    </PaperPage>
  );
}
