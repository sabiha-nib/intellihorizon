import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { MascotSays } from "../components/universe/Mascot";
import { MilestoneSticker, Sticker } from "../components/universe/Sticker";
import { Loading, PageTitle } from "../components/universe/ui";
import { getStickerBook } from "../lib/api/universe.functions";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/stickers")({
  beforeLoad: () => requireAccount("/stickers"),
  head: () => ({ meta: [{ title: "Sticker Book | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: StickerBook,
});

type Data = Extract<Awaited<ReturnType<typeof getStickerBook>>, { ok: true }>;

const SAYS = {
  none: [["My sticker book is so empty it echoes. Learn one thing today and it gets its first sticker!", "আমার স্টিকার বই এত ফাঁকা যে প্রতিধ্বনি হয়। আজ একটা জিনিস শেখো, প্রথম স্টিকার পেয়ে যাবে!"]],
  waiting: [["Today's sticker is waiting. Answer one question and it's yours.", "আজকের স্টিকার অপেক্ষা করছে। একটা প্রশ্নের উত্তর দাও, ওটা তোমার।"], ["Psst. There's a sticker with your name on it. It just needs one question.", "শোনো। তোমার নামে একটা স্টিকার আছে। শুধু একটা প্রশ্ন লাগবে।"]],
  got: [["Sticker collected! I'd stick it on my forehead, but I'm already sticky.", "স্টিকার পেয়ে গেছ! আমি কপালে লাগাতাম, কিন্তু আমি এমনিতেই চটচটে।"], ["Another one for the book. Your collection is looking delicious.", "বইয়ে আরেকটা। তোমার সংগ্রহ দেখতে সুস্বাদু লাগছে।"]],
} as const;

/** One sticker for every day you learn, golden stickers for streak milestones. Built from real learning days only. */
function StickerBook() {
  const { tx, lang } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => { void call(getStickerBook()).then((r) => r.ok && setD(r as Data)); }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const month = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const byMonth = d ? [...d.stickers].reverse().reduce<[string, typeof d.stickers][]>((acc, s) => {
    const m = month(s.day);
    const last = acc[acc.length - 1];
    if (last && last[0] === m) last[1].push(s); else acc.push([m, [s]]);
    return acc;
  }, []) : [];
  return (
    <Frame>
      <div className="mx-auto max-w-4xl space-y-8">
        <PageTitle icon="missions" title={tx("Sticker Book", "স্টিকার বই")} sub={tx("A candy sticker for every day you learn, and golden ones for streak milestones. Nothing here can be bought or skipped: every sticker is a day you really studied.", "যেদিন শেখো সেদিন একটা ক্যান্ডি স্টিকার, আর ধারার মাইলফলকে সোনালি স্টিকার। কেনা বা এড়ানো যায় না: প্রতিটি স্টিকার একটি সত্যিকারের পড়ার দিন।")} />
        {!d ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : (
          <>
            <section className="ih-pcard ih-today-sticker flex flex-wrap items-center gap-6 p-6" data-testid="today-sticker" data-earned={d.learnedToday ? "1" : "0"}>
              <span className={`ih-sticker-slot ${d.learnedToday ? "is-earned" : "is-waiting"}`}>
                <Sticker shape={d.todaySticker.shape} flavour={d.todaySticker.flavour} size={110} label={tx("Today's sticker", "আজকের স্টিকার")} />
                {!d.learnedToday && <span className="ih-sticker-lock" aria-hidden="true">?</span>}
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="text-[13px] font-semibold text-pink-text">{tx("Today's sticker", "আজকের স্টিকার")}</p>
                <h2 className="font-display text-[22px] font-bold">{d.learnedToday ? tx("Collected!", "সংগ্রহ হয়েছে!") : tx("Learn today to collect it", "সংগ্রহ করতে আজ কিছু শেখো")}</h2>
                <MascotSays lines={d.stickers.length === 0 && !d.learnedToday ? SAYS.none : d.learnedToday ? SAYS.got : SAYS.waiting} seed={d.stickers.length} size={64} mood={d.learnedToday ? "cheer" : "happy"} />
                {!d.learnedToday && <Link to="/practice" className="ih-cta inline-flex h-11 items-center px-5">{tx("Answer a question", "একটি প্রশ্নের উত্তর দাও")}</Link>}
              </div>
            </section>

            <dl className="grid grid-cols-3 gap-3" data-testid="sticker-stats">
              {[[tx("Stickers", "স্টিকার"), N(d.collected)], [tx("Current streak", "বর্তমান ধারা"), tx(d.current === 1 ? "1 day" : `${d.current} days`, `${N(d.current)} দিন`)], [tx("Best streak", "সেরা ধারা"), tx(d.best === 1 ? "1 day" : `${d.best} days`, `${N(d.best)} দিন`)]].map(([k, v]) => (
                <div key={k} className="ih-pcard p-4 text-center"><dt className="text-[13px] text-ink-mid">{k}</dt><dd className="mt-1 font-display text-[24px] font-bold tabular-nums">{v}</dd></div>
              ))}
            </dl>

            <section aria-labelledby="ms-h" className="space-y-3">
              <h2 id="ms-h" className="font-display text-[20px] font-bold">{tx("Golden streak stickers", "সোনালি ধারার স্টিকার")}</h2>
              <ul className="ih-pcard flex flex-wrap justify-around gap-4 p-5" data-testid="milestones">
                {d.milestones.map((m) => (
                  <li key={m.n} className="flex flex-col items-center gap-1 text-center" data-reached={m.day ? "1" : "0"}>
                    <MilestoneSticker n={m.n} locked={!m.day} label={tx(`${m.n}-day streak${m.day ? "" : " (locked)"}`, `${N(m.n)} দিনের ধারা${m.day ? "" : " (লক)"}`)} />
                    <span className="text-[12px] text-ink-mid">{m.day ? dayLabel(m.day) : tx(`${m.n} days in a row`, `টানা ${N(m.n)} দিন`)}</span>
                  </li>
                ))}
              </ul>
              {d.next && <p className="text-[14px] text-ink-mid">{tx(`Next golden sticker: learn ${d.next} days in a row (you're on ${d.current}).`, `পরের সোনালি স্টিকার: টানা ${N(d.next)} দিন শেখো (এখন ${N(d.current)} দিন)।`)}</p>}
            </section>

            <section aria-labelledby="col-h" className="space-y-4">
              <h2 id="col-h" className="font-display text-[20px] font-bold">{tx("Your collection", "তোমার সংগ্রহ")}</h2>
              {byMonth.length === 0 ? (
                <p className="text-ink-mid">{tx("No stickers yet. Your first one arrives the day you answer a question.", "এখনো কোনো স্টিকার নেই। যেদিন প্রথম প্রশ্নের উত্তর দেবে, প্রথমটা আসবে।")}</p>
              ) : byMonth.map(([m, list]) => (
                <div key={m} className="space-y-2">
                  <h3 className="text-[14px] font-semibold text-ink-mid">{m} · {tx(`${list.length} stickers`, `${N(list.length)}টি স্টিকার`)}</h3>
                  <ul className="ih-pcard ih-sticker-grid p-4" data-testid="sticker-grid">
                    {list.map((s) => (
                      <li key={s.day} className="flex flex-col items-center gap-1">
                        <Sticker shape={s.shape} flavour={s.flavour} size={64} label={tx(`Sticker for ${dayLabel(s.day)}`, `${dayLabel(s.day)}-এর স্টিকার`)} />
                        <span className="text-[11px] tabular-nums text-ink-low">{dayLabel(s.day)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </Frame>
  );
}
