import { useId, type ReactElement } from "react";

import { Pic, type PicName } from "./Pics";

// One illustrated picture per module, drawn in the same glossy style as the section pictures: two-tone gradients, a
// deep outline tone and a white highlight. Pink and sage lead; the Horizon accents keep it colourful.
// Decorative: always aria-hidden. Any module, nav item or explorer id can be passed; unknown ids fall back to "more".

export type ArtName =
  | "library"
  | "map"
  | "formulas"
  | "daily"
  | "arena"
  | "plan"
  | "reflect"
  | "profile"
  | "leaderboard"
  | "weak"
  | "replay"
  | "mistakebook"
  | "revision"
  | "path"
  | "xp"
  | "mastery"
  | "radar"
  | "missions"
  | "history"
  | "twin"
  | "notes"
  | "summary"
  | "cards"
  | "saved"
  | "share"
  | "settings"
  | "account"
  | "help"
  | "admin"
  | "search"
  | "coach"
  | "cq"
  | "explain"
  | "persona"
  | "desk"
  | "bangla1"
  | "bangla2"
  | "english1"
  | "english2"
  | "maths"
  | "science"
  | "bgs"
  | "ict"
  | "physics"
  | "chemistry"
  | "biology"
  | "highermath";

const W = "#ffffff";
const INK = "#191d23";
// Pink and sage
const P1 = "#fbcfe8", P2 = "#f472b6", P3 = "#b0306f";
const S1 = "#e8f0e9", S2 = "#9cb8a0", S3 = "#5f7f66";
// Horizon accents
const SUN = "#ffc94d", CORAL = "#ff8b6b", SKY = "#6cb4ff", SKYD = "#1d5f9e", VIO = "#a693f6", VIOD = "#5b3fc4", MINT = "#52c79b";

/** Which picture each id shows. Section ids and the first pictures live in Pics.tsx. */
const FOR: Record<string, ArtName | PicName> = {
  // sections
  home: "home", learn: "learn", practice: "practice", practise: "practice", progress: "progress", more: "more", you: "profile", assess: "exam",
  // learn
  library: "library", tutor: "tutor", map: "map", formulas: "formulas",
  // practice
  quiz: "quick", rush: "quick", boss: "arena", daily: "daily", bank: "bank", mock: "exam", sessions: "lessons", exam: "arena", plan: "plan", reflect: "reflect",
  // progress
  profile: "profile", leaderboard: "leaderboard", analytics: "progress", weak: "weak", replay: "replay", mistakebook: "mistakebook",
  revision: "revision", horizon: "path", path: "path", xp: "xp", achievements: "xp", mastery: "mastery", radar: "radar", mistakes: "radar",
  missions: "missions", streak: "daily", stickers: "xp", wardrobe: "profile", trophies: "xp", focus: "plan", history: "history",
  // more
  twin: "twin", notes: "notes", summary: "summary", cards: "cards", saved: "saved", share: "share", settings: "settings",
  account: "account", help: "help", admin: "admin", search: "search", coach: "coach",
  cq: "cq", explain: "explain", persona: "persona", desk: "desk",
};

export function picFor(id: string): ArtName | PicName {
  return FOR[id] ?? "more";
}

const SECTION_PICS = new Set<string>(["home", "learn", "practice", "progress", "more", "bank", "quick", "exam", "lessons", "tutor"]);

const SUBJECT_ART: Record<string, ArtName> = {
  "bangla-1st": "bangla1", "bangla-2nd": "bangla2", "english-1st": "english1", "english-2nd": "english2", mathematics: "maths",
  science: "science", bgs: "bgs", ict: "ict", physics: "physics", chemistry: "chemistry", biology: "biology", "higher-math": "highermath",
};

/** The picture for a school subject (registry subject id). Unknown subjects get the library picture. */
export function SubjectPic({ id, size = 28 }: { id: string; size?: number }) {
  return <Art name={SUBJECT_ART[id] ?? "library"} size={size} />;
}

/** The picture for a module, nav item or explorer entry. */
export function ModulePic({ id, size = 32, className = "" }: { id: string; size?: number; className?: string }) {
  const name = picFor(id);
  if (SECTION_PICS.has(name)) return <Pic name={name as PicName} size={size} />;
  return <Art name={name as ArtName} size={size} className={className} />;
}

