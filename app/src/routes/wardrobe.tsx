import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Mascot, useOutfit } from "../components/universe/Mascot";
import { Loading, PageTitle } from "../components/universe/ui";
import { getTopStats } from "../lib/api/universe.functions";
import { requireAccount } from "../lib/guard";
import { LEVELS } from "../lib/learning/rules";
import { OUTFITS, saveOutfit, type OutfitId } from "../lib/learning/outfits";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/wardrobe")({
  beforeLoad: () => requireAccount("/wardrobe"),
  head: () => ({ meta: [{ title: "Mishti's Wardrobe | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Wardrobe,
});

const SAYS: Record<OutfitId, [string, string]> = {
  none: ["Au naturel. Just jelly and confidence.", "একদম স্বাভাবিক। শুধু জেলি আর আত্মবিশ্বাস।"],
  bow: ["A bow! I feel like a present. I AM a present.", "ফিতা! নিজেকে উপহার মনে হচ্ছে। আমি তো উপহারই।"],
  flower: ["Smell me. Actually, don't. I smell like sugar.", "আমার গন্ধ নাও। আসলে থাক। আমার গন্ধ চিনির মতো।"],
  glasses: ["I can see the answers now. Kidding. You still have to work them out.", "এখন উত্তর দেখতে পাচ্ছি। মজা করলাম। তোমাকেই বের করতে হবে।"],
  scarf: ["Cosy mode on. Perfect for a long revision session.", "আরাম মোড চালু। লম্বা পুনরালোচনার জন্য দারুণ।"],
  cap: ["Future graduate, reporting for duty!", "ভবিষ্যতের স্নাতক, হাজির!"],
  crown: ["Bow before the Queen of Sweets. Or just answer a question.", "মিষ্টির রানির সামনে মাথা নোয়াও। অথবা একটা প্রশ্নের উত্তর দাও।"],
  wizard: ["Abracadabra! ...No, studying is still the only real magic.", "আবরা কা ডাবরা! ...না, পড়াশোনাই একমাত্র আসল জাদু।"],
};

/** Outfits for Mishti that unlock with the student's level. Cosmetic, device-only, earned by learning. */
function Wardrobe() {
  const { tx, t, lang, account } = useLearner();
  const wearing = useOutfit();
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => { void call(getTopStats()).then((r) => r.ok && setLevel(r.level)); }, []);
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const say = SAYS[wearing];
  return (
    <Frame>
      <div className="mx-auto max-w-4xl space-y-8">
        <PageTitle icon="profile" title={tx("Mishti's Wardrobe", "মিষ্টির আলমারি")} sub={tx("New outfits unlock as you level up. Pick one and Mishti wears it everywhere in the app, on this device.", "লেভেল বাড়লে নতুন পোশাক খোলে। একটা বেছে নাও, এই ডিভাইসে অ্যাপের সব জায়গায় মিষ্টি সেটাই পরবে।")} />
        {level === null || !account ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : (
          <>
            <section className="ih-pcard ih-wardrobe-stage flex flex-wrap items-center justify-center gap-6 p-6" data-testid="wardrobe-stage" data-wearing={wearing}>
              <Mascot size={150} mood="cheer" />
              <div className="max-w-sm space-y-2">
                <p className="text-[13px] font-semibold text-pink-text">{tx(`Level ${level}: ${t(LEVELS[level - 1].name)}`, `লেভেল ${N(level)}: ${t(LEVELS[level - 1].name)}`)}</p>
                <p className="ih-says-bubble !ml-0">{tx(say[0], say[1])}</p>
              </div>
            </section>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4" data-testid="outfits">
              {OUTFITS.map((o) => {
                const open = o.level <= level;
                const on = wearing === o.id;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      disabled={!open}
                      aria-pressed={on}
                      onClick={() => saveOutfit(account.username, o.id)}
                      className={`ih-outfit ${on ? "is-on" : ""} ${open ? "" : "is-locked"}`}
                      data-outfit={o.id}
                      data-open={open ? "1" : "0"}
                    >
                      <Mascot size={76} outfit={o.id} mood={open ? "happy" : "sleepy"} />
                      <span className="text-[14px] font-bold">{t(o.name)}</span>
                      <span className="text-[12px] text-ink-mid">{on ? tx("Wearing", "পরা আছে") : open ? tx("Tap to wear", "পরতে ট্যাপ করো") : tx(`Unlocks at level ${o.level}`, `লেভেল ${N(o.level)}-এ খুলবে`)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {OUTFITS.some((o) => o.level > level) && (
              <p className="text-[14px] text-ink-mid">
                {tx("Earn XP to level up: every first right answer, finished session and chapter explained counts.", "লেভেল বাড়াতে XP পাও: প্রতিটি প্রথম সঠিক উত্তর, শেষ করা সেশন আর ব্যাখ্যা করা অধ্যায় গণ্য হয়।")}{" "}
                <Link to="/achievements" className="font-semibold text-pink-text underline-offset-4 hover:underline">{tx("See how XP works", "XP কীভাবে আসে দেখো")}</Link>
              </p>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
