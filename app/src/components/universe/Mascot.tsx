// Hori, IntelliHorizon's mascot: a rising-sun dome sitting on the horizon line, with the mark's rose point above it.
// Drawn from the IntelliHorizon mark; palette colours only. Decorative: always aria-hidden.
export type MascotMood = "happy" | "thinking" | "cheer";

export function Mascot({ size = 120, mood = "happy", className = "" }: { size?: number; mood?: MascotMood; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={`ih-mascot ${className}`}>
      {/* horizon line */}
      <path d="M10 98c16-6 32-9 50-9s34 3 50 9" fill="none" stroke="#57707A" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 7" />
      <g className="ih-m-bob">
        {/* body: a rising sun */}
        <path d="M24 92a36 36 0 0 1 72 0z" fill="#F9A8D4" />
        <path d="M24 92a36 36 0 0 1 72 0" fill="none" stroke="#191D23" strokeWidth="3" strokeLinejoin="round" />
        <path d="M22 92h76" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
        {/* cheeks */}
        <ellipse cx="42" cy="80" rx="5" ry="3" fill="#FCE7F3" />
        <ellipse cx="78" cy="80" rx="5" ry="3" fill="#FCE7F3" />
        {/* eyes */}
        <g className="ih-m-blink">
          {mood === "thinking" ? (
            <>
              <path d="M44 71h8" stroke="#191D23" strokeWidth="3.4" strokeLinecap="round" />
              <circle cx="72" cy="70" r="4" fill="#191D23" />
            </>
          ) : (
            <>
              <circle cx="48" cy="70" r="4" fill="#191D23" />
              <circle cx="72" cy="70" r="4" fill="#191D23" />
              <circle cx="49.4" cy="68.6" r="1.3" fill="#FCE7F3" />
              <circle cx="73.4" cy="68.6" r="1.3" fill="#FCE7F3" />
            </>
          )}
        </g>
        {/* mouth */}
        {mood === "thinking" ? (
          <path d="M55 82c3-1.5 7-1.5 10 0" fill="none" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
        ) : mood === "cheer" ? (
          <path d="M53 78c2 6 12 6 14 0z" fill="#191D23" />
        ) : (
          <path d="M54 79c3 4 9 4 12 0" fill="none" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
        )}
        {/* arms */}
        {mood === "cheer" ? (
          <>
            <path d="M27 76c-6-4-9-10-9-16" fill="none" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
            <path d="M93 76c6-4 9-10 9-16" fill="none" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <path d="M93 80c5 1 8 4 9 8" fill="none" stroke="#191D23" strokeWidth="3" strokeLinecap="round" />
        )}
      </g>
      {/* the mark's point */}
      <g className="ih-m-spark">
        <path d="M60 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#F9A8D4" stroke="#191D23" strokeWidth="2" strokeLinejoin="round" />
      </g>
      {mood === "thinking" && <circle cx="88" cy="40" r="3" fill="#C5BAC4" />}
      {mood === "thinking" && <circle cx="96" cy="32" r="4.5" fill="#C5BAC4" />}
    </svg>
  );
}
