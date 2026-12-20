import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { getLeaderboard } from "../lib/api/study.functions";
import { AccountAvatar } from "../components/auth/Avatar";
import { getProgression } from "../lib/api/universe.functions";
import { LeagueCard } from "../components/universe/League";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/leaderboard")({
  beforeLoad: () => requireAccount("/leaderboard"),
  head: () => ({
    meta: [
      { title: "Weekly leaderboard | IntelliHorizon" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Leaderboard,
});

type Data = Extract<Awaited<ReturnType<typeof getLeaderboard>>, { ok: true }>;

function Leaderboard() {
  const { tx, t, lang } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () =>
    void call(getLeaderboard()).then((r) => (r.ok ? setD(r as Data) : setErr(r.code)));
  useEffect(load, []);
  const [xp, setXp] = useState<number | null>(null);
  useEffect(() => {
    void call(getProgression()).then((r) => r.ok && setXp(Number(r.level.xp)));
  }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-8">
        <PageTitle
          title={tx("Weekly leaderboard", "সাপ্তাহিক লিডারবোর্ড")}
          sub={tx(
            "Everyone in your class, ranked by this week's XP. XP comes only from learning (a first right answer, fixing a mistake, revision, finishing a session), each earned once, so tapping around earns nothing.",
            "তোমার শ্রেণির সবাই, এ সপ্তাহের XP অনুযায়ী। XP আসে শুধু শেখা থেকে (প্রথম সঠিক উত্তর, ভুল ঠিক করা, রিভিশন, সেশন শেষ), প্রতিটি একবারই, তাই এলোমেলো ট্যাপে কিছু মেলে না।",
          )}
        />
        {xp !== null && (
          <Panel className="p-6" aria-labelledby="league-h" data-testid="league-panel">
            <h2 id="league-h" className="sr-only">
              {tx("Your league", "তোমার লীগ")}
            </h2>
            <LeagueCard xp={xp} />
            <p className="mt-3 text-[13px] text-ink-mid">
              {tx(
                "Your league comes from all the XP you have ever earned, and it never goes down. The weekly board below starts fresh every Saturday.",
                "তোমার লীগ ঠিক হয় এ পর্যন্ত পাওয়া সব XP থেকে, আর এটা কখনো নামে না। নিচের সাপ্তাহিক বোর্ড প্রতি শনিবার নতুন করে শুরু হয়।",
              )}
            </p>
          </Panel>
        )}
        {err && (
          <p role="alert" className="text-again">
            {t(msg(err)!)}
          </p>
        )}
        {!d ? (
          <Loading label={tx("Loading", "লোড হচ্ছে")} />
        ) : (
          <Panel className="space-y-5 p-6" aria-labelledby="board-h" data-testid="board">
            <SectionTitle
              id="board-h"
              title={
                d.grade
                  ? tx(`Class ${d.grade}, this week`, `${N(d.grade)}ম শ্রেণি, এ সপ্তাহ`)
                  : tx("This week", "এ সপ্তাহ")
              }
              sub={tx(
                `Week from ${d.week.start} (Saturday), Dhaka time · ${d.members} students`,
                `সপ্তাহ শুরু ${d.week.start} (শনিবার), ঢাকার সময় · ${N(d.members)} জন শিক্ষার্থী`,
              )}
            />
            {d.rows.length >= 3 && (
              <ol
                className="ih-podium"
                data-testid="podium"
                aria-label={tx("Top three", "সেরা তিন")}
              >
                {[d.rows[1], d.rows[0], d.rows[2]].map((r) => (
                  <li
                    key={r.username}
                    className={`ih-podium-step ih-podium-step--${r.rank === 1 ? "1" : r.rank === 2 ? "2" : "3"}`}
                  >
                    <span className="relative">
                      <AccountAvatar
                        avatar={r.avatar}
                        name={r.name}
                        size={r.rank === 1 ? 72 : 56}
                      />
                      <span className="ih-podium-medal tnum" aria-hidden="true">
                        {N(r.rank)}
                      </span>
                    </span>
                    <span className="mt-2 max-w-full truncate text-[14px] font-semibold text-ink">
                      {r.name}
                    </span>
                    <span className="max-w-full truncate text-[12px] text-ink-low">
                      @{r.username}
                    </span>
                    <span className="mt-1 tnum text-[13px] font-bold text-ink">
                      {tx(`${r.xp} XP`, `${N(r.xp)} XP`)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <ol className="divide-y divide-line">
              {d.rows.map((r) => (
                <li
                  key={r.username}
                  className={`ih-lb-row flex items-center gap-3 px-2 py-3 ${r.you ? "ih-lb-row--you" : ""}`}
                  data-testid={r.you ? "my-row" : "lb-row"}
                >
                  <span
                    className={`tnum flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${r.rank === 1 ? "ih-c-sun" : r.rank === 2 ? "ih-c-sky" : r.rank === 3 ? "ih-c-coral" : "text-ink-low"}`}
                  >
                    {N(r.rank)}
                  </span>
                  <AccountAvatar avatar={r.avatar} name={r.name} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">
                      {r.name}
                      {r.you ? tx(" (you)", " (তুমি)") : ""}
                    </span>
                    <span className="block truncate text-[13px] text-ink-low">
                      @{r.username}
                      {r.school ? ` · ${r.school}` : ""}
                    </span>
                  </span>
                  <span className="tnum shrink-0 text-[15px] font-bold text-ink">
                    {tx(`${r.xp} XP`, `${N(r.xp)} XP`)}
                  </span>
                </li>
              ))}
            </ol>
            {d.you && !d.rows.some((r) => r.you) && (
              <p className="text-[15px]" data-testid="my-rank">
                {tx(
                  `Your place: ${d.you.rank} with ${d.you.xp} XP.`,
                  `তোমার স্থান: ${N(d.you.rank)}, ${N(d.you.xp)} XP।`,
                )}
              </p>
            )}
            <p className="text-[13px] text-ink-low">
              {tx(
                "Equal XP shares a place. The top 50 are listed.",
                "সমান XP হলে একই স্থান। প্রথম ৫০ জন দেখানো হয়।",
              )}
            </p>
          </Panel>
        )}
      </div>
    </Frame>
  );
}
