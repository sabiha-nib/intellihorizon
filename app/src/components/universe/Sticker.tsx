import { useId } from "react";

import type { Flavour, Shape } from "../../lib/learning/stickers";

/** Candy stickers for the Sticker Book: a die-cut white edge, a pastel candy fill with gloss, and a tiny face. */
const FLAVOUR: Record<Flavour, [string, string, string]> = {
  pink: ["#ffe1ef", "#ff9ccb", "#e0619c"],
  butter: ["#fff4c2", "#ffe07a", "#e8b23a"],
  mint: ["#d7f7e8", "#8fdcb5", "#4fb38a"],
  sky: ["#ddefff", "#9ccfff", "#5aa7e8"],
  lavender: ["#ece5ff", "#c2b0ff", "#8c74e0"],
  peach: ["#ffe3d1", "#ffb48f", "#e88a5f"],
};

const PATHS: Record<Shape, string> = {
  star: "M50 8l11 25 27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3z",
  heart: "M50 86C20 66 10 50 10 34a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 16-10 32-40 52z",
  lollipop: "M50 10a28 28 0 1 1 0 56a28 28 0 1 1 0-56zM46 64h8v28h-8z",
  donut: "M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76zm0 26a12 12 0 1 0 0 24a12 12 0 1 0 0-24z",
  gumdrop: "M50 12c22 0 34 26 36 60 0 10-8 16-36 16S14 82 14 72c2-34 14-60 36-60z",
  moon: "M62 10a40 40 0 1 0 28 62A32 32 0 0 1 62 10z",
  cloud: "M28 80a18 18 0 0 1-2-36 24 24 0 0 1 46-6 20 20 0 0 1 4 42z",
  flower: "M50 30a14 14 0 1 1 0-0.1zM50 8a14 14 0 0 1 14 18 14 14 0 0 1 22 12 14 14 0 0 1-8 22 14 14 0 0 1-8 24 14 14 0 0 1-20 4 14 14 0 0 1-20-4 14 14 0 0 1-8-24 14 14 0 0 1-8-22 14 14 0 0 1 22-12A14 14 0 0 1 50 8z",
};

/** Where to put the face on each shape. */
const FACE: Record<Shape, [number, number]> = { star: [50, 52], heart: [50, 46], lollipop: [50, 38], donut: [50, 26], gumdrop: [50, 56], moon: [40, 50], cloud: [46, 62], flower: [50, 50] };

export function Sticker({ shape, flavour, size = 72, golden = false, label }: { shape: Shape; flavour: Flavour; size?: number; golden?: boolean; label?: string }) {
  const id = useId().replace(/:/g, "");
  const [c1, c2, c3] = golden ? ["#fff4c2", "#ffd45c", "#d99a1c"] : FLAVOUR[flavour];
  const [fx, fy] = FACE[shape];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="ih-sticker" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor={c1} /><stop offset="0.6" stopColor={c2} /><stop offset="1" stopColor={c3} /></linearGradient>
      </defs>
      <path d={PATHS[shape]} fill="#ffffff" stroke="#ffffff" strokeWidth="10" strokeLinejoin="round" fillRule="evenodd" />
      <path d={PATHS[shape]} fill={`url(#g${id})`} fillRule="evenodd" />
      <path d="M30 26c5-6 11-9 18-10" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />
      {shape === "lollipop" && <path d="M50 22a16 16 0 1 1-16 16" stroke="#ffffff" strokeWidth="3" fill="none" opacity="0.7" />}
      <g transform={`translate(${fx} ${fy})`}>
        <circle cx="-7" cy="0" r="2.6" fill="#4a3550" /><circle cx="7" cy="0" r="2.6" fill="#4a3550" />
        <path d="M-4 5q4 4 8 0" stroke="#4a3550" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <circle cx="-12" cy="5" r="2.6" fill="#ff7aa8" opacity="0.5" /><circle cx="12" cy="5" r="2.6" fill="#ff7aa8" opacity="0.5" />
      </g>
      {golden && <path d="M80 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffffff" />}
    </svg>
  );
}

/** A milestone sticker: a golden crown badge with the streak length on it. */
export function MilestoneSticker({ n, size = 84, locked = false, label }: { n: number; size?: number; locked?: boolean; label?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`ih-sticker ${locked ? "is-locked" : ""}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={locked ? "#ffffff" : "#fff4c2"} /><stop offset="1" stopColor={locked ? "#ece5ff" : "#ffd45c"} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="54" r="38" fill="#ffffff" />
      <circle cx="50" cy="54" r="33" fill={`url(#m${id})`} stroke={locked ? "#c2b0ff" : "#e8b23a"} strokeWidth="3" strokeDasharray={locked ? "5 5" : undefined} />
      <path d="M28 30l8 10 14-16 14 16 8-10v16H28z" fill={locked ? "#ece5ff" : "#ffd45c"} stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
      <text x="50" y="66" textAnchor="middle" fontSize="24" fontWeight="800" fill={locked ? "#8c74e0" : "#8a5a00"}>{n}</text>
      <path d="M30 44c4-6 10-9 16-10" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" fill="none" opacity={locked ? 0.4 : 0.8} />
    </svg>
  );
}
