import { useId } from "react";

/**
 * The IntelliHorizon mark, "Candy trefoil": three overlapping circles in pink, mint and butter; where two overlap they
 * blend (lilac, peach, sky), and a white sprout (two lens leaves on a horizon arc: growth through learning) is cut
 * right through the middle, so the page shows through it. No tile: the mark is its own shape on a transparent
 * background. Built only from circles (lobes of radius 26 on a triangle; the leaves are overlaps of two circles of
 * radius 34 and 21, a golden-ratio pair). `mono` draws every layer in the current colour.
 */
export const LOGO = {
  layers: [
    { name: "pink", d: "M77.2 35.2 77 32.5 76.6 29.9 75.9 27.3 74.9 24.8 73.7 22.4 72.3 20.2 70.6 18.1 68.8 16.1 66.8 14.4 64.6 12.8 62.2 11.5 59.8 10.4 57.3 9.6 54.7 9 52 8.7 49.3 8.6 46.7 8.8 44 9.3 41.5 10 39 11 36.6 12.2 34.3 13.6 32.2 15.2 30.3 17.1 28.5 19.1 27 21.3 25.7 23.6 24.6 26.1 23.7 28.6 23.2 31.2 22.8 33.9 22.8 36.5 22.9 38.9 25 38.2 26.9 37.6 28.9 37.3 30.9 37 32.9 36.9 35.2 37 37.2 37.2 39.2 37.6 42.1 38.4 44.9 39.5 47.5 41 50 42.7 52.8 40.8 54.2 40 56 39.1 57.9 38.4 59.5 37.9 61.4 37.4 63.1 37.2 66.4 36.9 68.1 36.9 70.1 37.1 72.1 37.4 73.7 37.8 77.1 38.9 77.2 37.2Z", from: "#ff9ccb", to: "#e0619c" },
    { name: "mint", d: "M22.9 38.9 20.1 40.3 17.8 41.7 15.7 43.3 13.7 45.1 12 47.1 10.4 49.3 9.1 51.6 7.9 54 7.1 56.6 6.5 59.2 6.1 61.8 6 64.5 6.2 67.1 6.6 69.8 7.3 72.4 8.2 74.9 9.4 77.3 10.8 79.6 12.4 81.7 14.2 83.6 16.2 85.4 18.4 87 20.7 88.3 23.1 89.4 25.7 90.3 28.3 90.9 30.9 91.3 33.6 91.4 36.2 91.2 38.9 90.8 41.5 90.1 44 89.2 45.8 88.3 47.2 87.5 50 85.6 48.2 84.1 46.6 82.4 45.1 80.6 43.9 79 42.7 77 41.7 74.9 40.9 72.7 40.3 70.5 36.6 71.3 32.3 72.5 31.9 72.6 31.2 72.5 30.4 72.1 29.8 71.4 29.5 70.5 29.5 69.8 29.8 69 30.3 68.4 30.9 68.1 35.1 66.8 39.6 65.9 39.5 63.5 39.7 61.1 36.6 59.6 35.1 58.7 33.5 57.5 32.2 56.5 30.7 55.1 28.5 52.6 26.6 49.9 25.1 46.9 24.4 45 23.7 43.1 23.3 41.2Z", from: "#a8ecc8", to: "#4fb985" },
    { name: "butter", d: "M94 63.5 93.9 61.8 93.7 59.8 93.3 57.8 92.7 55.9 92.1 54 91.2 52.2 90.3 50.4 89.2 48.7 88 47.1 86.7 45.6 85.3 44.2 83.8 42.9 82.2 41.7 80.5 40.6 78.7 39.7 77.1 38.9 76.4 42.5 75.9 44.4 75.3 46 74.5 47.8 73.7 49.3 72.6 51 71.7 52.4 70.4 53.9 69.3 55.1 68 56.3 66.5 57.5 64.9 58.7 63.4 59.6 60.3 61.1 60.5 63.5 60.4 65.9 65.2 66.9 67.8 67.6 69.3 68.2 70 68.8 70.4 69.6 70.5 70.5 70.2 71.4 69.8 71.9 69.2 72.3 68.6 72.5 67.9 72.5 63.5 71.3 59.7 70.5 59.1 72.7 58.3 74.9 57.3 77 56.1 79 54.7 80.9 53.4 82.4 51.8 84.1 50 85.6 51.4 86.6 53 87.7 54.8 88.6 56.6 89.4 58.2 90 60.1 90.6 62.1 91 64.1 91.2 65.8 91.4 67.8 91.4 69.8 91.2 71.7 90.9 73.7 90.5 75.6 89.9 77.5 89.2 79 88.5 80.8 87.5 82.4 86.4 83.8 85.4 85.3 84.1 86.5 82.9 87.8 81.4 89 79.8 90.1 78.1 90.9 76.7 91.8 74.9 92.5 73 93.1 71.1 93.5 69.5 93.8 67.5 94 65.5Z", from: "#ffe08a", to: "#f2a93b" },
    { name: "lilac", d: "M22.9 38.9 23.7 43.1 24.4 45 25 46.6 26.5 49.6 27.5 51.3 28.5 52.6 30.7 55.1 32.2 56.5 33.5 57.5 35.1 58.7 36.6 59.6 39.7 61.1 40 59 39.3 56.7 39 54.2 41.2 54.8 41.9 53.1 42.7 51.3 43.6 49.9 44.7 48.2 45.9 46.6 47 45.4 48.5 44 50 42.7 48.6 41.7 47 40.6 45.2 39.7 43.4 38.9 41.8 38.3 39.9 37.7 37.9 37.3 35.9 37 33.9 36.9 31.6 37 29.2 37.2 27.3 37.6 25 38.2Z", from: "#cdbfff", to: "#8a74e8" },
    { name: "peach", d: "M60.3 61.1 62.2 60.2 64 59.2 66.8 57.3 68.3 56 69.5 54.9 70.6 53.6 71.9 52.1 72.8 50.7 73.9 49 75.3 46 75.9 44.4 76.4 42.5 77.1 38.9 73.7 37.8 72.1 37.4 70.1 37.1 68.1 36.9 66.4 36.9 63.1 37.2 61.4 37.4 59.5 37.9 57.9 38.4 56 39.1 54.2 40 52.8 40.8 50 42.7 51.8 44.2 53.2 45.6 54.5 47.1 55.7 48.8 57.5 47.1 59.5 45.6 61.6 44.3 63.8 43.3 64 45 64.1 46.9 64 48.8 63.7 50.7 63.2 53 62.3 55.3 61.3 57.5 60.1 59.4Z", from: "#ffc3a6", to: "#f0805a" },
    { name: "sky", d: "M60.5 63.1 60.3 61.1 58.1 61.9 56.3 63.5 54.4 65 52.3 66.3 50 67.3 49.8 65.1 49.8 63.1 48.1 63 48.1 64.9 48.2 66.8 46.2 65.9 44.4 64.8 42.8 63.3 41.5 61.7 39.7 61.1 39.5 63.5 39.6 65.9 42.5 65.4 44.3 66.7 46.1 67.8 48.2 68.6 49.7 68.9 50.1 69 51.5 68.5 53.6 67.5 55.3 66.4 56.8 65.3 60.4 65.9ZM40.3 70.5 41 73 41.9 75.2 42.9 77.3 43.9 79 45.1 80.6 46.6 82.4 48.2 84.1 50 85.6 51.8 84.1 53.4 82.4 54.7 80.9 56.1 79 57.3 77 58.3 74.9 59.1 72.7 59.7 70.5 54.6 69.8 52 69.7 49.3 69.6 46.1 69.8 43.1 70.1Z", from: "#a9dcff", to: "#4f9fe6" },
    { name: "centre", d: "M39.7 61.1 41.5 61.7 40.7 60.5 40 59ZM48.1 63 49.8 63.1 49.9 61 50.3 59.2 50.7 57.3 51.5 55.3 52.3 53.6 53.3 51.9 54.4 50.4 55.7 48.8 54.5 47.1 53.2 45.6 51.8 44.2 50 42.7 48.5 44 47 45.4 45.9 46.6 44.7 48.2 43.6 49.9 42.7 51.3 41.9 53.1 41.2 54.8 42.7 55.5 44.1 56.4 45.4 57.4 46.6 58.6 47.5 59.8 48.2 60.9ZM58.1 61.9 60.3 61.1 60.1 59.4Z", from: "#ff9ccb", to: "#e0619c" }
  ],
} as const;