export function Art({ name, size = 32, className = "" }: { name: ArtName; size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const g = (k: string) => `url(#${uid}${k})`;
  const grad = (k: string, a: string, b: string) => (
    <linearGradient key={k} id={`${uid}${k}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  );
  const shine = (d: string) => <path d={d} stroke={W} strokeOpacity=".7" strokeWidth="2" fill="none" strokeLinecap="round" />;
  const art: Record<ArtName, ReactElement> = {
    library: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S2, S3), grad("c", SKY, SKYD)]}</defs>
        <rect x="6" y="10" width="9" height="32" rx="2" fill={g("a")} />
        <rect x="16" y="6" width="9" height="36" rx="2" fill={g("b")} />
        <rect x="27" y="12" width="8" height="30" rx="2" transform="rotate(-12 31 27)" fill={g("c")} />
        <path d="M8 16 h5 M18 12 h5 M18 36 h5" stroke={W} strokeWidth="1.6" strokeLinecap="round" />
        <rect x="3" y="42" width="42" height="3" rx="1.5" fill={INK} fillOpacity=".8" />
        <circle cx="41" cy="9" r="3" fill={SUN} />
      </>
    ),
    map: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P1, P2)]}</defs>
        <path d="M4 10 L16 6 L32 10 L44 6 V38 L32 42 L16 38 L4 42 Z" fill={g("a")} />
        <path d="M16 6 V38 M32 10 V42" stroke={S3} strokeOpacity=".5" strokeWidth="1.5" />
        <path d="M9 32 C14 24 20 30 26 22 S36 18 38 14" stroke={P3} strokeWidth="2" strokeDasharray="3 3" fill="none" strokeLinecap="round" />
        <path d="M38 6 a6 6 0 0 1 6 6 c0 5-6 11-6 11 s-6-6-6-11 a6 6 0 0 1 6-6 z" fill={g("b")} stroke={P3} strokeWidth="1.2" />
        <circle cx="38" cy="12" r="2.2" fill={W} />
        <circle cx="9" cy="32" r="2.5" fill={SUN} />
      </>
    ),
    formulas: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P1, P2)]}</defs>
        <rect x="5" y="8" width="38" height="34" rx="7" fill={g("a")} />
        <rect x="9" y="12" width="30" height="26" rx="4" fill={W} fillOpacity=".16" />
        <text x="24" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill={W} fontFamily="serif">
          √x²
        </text>
        <circle cx="38" cy="10" r="6" fill={g("b")} stroke={W} strokeWidth="1.5" />
        <path d="M35.5 10 h5 M38 7.5 v5" stroke={P3} strokeWidth="1.6" strokeLinecap="round" />
        {shine("M10 14 q2-3 6-3")}
      </>
    ),
    daily: (
      <>
        <defs>{[grad("a", SUN, CORAL), grad("b", P1, P2)]}</defs>
        <path d="M4 36 a20 20 0 0 1 40 0 Z" fill={g("b")} opacity=".55" />
        <circle cx="24" cy="24" r="11" fill={g("a")} />
        <path d="M24 5 v5 M24 38 v5 M5 24 h5 M38 24 h5 M10.5 10.5 l3.5 3.5 M34 34 l3.5 3.5 M37.5 10.5 l-3.5 3.5 M14 34 l-3.5 3.5" stroke={SUN} strokeWidth="2.6" strokeLinecap="round" />
        {shine("M18 20 q2-4 6-4")}
        <rect x="16" y="38" width="16" height="7" rx="3.5" fill={S3} />
        <text x="24" y="43.5" textAnchor="middle" fontSize="6" fontWeight="700" fill={W}>5</text>
      </>
    ),
    arena: (
      <>
        <defs>{[grad("a", SUN, "#8a5a00"), grad("b", P2, P3)]}</defs>
        <path d="M14 6 H34 V18 a10 10 0 0 1-20 0 Z" fill={g("a")} />
        <path d="M14 10 H7 a5 5 0 0 0 7 9 M34 10 H41 a5 5 0 0 1-7 9" stroke="#8a5a00" strokeWidth="2.4" fill="none" />
        <rect x="21" y="27" width="6" height="7" fill="#8a5a00" />
        <rect x="13" y="34" width="22" height="9" rx="2.5" fill={g("b")} />
        <path d="M24 10 l1.8 3.6 l4 .6 l-2.9 2.8 l.7 4 l-3.6-1.9 l-3.6 1.9 l.7-4 l-2.9-2.8 l4-.6 z" fill={W} />
        {shine("M17 9 v7")}
      </>
    ),
    plan: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S2, S3)]}</defs>
        <rect x="5" y="9" width="38" height="34" rx="6" fill={W} stroke={P1} strokeWidth="1.5" />
        <path d="M5 15 a6 6 0 0 1 6-6 h26 a6 6 0 0 1 6 6 v4 H5 Z" fill={g("a")} />
        <rect x="13" y="4" width="4" height="9" rx="2" fill={INK} />
        <rect x="31" y="4" width="4" height="9" rx="2" fill={INK} />
        <path d="M11 26 l3 3 l5-5 M11 35 l3 3 l5-5" stroke={S3} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M23 27 h13 M23 36 h9" stroke="#989daa" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="39" cy="38" r="6" fill={g("b")} stroke={W} strokeWidth="1.5" />
      </>
    ),
    reflect: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P1, P2)]}</defs>
        <ellipse cx="22" cy="21" rx="15" ry="17" fill={g("b")} />
        <ellipse cx="22" cy="21" rx="11" ry="13" fill={g("a")} />
        {shine("M16 14 q2-4 6-5")}
        <rect x="20" y="37" width="4" height="7" rx="2" fill={P3} />
        <path d="M14 45 h16" stroke={P3} strokeWidth="3" strokeLinecap="round" />
        <path d="M38 8 a5 5 0 0 1 6 5 c0 3-3 4-6 4 h-1 l-3 3 v-3 a5 5 0 0 1 4-9 z" fill={SUN} />
      </>
    ),
    profile: (
      <>
        <defs>{[grad("a", P1, P2), grad("b", S2, S3)]}</defs>
        <circle cx="24" cy="24" r="20" fill={g("a")} />
        <circle cx="24" cy="19" r="7.5" fill={W} />
        <path d="M11 37 a13 11 0 0 1 26 0 a18 18 0 0 1-26 0 z" fill={g("b")} />
        <circle cx="38" cy="10" r="5" fill={SUN} stroke={W} strokeWidth="1.5" />
        {shine("M10 16 q2-5 7-7")}
      </>
    ),
    leaderboard: (
      <>
        <defs>{[grad("a", SUN, CORAL), grad("b", P2, P3), grad("c", S2, S3)]}</defs>
        <rect x="17" y="16" width="14" height="28" rx="3" fill={g("a")} />
        <rect x="3" y="24" width="14" height="20" rx="3" fill={g("b")} />
        <rect x="31" y="30" width="14" height="14" rx="3" fill={g("c")} />
        <text x="24" y="31" textAnchor="middle" fontSize="10" fontWeight="800" fill={W}>1</text>
        <text x="10" y="37" textAnchor="middle" fontSize="9" fontWeight="800" fill={W}>2</text>
        <text x="38" y="41" textAnchor="middle" fontSize="8" fontWeight="800" fill={W}>3</text>
        <path d="M18 8 l3 3 l3-6 l3 6 l3-3 l-1 6 h-10 z" fill={SUN} stroke="#8a5a00" strokeWidth="1" strokeLinejoin="round" />
      </>
    ),
    weak: (
      <>
        <defs>{[grad("a", CORAL, "#b23a1a"), grad("b", S1, S2)]}</defs>
        <circle cx="20" cy="20" r="14" fill={g("b")} stroke={S3} strokeWidth="3" />
        <path d="M30 30 L43 43" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path d="M16 13 l4 7 l-4 3 l5 6" stroke={g("a")} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {shine("M11 15 q2-4 6-5")}
      </>
    ),
    replay: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P1, P2)]}</defs>
        <circle cx="24" cy="24" r="20" fill={g("a")} />
        <path d="M33 17 a11 11 0 1 0 2 10" stroke={W} strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M35 9 v9 h-9" stroke={W} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 19 l8 5 l-8 5 z" fill={g("b")} />
      </>
    ),
    mistakebook: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", CORAL, "#b23a1a")]}</defs>
        <rect x="7" y="5" width="32" height="39" rx="4" fill={g("a")} />
        <rect x="12" y="9" width="23" height="31" rx="2" fill={W} />
        <path d="M7 10 h-3 M7 18 h-3 M7 26 h-3 M7 34 h-3" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M17 15 l8 8 M25 15 l-8 8" stroke={g("b")} strokeWidth="3" strokeLinecap="round" />
        <path d="M16 30 h15 M16 35 h10" stroke="#989daa" strokeWidth="2" strokeLinecap="round" />
        <circle cx="39" cy="38" r="6" fill={S2} stroke={W} strokeWidth="1.5" />
        <path d="M36.5 38 l2 2 l3-3.5" stroke={W} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
    revision: (
      <>
        <defs>{[grad("a", S2, S3), grad("b", P2, P3)]}</defs>
        <path d="M24 6 a18 18 0 0 1 17 12" stroke={g("b")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M24 42 a18 18 0 0 1-17-12" stroke={g("a")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M43 11 l-1.5 8 l-7.5-2.5" stroke={P3} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 37 l1.5-8 l7.5 2.5" stroke={S3} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="15" y="15" width="18" height="18" rx="4" fill={SUN} />
        <path d="M27 18 L19 26 h5 l-3 6 l8-8 h-5 z" fill={W} />
      </>
    ),
    path: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P2, P3)]}</defs>
        <circle cx="24" cy="24" r="21" fill={g("a")} />
        <path d="M8 42 C20 34 10 26 22 22 S34 14 30 8" stroke={W} strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M8 42 C20 34 10 26 22 22 S34 14 30 8" stroke={SUN} strokeWidth="1.6" strokeDasharray="2 3" fill="none" />
        <rect x="29" y="3" width="2.4" height="14" rx="1.2" fill={INK} />
        <path d="M31.4 3.5 h10 l-3 3.5 l3 3.5 h-10 z" fill={g("b")} />
      </>
    ),
    xp: (
      <>
        <defs>{[grad("a", SUN, CORAL), grad("b", P2, P3), grad("c", S2, S3)]}</defs>
        <path d="M14 4 l6 14 M34 4 l-6 14" stroke={g("c")} strokeWidth="6" strokeLinecap="round" />
        <circle cx="24" cy="29" r="15" fill={g("b")} />
        <circle cx="24" cy="29" r="11" fill={g("a")} />
        <path d="M24 21 l2.4 5 l5.4.7 l-3.9 3.7 l1 5.3 l-4.9-2.6 l-4.9 2.6 l1-5.3 l-3.9-3.7 l5.4-.7 z" fill={W} />
        {shine("M15 25 q1-4 5-6")}
      </>
    ),
    mastery: (
      <>
        <defs>{[grad("a", SUN, "#8a5a00"), grad("b", P1, P2)]}</defs>
        <circle cx="24" cy="30" r="14" fill={g("b")} />
        <path d="M8 20 L14 8 L24 16 L34 8 L40 20 Z" fill={g("a")} stroke="#8a5a00" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="14" cy="8" r="2.5" fill={P2} />
        <circle cx="34" cy="8" r="2.5" fill={S2} />
        <circle cx="24" cy="16" r="2.5" fill={SKY} />
        <path d="M17 31 l5 5 l9-10" stroke={P3} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    radar: (
      <>
        <defs>
          <radialGradient id={`${uid}r`}>
            <stop offset="0" stopColor={S2} />
            <stop offset="1" stopColor={S3} />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="20" fill={g("r")} />
        <circle cx="24" cy="24" r="13" stroke={W} strokeOpacity=".5" strokeWidth="1.5" fill="none" />
        <circle cx="24" cy="24" r="6" stroke={W} strokeOpacity=".5" strokeWidth="1.5" fill="none" />
        <path d="M24 24 L24 4 A20 20 0 0 1 42 16 Z" fill={W} fillOpacity=".35" />
        <path d="M24 24 L38 10" stroke={W} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="31" cy="14" r="3" fill={P2} stroke={W} strokeWidth="1.2" />
        <circle cx="15" cy="30" r="2.4" fill={SUN} />
      </>
    ),
    missions: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S1, S2)]}</defs>
        <ellipse cx="24" cy="40" rx="18" ry="5" fill={g("b")} />
        <rect x="11" y="5" width="3" height="36" rx="1.5" fill={INK} />
        <path d="M14 7 C22 3 28 11 40 7 V25 C28 29 22 21 14 25 Z" fill={g("a")} />
        <path d="M22 11 l1.6 3.3 l3.6.5 l-2.6 2.5 l.6 3.6 l-3.2-1.7 l-3.2 1.7 l.6-3.6 l-2.6-2.5 l3.6-.5 z" fill={SUN} />
        {shine("M17 10 q4-2 8 0")}
      </>
    ),
    history: (
      <>
        <defs>{[grad("a", SKY, SKYD), grad("b", P1, P2)]}</defs>
        <circle cx="24" cy="25" r="19" fill={g("a")} />
        <circle cx="24" cy="25" r="14" fill={W} />
        <path d="M24 15 V25 L31 29" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="25" r="2" fill={P3} />
        <path d="M5 9 l5 1 l-1 5" stroke={g("b")} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 12 v1.5 M37 25 h-1.5 M24 38 v-1.5 M11 25 h1.5" stroke="#989daa" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    twin: (
      <>
        <defs>{[grad("a", P1, P2), grad("b", S1, S2)]}</defs>
        <circle cx="17" cy="24" r="13" fill={g("a")} />
        <circle cx="31" cy="24" r="13" fill={g("b")} fillOpacity=".92" />
        <circle cx="13" cy="22" r="1.8" fill={INK} />
        <circle cx="20" cy="22" r="1.8" fill={INK} />
        <circle cx="28" cy="22" r="1.8" fill={INK} />
        <circle cx="35" cy="22" r="1.8" fill={INK} />
        <path d="M13 28 q3.5 3 7 0 M28 28 q3.5 3 7 0" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M24 4 l1.2 3 l3 1.2 l-3 1.2 l-1.2 3 l-1.2-3 l-3-1.2 l3-1.2 z" fill={SUN} />
      </>
    ),
    notes: (
      <>
        <defs>{[grad("a", SUN, CORAL), grad("b", P2, P3)]}</defs>
        <path d="M7 6 h28 l6 6 v30 a2 2 0 0 1-2 2 H7 a2 2 0 0 1-2-2 V8 a2 2 0 0 1 2-2 z" fill={g("a")} />
        <path d="M35 6 v6 h6" fill={W} fillOpacity=".5" />
        <path d="M11 18 h20 M11 24 h20 M11 30 h12" stroke={W} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M28 40 L42 26 l4 4 l-14 14 l-5 1 z" fill={g("b")} />
        <path d="M42 26 l4 4" stroke={W} strokeWidth="1.5" />
      </>
    ),
    summary: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P2, P3)]}</defs>
        <rect x="9" y="4" width="30" height="40" rx="4" fill={g("a")} />
        <path d="M14 12 h20 M14 18 h20 M14 24 h20 M14 30 h12" stroke={W} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="18" y="33" width="26" height="11" rx="5.5" fill={g("b")} />
        <path d="M23 38.5 h16" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M5 9 l1.5 3 l3 1.5 l-3 1.5 l-1.5 3 l-1.5-3 l-3-1.5 l3-1.5 z" fill={SUN} />
      </>
    ),
    cards: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P2, P3), grad("c", S2, S3)]}</defs>
        <rect x="6" y="12" width="22" height="30" rx="4" transform="rotate(-12 17 27)" fill={g("c")} />
        <rect x="20" y="12" width="22" height="30" rx="4" transform="rotate(12 31 27)" fill={g("a")} />
        <rect x="13" y="7" width="22" height="31" rx="4" fill={g("b")} />
        <text x="24" y="28" textAnchor="middle" fontSize="15" fontWeight="800" fill={W}>?</text>
        {shine("M17 11 h6")}
      </>
    ),
    saved: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", P1, P2)]}</defs>
        <path d="M11 5 h26 a3 3 0 0 1 3 3 V44 L24 34 L8 44 V8 a3 3 0 0 1 3-3 z" fill={g("a")} />
        <path d="M24 13 c-3-4-9-2-9 3 c0 5 9 10 9 10 s9-5 9-10 c0-5-6-7-9-3 z" fill={W} />
        {shine("M13 9 v8")}
      </>
    ),
    share: (
      <>
        <defs>{[grad("a", S2, S3), grad("b", P2, P3), grad("c", SKY, SKYD)]}</defs>
        <circle cx="13" cy="16" r="6" fill={g("a")} />
        <path d="M3 36 a10 10 0 0 1 20 0 v4 H3 z" fill={g("a")} />
        <circle cx="35" cy="16" r="6" fill={g("c")} />
        <path d="M25 36 a10 10 0 0 1 20 0 v4 H25 z" fill={g("c")} />
        <circle cx="24" cy="23" r="7" fill={g("b")} stroke={W} strokeWidth="1.5" />
        <path d="M12 44 a12 12 0 0 1 24 0 z" fill={g("b")} stroke={W} strokeWidth="1.5" />
      </>
    ),
    settings: (
      <>
        <defs>{[grad("a", S2, S3), grad("b", P1, P2)]}</defs>
        <path
          d="M21 4 h6 l1 5 a15 15 0 0 1 4 2 l5-2 l3 5 l-4 3.5 a15 15 0 0 1 0 5 l4 3.5 l-3 5 l-5-2 a15 15 0 0 1-4 2 l-1 5 h-6 l-1-5 a15 15 0 0 1-4-2 l-5 2 l-3-5 l4-3.5 a15 15 0 0 1 0-5 l-4-3.5 l3-5 l5 2 a15 15 0 0 1 4-2 z"
          transform="translate(0 4)"
          fill={g("a")}
        />
        <circle cx="24" cy="24" r="6.5" fill={g("b")} stroke={W} strokeWidth="2" />
        {shine("M14 16 q2-3 5-4")}
      </>
    ),
    account: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S1, S2)]}</defs>
        <rect x="3" y="10" width="42" height="30" rx="5" fill={g("b")} />
        <rect x="3" y="10" width="42" height="8" rx="4" fill={g("a")} />
        <circle cx="14" cy="28" r="5" fill={P2} />
        <path d="M22 26 h16 M22 32 h11" stroke={S3} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="39" cy="6" r="4" fill={SUN} stroke={W} strokeWidth="1.2" />
      </>
    ),
    help: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S1, S2)]}</defs>
        <circle cx="24" cy="24" r="20" fill={W} stroke={g("a")} strokeWidth="9" />
        <path d="M24 4 v9 M24 35 v9 M4 24 h9 M35 24 h9" stroke={W} strokeWidth="5" />
        <circle cx="24" cy="24" r="10.5" fill={g("b")} />
        <text x="24" y="29" textAnchor="middle" fontSize="13" fontWeight="800" fill={S3}>?</text>
      </>
    ),
    admin: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P2, P3)]}</defs>
        <path d="M24 3 L41 9 V22 C41 33 33 41 24 45 C15 41 7 33 7 22 V9 Z" fill={g("a")} />
        <path d="M24 8 L36 12.5 V22 C36 30 31 36 24 39.5 Z" fill={W} fillOpacity=".18" />
        <path d="M16 23 l6 6 l11-12" stroke={W} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="38" cy="38" r="6" fill={g("b")} stroke={W} strokeWidth="1.5" />
      </>
    ),
    search: (
      <>
        <defs>{[grad("a", P1, P2), grad("b", SKY, SKYD)]}</defs>
        <circle cx="20" cy="20" r="14" fill={g("a")} stroke={P3} strokeWidth="3" />
        <circle cx="20" cy="20" r="8" fill={W} fillOpacity=".55" />
        <path d="M30 30 L43 43" stroke={g("b")} strokeWidth="6" strokeLinecap="round" />
        {shine("M12 16 q2-4 6-5")}
        <circle cx="40" cy="8" r="3" fill={SUN} />
      </>
    ),
    coach: (
      <>
        <defs>{[grad("a", S2, S3), grad("b", P2, P3)]}</defs>
        <path d="M6 18 L30 8 V40 L6 30 Z" fill={g("b")} />
        <rect x="3" y="17" width="8" height="14" rx="3" fill={g("a")} />
        <path d="M12 31 l4 10 h5 l-3-8" fill={S3} />
        <path d="M36 16 q4 8 0 16 M40 11 q7 13 0 26" stroke={SUN} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        {shine("M14 18 l10-4")}
      </>
    ),
    cq: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P2, P3)]}</defs>
        <rect x="8" y="4" width="32" height="40" rx="4" fill={W} stroke={S2} strokeWidth="1.5" />
        <rect x="8" y="4" width="32" height="8" rx="4" fill={g("a")} />
        <text x="14" y="22" fontSize="7" fontWeight="700" fill={P3}>ক</text>
        <text x="14" y="30" fontSize="7" fontWeight="700" fill={P3}>খ</text>
        <text x="14" y="38" fontSize="7" fontWeight="700" fill={P3}>গ</text>
        <path d="M22 20 h13 M22 28 h13 M22 36 h9" stroke="#989daa" strokeWidth="2" strokeLinecap="round" />
        <circle cx="39" cy="38" r="7" fill={g("b")} stroke={W} strokeWidth="1.5" />
        <text x="39" y="41" textAnchor="middle" fontSize="7" fontWeight="800" fill={W}>ঘ</text>
      </>
    ),
    explain: (
      <>
        <defs>{[grad("a", P1, P2), grad("b", SUN, CORAL)]}</defs>
        <path d="M6 10 a6 6 0 0 1 6-6 h24 a6 6 0 0 1 6 6 v16 a6 6 0 0 1-6 6 H20 l-8 8 v-8 a6 6 0 0 1-6-6 z" fill={g("a")} />
        <circle cx="24" cy="16" r="6.5" fill={g("b")} />
        <rect x="21.5" y="22" width="5" height="4" rx="1.2" fill={INK} fillOpacity=".75" />
        {shine("M11 10 q2-3 6-3")}
        <circle cx="40" cy="40" r="6" fill={S2} stroke={W} strokeWidth="1.5" />
        <path d="M37.5 40 l2 2 l3-3.5" stroke={W} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </>
    ),
    persona: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P2, P3), grad("c", S2, S3)]}</defs>
        <circle cx="24" cy="24" r="20" fill={g("a")} />
        <path d="M24 24 L24 4 A20 20 0 0 1 43 18 Z" fill={g("b")} />
        <path d="M24 24 L43 18 A20 20 0 0 1 32 42 Z" fill={g("c")} />
        <circle cx="24" cy="24" r="9" fill={W} />
        <circle cx="21" cy="22.5" r="1.6" fill={INK} />
        <circle cx="27" cy="22.5" r="1.6" fill={INK} />
        <path d="M20.5 27 q3.5 2.5 7 0" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </>
    ),
    desk: (
      <>
        <defs>{[grad("a", SKY, SKYD), grad("b", P2, P3), grad("c", S2, S3)]}</defs>
        <rect x="4" y="12" width="28" height="22" rx="5" fill={g("a")} />
        <rect x="12" y="8" width="10" height="6" rx="2" fill={SKYD} />
        <circle cx="18" cy="23" r="6.5" fill={W} />
        <circle cx="18" cy="23" r="3.8" fill={g("b")} />
        <rect x="32" y="16" width="10" height="17" rx="5" fill={g("c")} />
        <path d="M30 28 a7 7 0 0 0 14 0 M37 35 v5 M33 41 h8" stroke={S3} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        {shine("M8 16 q2-2 5-2")}
      </>
    ),
    bangla1: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", P1, P2)]}</defs>
        <path d="M24 10 C18 6 10 6 5 8 V40 C10 38 18 38 24 42 C30 38 38 38 43 40 V8 C38 6 30 6 24 10 Z" fill={g("a")} />
        <path d="M8 12 C13 11 18 11 21 13 V36 C18 34 13 34 8 35 Z" fill={W} />
        <path d="M27 13 C30 11 35 11 40 12 V35 C35 34 30 34 27 36 Z" fill={W} fillOpacity=".92" />
        <text x="14.5" y="28" textAnchor="middle" fontSize="10" fontWeight="800" fill={P3}>অ</text>
        <text x="33.5" y="28" textAnchor="middle" fontSize="9" fontWeight="800" fill={S3}>আ</text>
      </>
    ),
    bangla2: (
      <>
        <defs>{[grad("a", P1, P2), grad("b", S2, S3)]}</defs>
        <rect x="5" y="6" width="30" height="38" rx="5" fill={g("a")} />
        <rect x="9" y="10" width="22" height="30" rx="3" fill={W} />
        <text x="20" y="31" textAnchor="middle" fontSize="16" fontWeight="800" fill={P3}>ক</text>
        <path d="M30 40 L44 16 l3 2 l-13 24 l-5 2 z" fill={g("b")} />
        <path d="M44 16 l3 2" stroke={W} strokeWidth="1.5" />
      </>
    ),
    english1: (
      <>
        <defs>{[grad("a", SKY, SKYD)]}</defs>
        <path d="M24 10 C18 6 10 6 5 8 V40 C10 38 18 38 24 42 C30 38 38 38 43 40 V8 C38 6 30 6 24 10 Z" fill={g("a")} />
        <path d="M8 12 C13 11 18 11 21 13 V36 C18 34 13 34 8 35 Z" fill={W} />
        <path d="M27 13 C30 11 35 11 40 12 V35 C35 34 30 34 27 36 Z" fill={W} fillOpacity=".92" />
        <text x="14.5" y="29" textAnchor="middle" fontSize="13" fontWeight="800" fill={SKYD}>A</text>
        <text x="33.5" y="29" textAnchor="middle" fontSize="13" fontWeight="800" fill={P3}>a</text>
      </>
    ),
    english2: (
      <>
        <defs>{[grad("a", SKY, SKYD), grad("b", P2, P3)]}</defs>
        <rect x="5" y="6" width="30" height="38" rx="5" fill={g("a")} />
        <rect x="9" y="10" width="22" height="30" rx="3" fill={W} />
        <text x="20" y="30" textAnchor="middle" fontSize="13" fontWeight="800" fill={SKYD}>Ab</text>
        <path d="M30 40 L44 16 l3 2 l-13 24 l-5 2 z" fill={g("b")} />
        <path d="M44 16 l3 2" stroke={W} strokeWidth="1.5" />
      </>
    ),
    maths: (
      <>
        <defs>{[grad("a", SUN, CORAL), grad("b", P2, P3), grad("c", S2, S3), grad("d", VIO, VIOD)]}</defs>
        <rect x="4" y="4" width="19" height="19" rx="6" fill={g("a")} />
        <rect x="25" y="4" width="19" height="19" rx="6" fill={g("b")} />
        <rect x="4" y="25" width="19" height="19" rx="6" fill={g("c")} />
        <rect x="25" y="25" width="19" height="19" rx="6" fill={g("d")} />
        <path d="M13.5 9 v9 M9 13.5 h9 M30 13.5 h9 M10 30 l7 7 M17 30 l-7 7 M30 32 h9 M30 37 h9" stroke={W} strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
    science: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P2, P3)]}</defs>
        <path d="M18 4 h12 v4 h-2 v10 l12 18 a5 5 0 0 1-4 8 H12 a5 5 0 0 1-4-8 l12-18 V8 h-2 z" fill={W} stroke={S3} strokeWidth="2" strokeLinejoin="round" />
        <path d="M13 30 h22 l4.5 7 a4 4 0 0 1-3.5 5 H12 a4 4 0 0 1-3.5-5 z" fill={g("b")} />
        <circle cx="20" cy="36" r="2" fill={W} fillOpacity=".8" />
        <circle cx="27" cy="34" r="1.4" fill={W} fillOpacity=".8" />
        <circle cx="38" cy="10" r="4" fill={SUN} />
        <circle cx="9" cy="16" r="2.6" fill={g("a")} />
      </>
    ),
    bgs: (
      <>
        <defs>{[grad("a", SKY, SKYD), grad("b", S2, S3)]}</defs>
        <circle cx="24" cy="24" r="20" fill={g("a")} />
        <path d="M10 14 c5 0 7 4 11 3 s4 6 0 8 s-5 6-9 3 s-5-9-2-14 z M28 9 c4 1 8 4 10 8 c-3 1-5-1-7 2 s1 6-2 8 s-5-2-4-6 s3-4 1-6 s-1-5 2-6 z M30 34 c3-1 6 0 7 2 c-2 3-5 4-8 4 c-1-2-1-5 1-6 z" fill={g("b")} />
        {shine("M12 12 q3-4 8-5")}
      </>
    ),
    ict: (
      <>
        <defs>{[grad("a", VIO, VIOD), grad("b", P1, P2)]}</defs>
        <rect x="7" y="8" width="34" height="23" rx="4" fill={g("a")} />
        <rect x="10" y="11" width="28" height="17" rx="2" fill={W} fillOpacity=".2" />
        <path d="M17 16 l-4 3.5 l4 3.5 M31 16 l4 3.5 l-4 3.5 M26 15 l-4 9" stroke={W} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 35 h42 l-3 6 H6 z" fill={g("b")} />
        <rect x="19" y="35" width="10" height="2.5" rx="1.2" fill={P3} />
      </>
    ),
    physics: (
      <>
        <defs>{[grad("a", P2, P3)]}</defs>
        <ellipse cx="24" cy="24" rx="20" ry="8" fill="none" stroke={SKY} strokeWidth="3" />
        <ellipse cx="24" cy="24" rx="20" ry="8" fill="none" stroke={S2} strokeWidth="3" transform="rotate(60 24 24)" />
        <ellipse cx="24" cy="24" rx="20" ry="8" fill="none" stroke={VIO} strokeWidth="3" transform="rotate(-60 24 24)" />
        <circle cx="24" cy="24" r="6" fill={g("a")} />
        <circle cx="22.5" cy="22.5" r="1.8" fill={W} fillOpacity=".8" />
        <circle cx="44" cy="24" r="2.6" fill={SUN} />
      </>
    ),
    chemistry: (
      <>
        <defs>{[grad("a", P2, P3), grad("b", S2, S3), grad("c", SKY, SKYD)]}</defs>
        <rect x="3" y="38" width="42" height="5" rx="2.5" fill={INK} fillOpacity=".8" />
        {[[8, "a"], [21, "b"], [34, "c"]].map(([x, k]) => (
          <g key={k as string}>
            <rect x={x as number} y="6" width="8" height="32" rx="4" fill={W} stroke="#c5bac4" strokeWidth="1.5" />
            <rect x={(x as number) + 1.2} y={k === "a" ? 18 : k === "b" ? 24 : 14} width="5.6" height={k === "a" ? 18.5 : k === "b" ? 12.5 : 22.5} rx="2.8" fill={g(k as string)} />
          </g>
        ))}
        <circle cx="13" cy="13" r="1.6" fill={P2} />
        <circle cx="25" cy="18" r="1.4" fill={S2} />
      </>
    ),
    biology: (
      <>
        <defs>{[grad("a", S2, S3), grad("b", P1, P2)]}</defs>
        <path d="M8 40 C8 20 20 6 42 6 C42 28 28 40 8 40 Z" fill={g("a")} />
        <path d="M10 38 C18 28 26 20 38 10" stroke={W} strokeOpacity=".8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M18 29 l-2-8 M24 23 l-1-8 M28 19 l6 1 M22 26 l7 2" stroke={W} strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="12" cy="12" r="6" fill={g("b")} />
        <circle cx="12" cy="12" r="2.2" fill={W} />
      </>
    ),
    highermath: (
      <>
        <defs>{[grad("a", S1, S2), grad("b", P2, P3)]}</defs>
        <rect x="4" y="4" width="40" height="40" rx="8" fill={g("a")} />
        <path d="M10 38 V10 M10 38 H40" stroke={S3} strokeWidth="2" strokeLinecap="round" />
        <path d="M12 12 C18 40 28 40 38 12" stroke={g("b")} strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <text x="36" y="40" textAnchor="middle" fontSize="11" fontWeight="800" fill={P3}>∫</text>
        <circle cx="25" cy="33" r="2.6" fill={SUN} stroke={W} strokeWidth="1" />
      </>
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={`ih-pic shrink-0 ${className}`}>
      {art[name]}
    </svg>
  );
}
