import { useId } from "react";

/**
 * The IntelliHorizon mark, "Sprout": two leaves rising from a curved horizon, growth through learning.
 * Built only from circles: each leaf is the overlap of two equal circles (radii 34 and 21, a golden-ratio pair,
 * spaced for a 77-degree tip, springing from one point), and the horizon is a round-ended stroke on a circle of radius 89, kept 2.6 units clear
 * of the leaves. Simple to look at, hard to redraw by eye. White on a continuous-corner candy tile
 * with one gradient and one gloss; `mono` draws the tile in the current colour.
 */
export const LOGO = {
  tile: "M16 0C27.6 0 32 4.4 32 16S27.6 32 16 32 0 27.6 0 16 4.4 0 16 0Z",
  gloss: "M5.2 9.4C6.4 5.6 9.6 3.4 14.6 3.1",
  sprout: "M21.51 15.88 21.92 15.2 22.31 14.39 22.6 13.65 22.82 12.89 22.99 12.11 23.1 11.22 23.14 10.43 23.1 9.53 22.26 9.83 21.45 10.21 20.76 10.6 20.02 11.11 19.4 11.61 18.76 12.23 18.17 12.91 17.7 13.55 17.28 14.23 16.87 15.02 16.57 15.76 16.3 16.61 16.13 17.39 16.01 18.28 15.96 19.17 16 20.06 16.84 19.76 17.65 19.39 18.43 18.94 19.16 18.43 19.78 17.92 20.41 17.29 21 16.61ZM14.23 16.06 13.88 15.72 13.5 15.41 13.09 15.13 12.66 14.89 12.22 14.68 11.76 14.5 11.29 14.36 10.77 14.25 10.81 14.72 10.9 15.21 11 15.63 11.16 16.09 11.35 16.54 11.57 16.98 11.83 17.4 12.09 17.75 12.41 18.12 12.71 18.43 13.08 18.75 13.47 19.05 13.89 19.31 14.32 19.54 14.77 19.73 15.21 19.88 15.19 19.28 15.2 18.74 15.25 18.1 15.32 17.56 15.1 17.18 14.83 16.77 14.52 16.38ZM7.5 22.45 8.81 22.05 9.63 21.82 10.46 21.63 11.29 21.46 12.19 21.3 13.04 21.19 13.95 21.1 14.8 21.05 16.07 21.02 17.27 21.05 18.47 21.14 19.67 21.28 20.85 21.48 21.96 21.72 23.19 22.05 24.38 22.43 24.61 22.47 24.8 22.45 25 22.4 25.17 22.31 25.33 22.18 25.45 22.03 25.53 21.87 25.59 21.66 25.6 21.48 25.58 21.34 25.55 21.2 25.49 21.07 25.42 20.95 25.24 20.77 25.13 20.69 25 20.63 23.87 20.26 22.77 19.96 21.59 19.68 20.47 19.48 19.28 19.31 18.85 19.59 18.47 19.82 18.01 20.07 17.63 20.26 17.14 20.48 16.64 20.67 16.23 20.8 16 20.84 15.85 20.82 15.7 20.78 15.57 20.71 15.46 20.61 15.35 20.64 15.21 20.66 14.99 20.62 14.56 20.48 14.18 20.32 13.74 20.11 13.32 19.88 12.92 19.61 12.56 19.33 11.76 19.44 11.01 19.57 10.19 19.73 9.45 19.9 8.64 20.11 7.76 20.37 7.02 20.62 6.8 20.74 6.66 20.86 6.54 21.01 6.46 21.18 6.41 21.36 6.4 21.55 6.43 21.73 6.49 21.91 6.58 22.07 6.69 22.19 6.83 22.31 7 22.4 7.18 22.45 7.34 22.47Z",
  from: "#ff9ccb",
  to: "#d94f90",
} as const;

/** The same mark as a standalone SVG string (favicon, app icons). */
export function logoSvg({ mono }: { mono?: string } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${LOGO.from}"/><stop offset="1" stop-color="${LOGO.to}"/></linearGradient></defs><path d="${LOGO.tile}" fill="${mono ?? "url(#g)"}"/>${mono ? "" : `<path d="${LOGO.gloss}" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`}<g fill="#fff"><path d="${LOGO.sprout}"/></g></svg>`;
}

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
      <path d={LOGO.sprout} fill="#ffffff" />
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