/** The mark as a standalone SVG string (favicon, app icons). `bg` fills a full-bleed square behind it. */
export function logoSvg({ bg, pad = 0 }: { bg?: string; pad?: number } = {}) {
  const defs = LOGO.layers
    .map((l, i) => `<linearGradient id="g${i}" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${l.from}"/><stop offset="1" stop-color="${l.to}"/></linearGradient>`)
    .join("");
  const paths = LOGO.layers.map((l, i) => `<path d="${l.d}" fill="url(#g${i})"/>`).join("");
  const k = 1 - pad * 2;
  const body = pad ? `<g transform="translate(${50 - 50 * k} ${50 - 50 * k}) scale(${k})">${paths}</g>` : paths;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${bg ? `<rect width="100" height="100" fill="${bg}"/>` : ""}${body}</svg>`;
}

export function LogoMark({ size = 32, mono = false, title }: { size?: number; mono?: boolean; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="ih-logo shrink-0"
    >
      {!mono && (
        <defs>
          {LOGO.layers.map((l, i) => (
            <linearGradient key={l.name} id={`lg${id}${i}`} x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor={l.from} />
              <stop offset="1" stopColor={l.to} />
            </linearGradient>
          ))}
        </defs>
      )}
      {LOGO.layers.map((l, i) => (
        <path key={l.name} d={l.d} fill={mono ? "currentColor" : `url(#lg${id}${i})`} />
      ))}
    </svg>
  );
}

/** Mark and wordmark. The colourful mark leads; the name follows in one weight with tight tracking. */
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
