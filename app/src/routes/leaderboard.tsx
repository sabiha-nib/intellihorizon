import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Button, Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { getLeaderboard, joinLeaderboard, leaveLeaderboard } from "../lib/api/study.functions";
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
  const [alias, setAlias] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () =>
    void call(getLeaderboard()).then((r) => (r.ok ? setD(r as Data) : setErr(r.code)));
  useEffect(load, []);
  const [xp, setXp] = useState<number | null>(null);
  useEffect(() => {
    void call(getProgression()).then((r) => r.ok && setXp(Number(r.level.xp)));
  }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await call(joinLeaderboard({ data: { alias } }));
    setBusy(false);
    if (r.ok) {
      setAlias("");
      load();
    } else setErr(r.code);
  };
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-8">
        <PageTitle
          title={tx("Weekly leaderboard", "সাপ্তাহিক লিডারবোর্ড")}
          sub={tx(
            "Optional. Students in your class who chose to join, ranked by this week's XP. XP comes only from learning (a first right answer, fixing a mistake, revision, finishing a session), each earned once, so tapping around earns nothing.",
            "ইচ্ছাধীন। তোমার শ্রেণির যারা যোগ দিয়েছে, এ সপ্তাহের XP অনুযায়ী। XP আসে শুধু শেখা থেকে (প্রথম সঠিক উত্তর, ভুল ঠিক করা, রিভিশন, সেশন শেষ), প্রতিটি একবারই, তাই এলোমেলো ট্যাপে কিছু মেলে না।",
          )}
        />
        {xp !== null && (
          <Panel className="p-6" aria-labelledby="league-h" data-testid="league-panel">
            <h2 id="league-h" className="sr-only">{tx("Your league", "তোমার লীগ")}</h2>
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
        ) : !d.member ? (
          <Panel className="space-y-4 p-6" aria-labelledby="join-h" data-testid="join">
            <SectionTitle
              id="join-h"
              title={tx("Join with a made-up name", "বানানো নামে যোগ দাও")}
              sub={tx(
                "Others see only this name and your XP for the week: never your real name, username, school, district or answers. You can leave at any time and your entry disappears at once.",
                "অন্যরা দেখবে শুধু এই নাম আর সপ্তাহের XP: কখনো তোমার আসল নাম, ইউজারনেম, স্কুল, জেলা বা উত্তর নয়। যেকোনো সময় বেরিয়ে যেতে পারো, সঙ্গে সঙ্গে তোমার নাম মুছে যাবে।",
              )}
            />
            <form onSubmit={join} className="flex flex-wrap items-end gap-2">
              <label className="text-[14px] font-semibold">
                {tx("Leaderboard name", "লিডারবোর্ডের নাম")}
                <input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  maxLength={16}
                  autoComplete="off"
                  placeholder="e.g. Comet_42"
                  className="mt-1 block h-11 w-56 rounded-[12px] border border-line bg-sheet px-3 text-[15px]"
                />
              </label>
              <Button type="submit" disabled={busy || alias.trim().length < 3}>
                {tx("Join", "যোগ দাও")}
              </Button>
            </form>
            <p className="text-[13px] text-ink-low">
              {tx(
                "3 to 16 English letters, digits or underscores; not your username or part of your name.",
                "৩ থেকে ১৬টি ইংরেজি অক্ষর, সংখ্যা বা আন্ডারস্কোর; তোমার ইউজারনেম বা নামের অংশ নয়।",
              )}
            </p>
          </Panel>
        ) : (
          <Panel className="space-y-4 p-6" aria-labelledby="board-h" data-testid="board">
            <SectionTitle
              id="board-h"
              title={tx(`Class ${d.grade}, this week`, `${N(d.grade ?? 0)}ম শ্রেণি, এ সপ্তাহ`)}
              sub={tx(
                `Week from ${d.week.start} (Saturday), Dhaka time · ${d.members} taking part · you are "${d.member.alias}"`,
                `সপ্তাহ শুরু ${d.week.start} (শনিবার), ঢাকার সময় · ${N(d.members)} জন অংশ নিচ্ছে · তুমি "${d.member.alias}"`,
              )}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const r = await call(leaveLeaderboard());
                    if (r.ok) load();
                    else setErr(r.code);
                  }}
                >
                  {tx("Leave the leaderboard", "লিডারবোর্ড ছাড়ো")}
                </Button>
              }
            />
            <ol className="space-y-1">
              {d.rows.map((r, i) => (
                <li
                  key={i}
                  className={`flex items-center gap-3 rounded-[14px] px-2 py-2.5 ${r.you ? "ih-t-mint font-semibold" : ""}`}
                  data-testid={r.you ? "my-row" : undefined}
                >
                  <span
                    className={`tnum flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold text-ink ${r.rank === 1 ? "ih-c-sun" : r.rank === 2 ? "ih-c-sky" : r.rank === 3 ? "ih-c-coral" : ""}`}
                  >
                    {N(r.rank)}
                  </span>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-[15px] font-bold text-ink ${["ih-t-violet", "ih-t-sky", "ih-t-sun", "ih-t-coral", "ih-t-mint", "ih-t-rose"][r.alias.length % 6]}`} aria-hidden="true">
                    {r.alias.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {r.alias}
                    {r.you ? tx(" (you)", " (তুমি)") : ""}
                  </span>
                  <span className="tnum font-bold">{tx(`${r.xp} XP`, `${N(r.xp)} XP`)}</span>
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
                "Equal XP shares a place. Only the top 20 are listed.",
                "সমান XP হলে একই স্থান। শুধু প্রথম ২০ জন দেখানো হয়।",
              )}
            </p>
          </Panel>
        )}
      </div>
    </Frame>
  );
}
