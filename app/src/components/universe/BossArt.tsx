/** Original candy monsters for Boss Battles: eight looks in six candy colours. */
const HUES: [string, string, string][] = [
  ["#ffb8da", "#ff7aa8", "#a8326e"],
  ["#cdbfff", "#8a74e8", "#4a3550"],
  ["#a8ecc8", "#4fb985", "#2f6fb8"],
  ["#ffe08a", "#f2a93b", "#a8326e"],
  ["#a9dcff", "#4f9fe6", "#2f6fb8"],
  ["#ffc3a6", "#f0805a", "#a8326e"],
];

export function BossArt({ look, hue, size = 160, hurt = false, beaten = false }: { look: number; hue: number; size?: number; hurt?: boolean; beaten?: boolean }) {
  const [lo, hi, ink] = HUES[hue % HUES.length];
  const id = `boss${look}${hue}`;
  // Body: round, tall, wide or wobbly, by look.
  const body = [
    "M30 92c0-34 18-58 50-58s50 24 50 58-20 46-50 46-50-12-50-46z",
    "M42 96c0-40 14-70 38-70s38 30 38 70-14 42-38 42-38-2-38-42z",
    "M18 100c0-28 26-48 62-48s62 20 62 48-26 38-62 38-62-10-62-38z",
    "M32 98c-4-30 16-60 48-60s52 30 48 60c-2 14-10 20-16 26-6-8-12-8-16 0-6-8-12-8-16 0-6-8-12-8-16 0-6-6-30-12-32-26z",
  ][look % 4];
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" aria-hidden="true" className={`ih-boss-art ${hurt ? "is-hurt" : ""} ${beaten ? "is-beaten" : ""}`}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lo} /><stop offset="1" stopColor={hi} /></linearGradient>
      </defs>
      <ellipse cx="80" cy="146" rx="46" ry="7" fill={ink} opacity="0.15" />
      {/* Extras behind the body */}
      {look === 6 && <path d="M40 78 6 56l10 34-8 10zM120 78l34-22-10 34 8 10z" fill={hi} stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />}
      {look === 7 && <path d="M50 44 42 18l18 16zM110 44l8-26-18 16zM80 34l-6-24 12 0z" fill={hi} stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />}
      {look === 4 && <path d="M30 118c-16 4-22 16-14 22M130 118c16 4 22 16 14 22M58 132c-6 10-2 18 6 18M102 132c6 10 2 18-6 18" stroke={hi} strokeWidth="9" strokeLinecap="round" fill="none" />}
      <path d={body} fill={`url(#${id}b)`} stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" />
      {/* Candy details on the body */}
      {look === 0 && <path d="M52 108h56M56 120h48" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.55" />}
      {look === 1 && <path d="M80 40v94" stroke="#ffffff" strokeWidth="7" strokeDasharray="10 9" opacity="0.5" />}
      {look === 2 && [[50, 112], [68, 122], [96, 118], [112, 108], [82, 130]].map(([x, y], i) => <rect key={i} x={x} y={y} width="9" height="4" rx="2" fill={["#ffffff", "#ffe08a", "#a9dcff", "#ffb8da", "#a8ecc8"][i]} transform={`rotate(${i * 37} ${x} ${y})`} />)}
      {look === 3 && <path d="M40 90q40 14 80 0" stroke="#ffffff" strokeWidth="5" fill="none" opacity="0.55" />}
      {look === 5 && [[56, 108], [104, 112], [80, 124]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill="#ffffff" opacity="0.5" />)}
      {/* Horns or ears */}
      {(look === 0 || look === 5) && <path d="M48 46 40 22l20 14M112 46l8-24-20 14" fill={lo} stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />}
      {look === 2 && <path d="M44 62 22 40l30 6zM116 62l22-22-30 6z" fill={lo} stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />}
      {look === 3 && <path d="M80 38c-4-14 6-22 14-18" stroke={hi} strokeWidth="6" strokeLinecap="round" fill="none" />}
      {/* Shine */}
      <path d="M52 58q10-14 26-16" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.7" />
      {/* Face */}
      {beaten ? (
        <>
          <path d="M56 76l12 10M68 76 56 86M92 76l12 10M104 76 92 86" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <path d="M66 106q14-8 28 0" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="62" cy="82" rx="11" ry={hurt ? 3 : 12} fill="#ffffff" />
          <ellipse cx="98" cy="82" rx="11" ry={hurt ? 3 : 12} fill="#ffffff" />
          {!hurt && <><circle cx="64" cy="84" r="6" fill={ink} /><circle cx="100" cy="84" r="6" fill={ink} /><circle cx="66" cy="81" r="2" fill="#ffffff" /><circle cx="102" cy="81" r="2" fill="#ffffff" /></>}
          <path d="M50 66l20 6M110 66l-20 6" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <path d="M60 104q20 14 40 0" fill={ink} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
          <path d="M66 105l4 6 4-5M86 105l4 5 4-6" fill="#ffffff" />
        </>
      )}
      <circle cx="46" cy="98" r="7" fill="#ffffff" opacity="0.35" />
      <circle cx="114" cy="98" r="7" fill="#ffffff" opacity="0.35" />
    </svg>
  );
}

/** A heart, full or empty. */
export function Heart({ full, size = 26 }: { full: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`ih-boss-heart ${full ? "is-full" : "is-empty"}`}>
      <path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill={full ? "#ff7aa8" : "#dfe6f5"} stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
      {full && <path d="M7.5 9.5q1-2.5 3.2-2.4" stroke="#ffffff" strokeWidth="1.8" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

/** A star for a win (three for a flawless one). */
export function Star({ on, size = 22 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 2.8 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill={on ? "#ffd45c" : "#dfe6f5"} stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
