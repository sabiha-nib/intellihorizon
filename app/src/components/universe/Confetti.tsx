// A short confetti burst for a right answer or a finished set. Purely decorative, removed from the accessibility tree,
// and skipped entirely when the student prefers reduced motion (the CSS hides it).
const COLOURS = ["#ffc94d", "#ff8b6b", "#6cb4ff", "#a693f6", "#52c79b", "#f9a8d4", "#b0306f"];

export function Confetti({ big = false }: { big?: boolean }) {
  const n = big ? 36 : 18;
  return (
    <div className={`ih-confetti ${big ? "ih-confetti--big" : ""}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * 360 + (i % 3) * 7;
        const dist = (big ? 160 : 90) + ((i * 37) % (big ? 140 : 70));
        return (
          <i
            key={i}
            style={{
              background: COLOURS[i % COLOURS.length],
              ["--dx" as string]: `${Math.cos((angle * Math.PI) / 180) * dist}px`,
              ["--dy" as string]: `${Math.sin((angle * Math.PI) / 180) * dist - (big ? 60 : 30)}px`,
              ["--rot" as string]: `${(i * 47) % 360}deg`,
              animationDelay: `${(i % 6) * 18}ms`,
              borderRadius: i % 3 === 0 ? "999px" : "2px",
            }}
          />
        );
      })}
    </div>
  );
}
