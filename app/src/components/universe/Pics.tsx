import { useId, type ReactElement } from "react";

// IntelliHorizon's own small illustrations for navigation and quick actions: glossy, multi-tone pictures drawn in
// the app palette (each accent with its deep tone, a white highlight). Decorative: always aria-hidden.
export type PicName =
  | "home"
  | "learn"
  | "practice"
  | "progress"
  | "more"
  | "bank"
  | "quick"
  | "exam"
  | "lessons"
  | "tutor";

const W = "#ffffff";

export function Pic({ name, size = 32 }: { name: PicName; size?: number }) {
  const id = useId().replace(/:/g, "");
  const g = (k: string) => `url(#${id}${k})`;
  const grad = (k: string, a: string, b: string) => (
    <linearGradient id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  );
  const art: Record<PicName, ReactElement> = {
    home: (
      <>
        <defs>
          {grad("r", "#ff8b6b", "#b23a1a")}
          {grad("w", "#ffc94d", "#ff8b6b")}
        </defs>
        <path d="M24 6 L42 21 V40 a3 3 0 0 1-3 3 H9 a3 3 0 0 1-3-3 V21 Z" fill={g("w")} />
        <path
          d="M3 23 L24 5 L45 23"
          fill="none"
          stroke={g("r")}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="19" y="28" width="10" height="15" rx="2" fill="#b23a1a" />
        <circle cx="26.5" cy="36" r="1.2" fill="#ffc94d" />
        <path
          d="M11 24 q2-4 6-5"
          stroke={W}
          strokeOpacity=".7"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
    learn: (
      <>
        <defs>{grad("b", "#6cb4ff", "#1d5f9e")}</defs>
        <path
          d="M24 12 C18 8 10 8 5 10 V40 C10 38 18 38 24 42 C30 38 38 38 43 40 V10 C38 8 30 8 24 12 Z"
          fill={g("b")}
        />
        <path d="M24 12 V42" stroke="#1d5f9e" strokeWidth="2" />
        <path d="M8 14 C13 13 18 13 21 15 V36 C18 34 13 34 8 35 Z" fill={W} />
        <path d="M27 15 C30 13 35 13 40 14 V35 C35 34 30 34 27 36 Z" fill={W} fillOpacity=".92" />
        <path
          d="M11 20 h7 M11 24 h7 M11 28 h5 M30 20 h7 M30 24 h7"
          stroke="#6cb4ff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </>
    ),
    practice: (
      <>
        <defs>{grad("t", "#ff8b6b", "#b23a1a")}</defs>
        <circle cx="22" cy="26" r="18" fill={g("t")} />
        <circle cx="22" cy="26" r="12.5" fill={W} />
        <circle cx="22" cy="26" r="7.5" fill="#ff8b6b" />
        <circle cx="22" cy="26" r="3" fill={W} />
        <path d="M22 26 L40 8" stroke="#191d23" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M37 5 l6 0 l-3 3 l3 3 l-6 0 z" fill="#5b3fc4" />
      </>
    ),
    progress: (
      <>
        <defs>
          {grad("m", "#52c79b", "#17694a")}
          {grad("s", "#a693f6", "#5b3fc4")}
        </defs>
        <rect x="5" y="26" width="9" height="16" rx="3" fill={g("s")} />
        <rect x="19" y="18" width="9" height="24" rx="3" fill={g("m")} />
        <rect x="33" y="9" width="9" height="33" rx="3" fill={g("m")} />
        <path
          d="M6 20 L18 12 L27 15 L40 4"
          fill="none"
          stroke="#ffc94d"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="40" cy="4" r="3" fill="#ffc94d" />
        <path
          d="M21 21 v8 M35 12 v8"
          stroke={W}
          strokeOpacity=".6"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </>
    ),
    more: (
      <>
        <defs>
          {grad("v", "#a693f6", "#5b3fc4")}
          {grad("k", "#f9a8d4", "#b0306f")}
          {grad("c", "#6cb4ff", "#1d5f9e")}
          {grad("n", "#52c79b", "#17694a")}
        </defs>
        <rect x="5" y="5" width="17" height="17" rx="5" fill={g("v")} />
        <rect x="26" y="5" width="17" height="17" rx="8.5" fill={g("k")} />
        <rect x="5" y="26" width="17" height="17" rx="8.5" fill={g("c")} />
        <rect x="26" y="26" width="17" height="17" rx="5" fill={g("n")} />
        <path
          d="M9 10 q2-3 6-3"
          stroke={W}
          strokeOpacity=".7"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
    bank: (
      <>
        <defs>
          {grad("o", "#ffc94d", "#ff8b6b")}
          {grad("d", "#ff8b6b", "#b23a1a")}
        </defs>
        <path d="M6 18 h36 v20 a4 4 0 0 1-4 4 H10 a4 4 0 0 1-4-4 Z" fill={g("d")} />
        <rect x="4" y="10" width="40" height="10" rx="3" fill={g("o")} />
        <rect x="17" y="24" width="14" height="5" rx="2.5" fill={W} />
        <path
          d="M11 6 h12 v6 h-12 z M26 4 h10 v8 h-10 z"
          fill={W}
          stroke="#b23a1a"
          strokeWidth="1.2"
        />
      </>
    ),
    quick: (
      <>
        <defs>
          {grad("y", "#ffc94d", "#ff8b6b")}
          {grad("p", "#a693f6", "#5b3fc4")}
        </defs>
        <circle cx="24" cy="24" r="20" fill={g("p")} />
        <path
          d="M27 6 L13 27 H23 L20 42 L35 19 H25 Z"
          fill={g("y")}
          stroke={W}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="14" r="2" fill={W} fillOpacity=".7" />
      </>
    ),
    exam: (
      <>
        <defs>
          {grad("c", "#6cb4ff", "#1d5f9e")}
          {grad("q", "#f9a8d4", "#b0306f")}
        </defs>
        <rect x="8" y="7" width="30" height="37" rx="4" fill={g("c")} />
        <rect x="12" y="12" width="22" height="28" rx="2" fill={W} />
        <rect x="17" y="4" width="12" height="7" rx="2" fill="#1d5f9e" />
        <path
          d="M15 19 l2 2 l4-4 M15 27 l2 2 l4-4"
          stroke="#17694a"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 19 h7 M24 27 h7 M15 34 h10"
          stroke="#989daa"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M36 22 L44 14 l3 3 l-8 8 l-4 1 z" fill={g("q")} />
      </>
    ),
    lessons: (
      <>
        <defs>{grad("n", "#52c79b", "#17694a")}</defs>
        <rect x="4" y="8" width="40" height="30" rx="6" fill={g("n")} />
        <rect x="8" y="12" width="32" height="22" rx="3" fill={W} fillOpacity=".18" />
        <path d="M20 17 L31 23 L20 29 Z" fill={W} />
        <rect x="14" y="40" width="20" height="4" rx="2" fill="#17694a" />
        <circle cx="38" cy="10" r="5" fill="#ffc94d" stroke={W} strokeWidth="1.5" />
      </>
    ),
    tutor: (
      <>
        <defs>
          {grad("k", "#f9a8d4", "#b0306f")}
          {grad("v", "#a693f6", "#5b3fc4")}
        </defs>
        <path d="M24 4 v5" stroke="#5b3fc4" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="4" r="2.6" fill="#ffc94d" />
        <rect x="6" y="9" width="36" height="28" rx="10" fill={g("v")} />
        <rect x="11" y="15" width="26" height="15" rx="7" fill={W} />
        <circle cx="19" cy="22.5" r="3" fill="#191d23" />
        <circle cx="29" cy="22.5" r="3" fill="#191d23" />
        <circle cx="20" cy="21.5" r="1" fill={W} />
        <circle cx="30" cy="21.5" r="1" fill={W} />
        <path d="M30 37 l8 7 v-7 z" fill={g("k")} />
        <path d="M40 12 l1.5-4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5-4 l-4-1.5 z" fill="#ffc94d" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="ih-pic shrink-0"
    >
      {art[name]}
    </svg>
  );
}
