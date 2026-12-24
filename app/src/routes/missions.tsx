import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { Link } from "@tanstack/react-router";
import { MissionList } from "../components/universe/dash";
import { MascotSays } from "../components/universe/Mascot";
import { Sticker } from "../components/universe/Sticker";
import { Confetti } from "../components/universe/Confetti";
import { stickerFor } from "../lib/learning/stickers";
import { Frame } from "../components/universe/Shell";
import { bnDigits } from "../components/universe/learning";
import { Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { getProgression } from "../lib/api/universe.functions";
import { getQuests } from "../lib/api/quiz.functions";
import { WeeklyQuests } from "../components/universe/WeeklyQuests";
import { requireAccount } from "../lib/guard";
import { XP_RULES } from "../lib/learning/rules";
import { XP } from "../lib/learning/rules";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/missions")({
  beforeLoad: () => requireAccount("/missions"),
  head: () => ({
    meta: [{ title: "Missions | IntelliHorizon" }, { name: "robots", content: "noindex" }],
  }),
  component: Missions,
});

const FIRST = [["Four missions, zero done, infinite potential. Let's go!", "চারটা মিশন, একটাও হয়নি, অসীম সম্ভাবনা। চলো!"], ["Start with the easiest one. I won't tell anyone.", "সবচেয়ে সহজটা দিয়ে শুরু করো। আমি কাউকে বলব না।"]] as const;
const SOME = [["Nice! You're on a roll. A candy-coated roll.", "দারুণ! তুমি ছুটছ। চিনি মাখানো ছুট।"], ["Halfway feelings. Keep going, I'm cheering with both tiny arms.", "অর্ধেক পথ। চালিয়ে যাও, আমি দুই ছোট্ট হাতে উৎসাহ দিচ্ছি।"]] as const;
const ALL_DONE = [["ALL missions done! I'm doing a happy jelly wobble.", "সব মিশন শেষ! আমি খুশিতে জেলির মতো দুলছি।"], ["Every mission complete. Take a bow. Then maybe a snack.", "সব মিশন শেষ। একটু মাথা নোয়াও। তারপর হয়তো একটু নাস্তা।"]] as const;

type Data = Extract<Awaited<ReturnType<typeof getProgression>>, { ok: true }>;
function Missions() {
  const { tx, t, lang } = useLearner();
  const [d, setD] = useState<Data | null>(null);
  const [wq, setWq] = useState<Extract<Awaited<ReturnType<typeof getQuests>>, { ok: true }> | null>(null);
  useEffect(() => {
    void call(getProgression()).then((r) => r.ok && setD(r as Data));
    void call(getQuests()).then((r) => r.ok && setWq(r as NonNullable<typeof wq>));
  }, []);
  const N = (n: number) => (lang === "bn" ? bnDigits(n) : String(n));
  return (
    <Frame>
      <div className="mx-auto max-w-3xl space-y-8">
        <PageTitle
          icon="missions"
          title={tx("Missions", "মিশন")}
          sub={tx(
            "Four small goals for today, and four bigger quests for the week. Each one fills from what you actually do.",
            "আজকের জন্য চারটি ছোট লক্ষ্য, আর সপ্তাহের জন্য চারটি বড় কোয়েস্ট। যা সত্যি করো তা দিয়েই ভরে।",
          )}
        />
        {!d ? (
          <Loading label={tx("Loading", "লোড হচ্ছে")} />
        ) : (
          <>
            {(() => {
              const done = d.missions.filter((m) => m.done).length;
              const all = done === d.missions.length && d.missions.length > 0;
              const st = stickerFor(new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10)); // the app's learning day (Dhaka)
              return (
                <section className={`ih-pcard ih-quest-hero flex flex-wrap items-center gap-5 p-5 ${all ? "is-all" : ""}`} data-testid="quest-hero" data-all={all ? "1" : "0"}>
                  {all && <Confetti />}
                  <MascotSays
                    lines={all ? ALL_DONE : done === 0 ? FIRST : SOME}
                    seed={done + d.today.answered}
                    mood={all ? "cheer" : done === 0 ? "happy" : "thinking"}
                    size={76}
                    className="min-w-0 flex-1"
                  />
                  <Link to="/stickers" className="ih-quest-sticker" aria-label={tx("Today's sticker in your Sticker Book", "স্টিকার বইয়ে আজকের স্টিকার")}>
                    <span className={`ih-sticker-slot ${d.streak.activeToday ? "is-earned" : "is-waiting"}`}><Sticker shape={st.shape} flavour={st.flavour} size={72} /></span>
                    <span className="text-[12px] font-semibold text-ink-mid">{tx("Today's sticker", "আজকের স্টিকার")}</span>
                  </Link>
                  <div className="ih-quest-meter w-full" aria-label={tx(`${done} of ${d.missions.length} missions done`, `${N(d.missions.length)}টির ${N(done)}টি মিশন হয়েছে`)}>
                    {d.missions.map((m) => <i key={m.id} className={m.done ? "is-on" : ""} />)}
                  </div>
                </section>
              );
            })()}
            <Panel className="p-6">
              <MissionList missions={d.missions} />
              <p className="mt-4 text-[14px] text-ink-mid">
                {tx(
                  `${d.missions.filter((m) => m.done).length} of ${d.missions.length} done today. Daily goal: ${d.goal} questions.`,
                  `আজ ${N(d.missions.length)}টির ${N(d.missions.filter((m) => m.done).length)}টি হয়েছে। দৈনিক লক্ষ্য: ${N(d.goal)}টি প্রশ্ন।`,
                )}
              </p>
            </Panel>
            {wq && <WeeklyQuests d={wq} />}
            <Panel tone="lilac" className="p-6">
              <SectionTitle
                title={tx("How XP is earned", "এক্সপি কীভাবে আসে")}
                sub={tx(
                  "Every reward is tied to one recorded event and can be earned once, so repeating or re-sending an answer adds nothing.",
                  "প্রতিটি পুরস্কার একটি জমা হওয়া ঘটনার সঙ্গে বাঁধা এবং একবারই পাওয়া যায়, তাই একই উত্তর বারবার দিলে কিছু যোগ হয় না।",
                )}
              />
              <ul className="space-y-2">
                {XP_RULES.map((r) => (
                  <li key={r.kind} className="flex items-center justify-between gap-4 text-[15px]">
                    <span>{t(r.label)}</span>
                    <span className="tnum shrink-0 font-semibold text-brand-deep">
                      +{N(XP[r.kind])} XP
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </Frame>
  );
}
