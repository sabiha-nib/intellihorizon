import { useId } from "react";

/**
 * The IntelliHorizon mark: a sun on the horizon, the horizon cut through its lower half as two widening stripes,
 * and one spark of an idea beside it. Drawn for 16 px first: three white shapes on a continuous-corner candy tile,
 * one gradient and one gloss, nothing else. It must read in a single colour too (`mono`).
 */
export const LOGO = {
  tile: "M16 0C27.6 0 32 4.4 32 16S27.6 32 16 32 0 27.6 0 16 4.4 0 16 0Z",
  gloss: "M5.2 9.4C6.4 5.6 9.6 3.4 14.6 3.1",
  sun: { cx: 16, cy: 18.2, r: 8.2 },
  stripes: [
    { y: 20.2, h: 1.5 },
    { y: 23.4, h: 1.8 },
  ],
  spark: "M24.6 4.7c.45 1.9 1 2.45 2.9 2.9-1.9.45-2.45 1-2.9 2.9-.45-1.9-1-2.45-2.9-2.9 1.9-.45 2.45-1 2.9-2.9Z",
  from: "#ff9ccb",
  to: "#d94f90",
} as const;

/** The sun as solid pieces (cap, band, sliver) between the horizon stripes: no masks, so every size rasterises crisply. */
export function sunPieces() {
  const { cx, cy, r } = LOGO.sun;
  const w = (y: number) => Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
  const f = (n: number) => Number(n.toFixed(3));
  const [a, b] = LOGO.stripes;
  const y1 = a.y, y2 = a.y + a.h, y3 = b.y, y4 = b.y + b.h;
  const big = y1 > cy ? 1 : 0;
  return [
    `M${f(cx - w(y1))} ${y1}A${r} ${r} 0 ${big} 1 ${f(cx + w(y1))} ${y1}Z`,
    `M${f(cx - w(y2))} ${f(y2)}L${f(cx + w(y2))} ${f(y2)}A${r} ${r} 0 0 1 ${f(cx + w(y3))} ${y3}L${f(cx - w(y3))} ${y3}A${r} ${r} 0 0 1 ${f(cx - w(y2))} ${f(y2)}Z`,
    `M${f(cx + w(y4))} ${f(y4)}A${r} ${r} 0 0 1 ${f(cx - w(y4))} ${f(y4)}Z`,
  ];
}

/** The same mark as a standalone SVG string (favicon, app icons). */
export function logoSvg({ mono }: { mono?: string } = {}) {
  const sun = sunPieces().map((d) => `<path d="${d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${LOGO.from}"/><stop offset="1" stop-color="${LOGO.to}"/></linearGradient></defs><path d="${LOGO.tile}" fill="${mono ?? "url(#g)"}"/>${mono ? "" : `<path d="${LOGO.gloss}" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`}<g fill="#fff">${sun}<path d="${LOGO.spark}"/></g></svg>`;
}

const SUN = sunPieces();

export function LogoMark({ size = 32, mono = false, title }: { size?: number; mono?: boolean; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="ih-logo shrink-0"
    >
      <defs>
        <linearGradient id={`lg${id}`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={LOGO.from} />
          <stop offset="1" stopColor={LOGO.to} />
        </linearGradient>
      </defs>
      <path d={LOGO.tile} fill={mono ? "currentColor" : `url(#lg${id})`} />
      {!mono && <path d={LOGO.gloss} fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />}
      <g fill="#ffffff">
        {SUN.map((d) => (
          <path key={d} d={d} />
        ))}
        <path d={LOGO.spark} />
      </g>
    </svg>
  );
}

/** Mark and wordmark. The mark leads; the name follows in one weight with tight tracking, so the tile carries the colour. */
export function Logo({ size = 28, className = "", textClass = "text-ink" }: { size?: number; className?: string; textClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className={`font-display font-bold tracking-[-0.02em] ${textClass}`} style={{ fontSize: Math.round(size * 0.64) }} lang="en">
        IntelliHorizon
      </span>
    </span>
  );
}
