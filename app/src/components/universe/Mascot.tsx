import { useEffect, useState, useId } from "react";

import { useLearner } from "../../lib/store";
import { isHat, onOutfitChange, readOutfit, type OutfitId } from "../../lib/learning/outfits";

/**
 * Mishti (মিষ্টি, "sweet"), IntelliHorizon's mascot: a glossy jelly-candy buddy with a lollipop antenna, rosy
 * cheeks, little arms and feet. Full body, candy-shine, pastel only. Decorative on its own (aria-hidden); what it
 * says is real text in a speech bubble (MascotSays), so screen readers get the words, not the drawing.
 */
export const MASCOT_NAME = { en: "Mishti", bn: "মিষ্টি" } as const;

export type MascotMood = "happy" | "thinking" | "cheer" | "oops" | "sleepy";

/** The outfit this account picked in Mishti's Wardrobe (device only); "none" until the page has loaded it. */
export function useOutfit(): OutfitId {
  const { account } = useLearner();
  const uid = account?.username;
  const [o, setO] = useState<OutfitId>("none");
  useEffect(() => {
    setO(readOutfit(uid));
    return onOutfitChange(() => setO(readOutfit(uid)));
  }, [uid]);
  return o;
}

export function Mascot({ size = 120, mood = "happy", className = "", outfit }: { size?: number; mood?: MascotMood; className?: string; outfit?: OutfitId }) {
  const picked = useOutfit();
  const wear = outfit ?? picked;
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `${n}${uid}`;
  const INK = "#4a3550";
  const armsUp = mood === "cheer";
  return (
    <svg width={size} height={size * (140 / 120)} viewBox="0 0 120 140" aria-hidden="true" className={`ih-mascot ih-mishti ih-mishti--${mood} ${className}`}>
      <defs>
        <linearGradient id={g("body")} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ffd1e6" />
          <stop offset="0.55" stopColor="#ff9ccb" />
          <stop offset="1" stopColor="#c2b0ff" />
        </linearGradient>
        <linearGradient id={g("belly")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffe1ef" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={g("pop")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4c2" />
          <stop offset="1" stopColor="#ffb48f" />
        </linearGradient>
        <radialGradient id={g("shade")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#c2b0ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#c2b0ff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* soft shadow on the ground */}
      <ellipse cx="60" cy="131" rx="34" ry="6" fill={`url(#${g("shade")})`} />

      <g className="ih-m-bob">
        {/* lollipop antenna */}
        {!isHat(wear) && <g className="ih-m-antenna">
          <path d="M60 34V16" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M60 34V16" stroke="#c2b0ff" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="12" r="9" fill={`url(#${g("pop")})`} stroke="#ffffff" strokeWidth="2.5" />
          <path d="M60 12m-5 0a5 5 0 1 1 5 5a3 3 0 1 1 3-3" fill="none" stroke="#ff9ccb" strokeWidth="2" strokeLinecap="round" />
          <circle cx="56.5" cy="8.5" r="2" fill="#ffffff" opacity="0.9" />
        </g>}

        {/* feet */}
        <ellipse cx="44" cy="124" rx="11" ry="6.5" fill="#ff9ccb" stroke="#ffffff" strokeWidth="2.5" />
        <ellipse cx="76" cy="124" rx="11" ry="6.5" fill="#ff9ccb" stroke="#ffffff" strokeWidth="2.5" />

        {/* arms */}
        {armsUp ? (
          <>
            <path d="M24 74c-8-6-12-14-12-24" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M24 74c-8-6-12-14-12-24" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M96 74c8-6 12-14 12-24" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M96 74c8-6 12-14 12-24" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
          </>
        ) : mood === "thinking" ? (
          <>
            <path d="M24 88c-7 3-10 8-10 13" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M24 88c-7 3-10 8-10 13" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M96 86c6 0 4-12-6-14" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M96 86c6 0 4-12-6-14" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <path d="M24 86c-7 3-10 9-10 14" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M24 86c-7 3-10 9-10 14" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path className="ih-m-wave" d="M96 84c7-2 11-9 12-16" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path className="ih-m-wave" d="M96 84c7-2 11-9 12-16" stroke="#ffb8da" strokeWidth="7" strokeLinecap="round" fill="none" />
          </>
        )}

        {/* jelly body */}
        <path d="M60 30c22 0 38 18 38 46 0 26-15 44-38 44S22 102 22 76c0-28 16-46 38-46z" fill={`url(#${g("body")})`} stroke="#ffffff" strokeWidth="3.5" />
        {/* belly */}
        <ellipse cx="60" cy="96" rx="20" ry="15" fill={`url(#${g("belly")})`} />
        {/* candy shine: a big gloss and a little sparkle */}
        <path d="M36 52c4-10 12-15 20-16" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.85" />
        <circle cx="34" cy="62" r="3" fill="#ffffff" opacity="0.85" />
        <path className="ih-m-spark" d="M90 44l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#ffffff" />

        {/* face */}
        <g className="ih-m-blink">
          {mood === "sleepy" ? (
            <>
              <path d="M44 70q5 4 10 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M66 70q5 4 10 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
            </>
          ) : mood === "cheer" ? (
            <>
              <path d="M44 72q5-7 10 0" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
              <path d="M66 72q5-7 10 0" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
            </>
          ) : mood === "oops" ? (
            <>
              <circle cx="49" cy="70" r="5.5" fill={INK} /><circle cx="71" cy="70" r="5.5" fill={INK} />
              <circle cx="51" cy="68" r="2" fill="#ffffff" /><circle cx="73" cy="68" r="2" fill="#ffffff" />
              <path d="M40 60l8 3M80 60l-8 3" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="49" cy="70" rx="5" ry="6" fill={INK} /><ellipse cx="71" cy="70" rx="5" ry="6" fill={INK} />
              <circle cx="51" cy="67.5" r="2.1" fill="#ffffff" /><circle cx="73" cy="67.5" r="2.1" fill="#ffffff" />
              <circle cx="47.5" cy="72.5" r="1" fill="#ffffff" /><circle cx="69.5" cy="72.5" r="1" fill="#ffffff" />
            </>
          )}
        </g>
        {/* cheeks */}
        <ellipse cx="40" cy="80" rx="5.5" ry="3.5" fill="#ff7aa8" opacity="0.45" />
        <ellipse cx="80" cy="80" rx="5.5" ry="3.5" fill="#ff7aa8" opacity="0.45" />
        {/* mouth */}
        {mood === "cheer" ? (
          <path d="M51 80q9 11 18 0z" fill={INK} />
        ) : mood === "oops" ? (
          <ellipse cx="60" cy="83" rx="4" ry="4.5" fill={INK} />
        ) : mood === "thinking" ? (
          <path d="M54 83q4-2.5 9 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        ) : mood === "sleepy" ? (
          <ellipse cx="60" cy="83" rx="3" ry="2" fill={INK} />
        ) : (
          <path d="M53 80q7 7 14 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        )}
        {mood === "cheer" && <path d="M56 85q4 3 8 0" fill="#ff9ccb" />}
        <Outfit id={wear} />
      </g>

      {mood === "thinking" && <><circle cx="100" cy="36" r="3" fill="#c2b0ff" /><circle cx="108" cy="26" r="4.5" fill="#c2b0ff" /></>}
      {mood === "sleepy" && <text x="94" y="34" fontSize="14" fontWeight="800" fill="#c2b0ff">z</text>}
      {mood === "cheer" && <><path d="M14 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe07a" /><path d="M104 18l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#8fdcb5" /></>}
    </svg>
  );
}

/** Mishti's outfits, drawn on the 120 x 140 body (head top at y 30, eyes at y 70). */
function Outfit({ id }: { id: OutfitId }) {
  const W = "#ffffff";
  switch (id) {
    case "bow":
      return (
        <g data-outfit="bow">
          <path d="M40 34l-12-8c-3 6-2 13 2 17zM44 36l12-9c2 7 0 13-5 16z" fill="#ff7aa8" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="42" cy="36" r="4.5" fill="#ffd1e6" stroke={W} strokeWidth="2" />
        </g>
      );
    case "flower":
      return (
        <g data-outfit="flower" transform="translate(84 40)">
          {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-7" rx="4.5" ry="7" fill={W} stroke="#ffd1e6" strokeWidth="1.5" transform={`rotate(${r})`} />)}
          <circle r="4.5" fill="#ffe07a" stroke={W} strokeWidth="1.5" />
        </g>
      );
    case "glasses":
      return (
        <g data-outfit="glasses" fill="none" stroke="#8c74e0" strokeWidth="3">
          <circle cx="49" cy="70" r="10" fill="#ffffff" fillOpacity="0.25" />
          <circle cx="71" cy="70" r="10" fill="#ffffff" fillOpacity="0.25" />
          <path d="M59 69q1-2 2 0M39 68l-14-3M81 68l14-3" strokeLinecap="round" />
          <path d="M43 65q3-3 6-3" stroke={W} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "scarf":
      return (
        <g data-outfit="scarf">
          <path d="M26 86q34 14 68 0l2 9q-36 15-72 0z" fill="#8fdcb5" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M74 94l4 22 9-3-4-20z" fill="#8fdcb5" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M36 92l4-1M50 95l4-1M64 95l4-1M78 113l6-2" stroke={W} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "cap":
      return (
        <g data-outfit="cap">
          <path d="M42 30q18-8 36 0v8q-18 6-36 0z" fill="#4a3550" stroke={W} strokeWidth="2" />
          <path d="M60 12l34 12-34 12-34-12z" fill="#5b4466" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M60 24l24 4v14" stroke="#ffe07a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="84" cy="44" r="3.5" fill="#ffe07a" />
        </g>
      );
    case "crown":
      return (
        <g data-outfit="crown">
          <path d="M36 38l-2-22 13 10 13-16 13 16 13-10-2 22q-24 6-48 0z" fill="#ffe07a" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="60" cy="30" r="4" fill="#ff9ccb" stroke={W} strokeWidth="1.5" />
          <circle cx="45" cy="32" r="3" fill="#9ccfff" stroke={W} strokeWidth="1.5" />
          <circle cx="75" cy="32" r="3" fill="#8fdcb5" stroke={W} strokeWidth="1.5" />
          <path d="M40 22l2 4" stroke={W} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "wizard":
      return (
        <g data-outfit="wizard">
          <path d="M34 38L62 2l26 36q-27 8-54 0z" fill="#c2b0ff" stroke={W} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M28 38q32 10 64 0" stroke="#8c74e0" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M58 16l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#ffe07a" />
          <circle cx="70" cy="28" r="2" fill="#ffe07a" /><circle cx="50" cy="30" r="1.6" fill={W} />
        </g>
      );
    default:
      return null;
  }
}

/** Mishti with a speech bubble. `lines` are picked by `seed` so the same screen says the same thing on re-render. */
export function MascotSays({ lines, seed = 0, mood = "happy", size = 96, className = "" }: { lines: readonly (readonly [string, string])[]; seed?: number; mood?: MascotMood; size?: number; className?: string }) {
  const { tx } = useLearner();
  const line = lines[Math.abs(seed) % lines.length];
  return (
    <div className={`ih-says ${className}`} data-testid="mascot-says">
      <Mascot size={size} mood={mood} />
      <p className="ih-says-bubble"><b className="ih-says-name">{tx(MASCOT_NAME.en, MASCOT_NAME.bn)}</b>{tx(line[0], line[1])}</p>
    </div>
  );
}

/** Friendly, slightly silly lines, by moment. Kind and specific; never sarcastic about a student's effort. */
export const REMARKS = {
  empty: [
    ["Nothing here yet. I checked twice. Then once more, for luck.", "এখানে এখনো কিছু নেই। আমি দুবার দেখেছি। ভাগ্যের জন্য আরেকবার।"],
    ["So empty I can hear an echo… echo… echo.", "এত ফাঁকা যে প্রতিধ্বনি শোনা যায়… যায়… যায়।"],
    ["This space is waiting for your first win.", "এই জায়গাটা তোমার প্রথম জয়ের অপেক্ষায়।"],
    ["Empty for now. Like my lunchbox at 11am.", "আপাতত ফাঁকা। সকাল ১১টায় আমার টিফিন বাক্সের মতো।"],
  ],
  great: [
    ["Wow! I'd high-five you, but my arms are tiny.", "দারুণ! হাই-ফাইভ দিতাম, কিন্তু আমার হাত খুব ছোট।"],
    ["Your brain is basically sparkling right now.", "তোমার মস্তিষ্ক এখন একদম ঝকঝক করছে।"],
    ["That was sweeter than a roshogolla.", "এটা রসগোল্লার চেয়েও মিষ্টি ছিল।"],
  ],
  okay: [
    ["Good effort! Every mistake is a clue, not a crime.", "ভালো চেষ্টা! প্রতিটা ভুল একটা সূত্র, অপরাধ নয়।"],
    ["Mistakes mean your brain is lifting weights.", "ভুল মানে তোমার মস্তিষ্ক ব্যায়াম করছে।"],
    ["Let's look at the misses together. They're the best teachers.", "চলো ভুলগুলো একসঙ্গে দেখি। ওরাই সেরা শিক্ষক।"],
  ],
  hello: [
    ["Hi! I'm Mishti. I cheer, you learn. Deal?", "হাই! আমি মিষ্টি। আমি উৎসাহ দিই, তুমি শেখো। চুক্তি?"],
    ["One chapter a day keeps the exam fear away.", "দিনে একটা অধ্যায়, পরীক্ষার ভয় দূরে যায়।"],
    ["Ready when you are. I've been stretching my antenna.", "তুমি তৈরি হলেই আমি তৈরি। অ্যান্টেনা টানটান করে রেখেছি।"],
  ],
  allDone: [
    ["Every chapter done?! I need to sit down.", "সব অধ্যায় শেষ?! আমাকে একটু বসতে হবে।"],
  ],
} as const;
