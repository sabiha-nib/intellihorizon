import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Button, Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { getLeaderboard, joinLeaderboard, leaveLeaderboard } from "../lib/api/study.functions";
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
            <ol className="divide-y divide-line">
              {d.rows.map((r, i) => (
                <li
                  key={i}
                  className={`flex items-center gap-3 py-2.5 ${r.you ? "font-semibold" : ""}`}
                  data-testid={r.you ? "my-row" : undefined}
                >
                  <span className="tnum w-8 text-right text-ink-mid">{N(r.rank)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {r.alias}
                    {r.you ? tx(" (you)", " (তুমি)") : ""}
                  </span>
                  <span className="tnum">{tx(`${r.xp} XP`, `${N(r.xp)} XP`)}</span>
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
