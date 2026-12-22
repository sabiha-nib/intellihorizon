// Renders a built avatar: a soft pastel character with a background, hair, face, outfit, hat and a fun extra.
// Drawn for IntelliHorizon; every shape here is original. Layers, back to front: background and pattern,
// back hair and "behind the head" ears, outfit, neck and head, front hair, face, glasses, hat, extra.
import { useId, type ReactNode } from "react";

import { AVATAR_PARTS, type Built } from "../../lib/auth/avatar-builder";

const INK = "#3a3340";
const SOFT = "rgba(58, 51, 64, 0.14)";
const PINK = "#f6a6c8";
const WHITE = "#ffffff";

function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}
const heart = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy + s * 0.9}C${cx - s * 1.4} ${cy - s * 0.1} ${cx - s * 0.7} ${cy - s * 1.2} ${cx} ${cy - s * 0.4}C${cx + s * 0.7} ${cy - s * 1.2} ${cx + s * 1.4} ${cy - s * 0.1} ${cx} ${cy + s * 0.9}Z`;
const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}Q${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy}Q${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r}Q${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy}Q${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r}Z`;
const flower = (cx: number, cy: number, r: number, petal: string, key?: string | number) => (
  <g key={key}>
    {[0, 72, 144, 216, 288].map((a) => (
      <circle key={a} cx={cx + r * Math.cos((a * Math.PI) / 180)} cy={cy + r * Math.sin((a * Math.PI) / 180)} r={r * 0.8} fill={petal} />
    ))}
    <circle cx={cx} cy={cy} r={r * 0.65} fill="#ffe08a" />
  </g>
);

function Pattern({ kind }: { kind: string }): ReactNode {
  const w = "rgba(255, 255, 255, 0.85)";
  switch (kind) {
    case "dots":
      return [6, 16, 26, 36, 46, 56].flatMap((x, i) => [6, 18, 30, 42, 54].map((y) => <circle key={`${x}-${y}`} cx={x + (y % 24 ? 5 : 0)} cy={y + (i % 2)} r="1.4" fill={w} />));
    case "stars":
      return [[9, 12, 3], [53, 10, 2.5], [8, 44, 2.2], [56, 40, 3], [16, 26, 1.8], [50, 26, 1.6]].map(([x, y, r], i) => <path key={i} d={star(x, y, r)} fill={w} />);
    case "hearts":
      return [[10, 12, 2.4], [54, 12, 2.2], [8, 40, 2], [56, 42, 2.4], [16, 26, 1.5], [49, 26, 1.5]].map(([x, y, s], i) => <path key={i} d={heart(x, y, s)} fill={w} />);
    case "clouds":
      return (
        <>
          <path d="M4 18a4 4 0 0 1 6-3 5 5 0 0 1 9 1 3 3 0 0 1 1 6H6a3 3 0 0 1-2-4Z" fill={w} />
          <path d="M44 12a3.5 3.5 0 0 1 5-2.6 4.5 4.5 0 0 1 8 1 2.6 2.6 0 0 1 1 5H46a2.6 2.6 0 0 1-2-3.4Z" fill={w} />
          <path d="M48 40a3 3 0 0 1 4.5-2.2 4 4 0 0 1 7 .8 2.3 2.3 0 0 1 .5 4.4H50a2.3 2.3 0 0 1-2-3Z" fill={w} />
        </>
      );
    case "sparkles":
      return [[10, 12, 4], [54, 14, 3.4], [8, 42, 3], [56, 40, 3.6], [18, 24, 2]].map(([x, y, r], i) => <path key={i} d={sparkle(x, y, r)} fill={w} />);
    case "confetti":
      return [[8, 10, "#f6a6c8", 20], [20, 6, "#a8d8c8", -30], [46, 8, "#c9b8f0", 40], [56, 18, "#ffe08a", -15], [6, 30, "#a9cdee", 60], [58, 34, "#f6a6c8", 10], [10, 46, "#ffe08a", -40], [54, 48, "#a8d8c8", 30]].map(([x, y, c, r], i) => (
        <rect key={i} x={Number(x) - 2} y={Number(y) - 0.9} width="4" height="1.8" rx="0.9" fill={String(c)} transform={`rotate(${r} ${x} ${y})`} />
      ));
    case "rainbow":
      return [["#f6a6c8", 30], ["#ffe08a", 26], ["#a8d8c8", 22], ["#a9cdee", 18]].map(([c, r]) => (
        <path key={String(c)} d={`M${32 - Number(r)} 64a${r} ${r} 0 0 1 ${Number(r) * 2} 0`} fill="none" stroke={String(c)} strokeWidth="3.6" opacity="0.75" />
      ));
    case "bubbles":
      return [[9, 14, 3.5], [55, 12, 2.6], [7, 38, 2.4], [57, 38, 3.4], [17, 6, 1.8], [48, 26, 1.6]].map(([x, y, r], i) => (
        <g key={i}><circle cx={x} cy={y} r={r} fill="none" stroke={w} strokeWidth="1.2" /><circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.22} fill={w} /></g>
      ));
    case "flowers":
      return [[9, 12, 2, "#ffffff"], [55, 12, 1.8, "#ffffff"], [8, 42, 1.6, "#ffffff"], [56, 42, 2, "#ffffff"]].map(([x, y, r, c], i) => flower(Number(x), Number(y), Number(r), String(c), i));
    default:
      return null;
  }
}

export function BuiltAvatar({ b, size }: { b: Built; size: number }) {
  const uid = useId().replace(/:/g, "");
  const P = AVATAR_PARTS;
  const bg = P.bg[b.bg], skin = P.skin[b.skin], hc = P.hairColor[b.hairColor], oc = P.outfitColor[b.outfitColor];
  const hair = P.hair[b.hair], brows = P.brows[b.brows], eyes = P.eyes[b.eyes], glasses = P.glasses[b.glasses];
  const cheeks = P.cheeks[b.cheeks], mouth = P.mouth[b.mouth], outfit = P.outfit[b.outfit], hat = P.hat[b.hat], extra = P.extra[b.extra];
  const pattern = P.bgPattern[b.bgPattern];
  const shoulders = "M12 64c2-10 10-15 20-15s18 5 20 15Z";
  const eye = (x: number) => (
    <>
      <circle cx={x} cy="31" r="2.2" fill={INK} />
      <circle cx={x + 0.7} cy="30.3" r="0.7" fill={WHITE} />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" data-built-avatar="">
      <defs>
        <clipPath id={`c${uid}`}><circle cx="32" cy="32" r="32" /></clipPath>
        <clipPath id={`s${uid}`}><path d={shoulders} /></clipPath>
      </defs>
      <g clipPath={`url(#c${uid})`}>
        <rect width="64" height="64" fill={bg} />
        <Pattern kind={pattern} />

        {/* behind the head: back hair and ears that sit behind it */}
        {hair === "long" && <path d="M14 30c0-12 8-19 18-19s18 7 18 19v22H14Z" fill={hc} />}
        {hair === "scarf" && <path d="M11 33c0-14 9-22 21-22s21 8 21 22v20c-6 6-14 9-21 9s-15-3-21-9Z" fill={hc} />}
        {hair === "bob" && <path d="M15 28c0-10 7-16 17-16s17 6 17 16v13c0 2-2 3-4 3H19c-2 0-4-1-4-3Z" fill={hc} />}
        {hair === "afro" && <circle cx="32" cy="26" r="20" fill={hc} />}
        {hair === "ponytail" && <path d="M44 22c7 1 10 8 9 16s-4 12-7 12c1-6 0-12-4-17Z" fill={hc} />}
        {hair === "braid" && [[44, 44], [46, 50], [47, 56]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="3.6" fill={hc} />)}
        {hair === "wavy" && <path d="M14 30c0-12 8-19 18-19s18 7 18 19c0 4 3 7 1 11s-4 5-3 9H15c1-4-1-5-3-9s1-7 2-11Z" fill={hc} />}
        {hair === "pigtails" && (
          <>
            <circle cx="14" cy="34" r="5.5" fill={hc} />
            <circle cx="50" cy="34" r="5.5" fill={hc} />
          </>
        )}
        {hair === "spacebuns" && (
          <>
            <circle cx="19" cy="15" r="6" fill={hc} />
            <circle cx="45" cy="15" r="6" fill={hc} />
          </>
        )}
        {hat === "bunny" && (
          <>
            <ellipse cx="24" cy="9" rx="4" ry="10" fill={WHITE} transform="rotate(-12 24 9)" />
            <ellipse cx="24" cy="10" rx="2" ry="7" fill="#fbd5e6" transform="rotate(-12 24 10)" />
            <ellipse cx="40" cy="9" rx="4" ry="10" fill={WHITE} transform="rotate(12 40 9)" />
            <ellipse cx="40" cy="10" rx="2" ry="7" fill="#fbd5e6" transform="rotate(12 40 10)" />
          </>
        )}
        {hat === "bear" && (
          <>
            <circle cx="19" cy="17" r="5" fill={hc} />
            <circle cx="19" cy="17" r="2.4" fill="#fbd5e6" />
            <circle cx="45" cy="17" r="5" fill={hc} />
            <circle cx="45" cy="17" r="2.4" fill="#fbd5e6" />
          </>
        )}

        {/* outfit */}
        <path d={shoulders} fill={outfit === "overalls" || outfit === "sporty" ? WHITE : oc} />
        <g clipPath={`url(#s${uid})`}>
          {outfit === "tee" && <path d="M27 50q5 4 10 0" fill="none" stroke={SOFT} strokeWidth="1.4" strokeLinecap="round" />}
          {outfit === "hoodie" && (
            <>
              <path d="M21 51c3-3 7-4 11-4s8 1 11 4c-3 3-7 4-11 4s-8-1-11-4Z" fill={SOFT} />
              <path d="M29 54v7M35 54v7" stroke={WHITE} strokeWidth="1.2" strokeLinecap="round" />
              <circle cx="29" cy="61.5" r="0.9" fill={WHITE} />
              <circle cx="35" cy="61.5" r="0.9" fill={WHITE} />
            </>
          )}
          {outfit === "collar" && (
            <>
              <path d="M26 49l6 5-3 4-5-6Z M38 49l-6 5 3 4 5-6Z" fill={WHITE} />
              <path d="M31 55h2l1.2 8h-4.4Z" fill={PINK} />
            </>
          )}
          {outfit === "overalls" && (
            <>
              <path d="M22 56h20v8H22Z" fill={oc} />
              <path d="M23 57l-3-6M41 57l3-6" stroke={oc} strokeWidth="3" strokeLinecap="round" />
              <circle cx="24.5" cy="58" r="1" fill={WHITE} />
              <circle cx="39.5" cy="58" r="1" fill={WHITE} />
            </>
          )}
          {outfit === "striped" && [53, 57, 61].map((y) => <rect key={y} x="10" y={y} width="44" height="2" fill="rgba(255,255,255,0.75)" />)}
          {outfit === "frock" && (
            <>
              <ellipse cx="28" cy="51.5" rx="4.2" ry="2.6" fill={WHITE} />
              <ellipse cx="36" cy="51.5" rx="4.2" ry="2.6" fill={WHITE} />
              <path d="M32 55l-4-2.5v5Z M32 55l4-2.5v5Z" fill={PINK} />
              <circle cx="32" cy="55" r="1.2" fill={PINK} />
            </>
          )}
          {outfit === "sporty" && (
            <>
              <path d="M12 64c1-6 4-10 9-12l4 12Z M52 64c-1-6-4-10-9-12l-4 12Z" fill={oc} />
              <path d={star(32, 58, 2.6)} fill={oc} />
            </>
          )}
          {outfit === "cardigan" && (
            <>
              <path d="M27 49h10l-5 11Z" fill={WHITE} />
              <circle cx="29.6" cy="58" r="0.9" fill={WHITE} />
              <circle cx="29.2" cy="62" r="0.9" fill={WHITE} />
            </>
          )}
        </g>
        {outfit === "turtleneck" && <rect x="26" y="43" width="12" height="8" rx="3.5" fill={oc} />}

        {/* neck, head, ears */}
        {outfit !== "turtleneck" && <rect x="27" y="40" width="10" height="10" rx="4" fill={skin} />}
        {outfit === "turtleneck" && <rect x="27" y="40" width="10" height="4" rx="2" fill={skin} />}
        <ellipse cx="32" cy="31" rx="14" ry="15" fill={skin} />
        {hair !== "scarf" && (
          <>
            <ellipse cx="18.5" cy="32" rx="2.6" ry="3.4" fill={skin} />
            <ellipse cx="45.5" cy="32" rx="2.6" ry="3.4" fill={skin} />
          </>
        )}

        {/* front hair */}
        {(hair === "short" || hair === "pigtails" || hair === "spacebuns" || hair === "tuft") && <path d="M18 27c0-9 6-13 14-13s14 4 14 13c-4-4-9-5-14-5s-10 1-14 5Z" fill={hc} />}
        {hair === "tuft" && <path d="M31 15c-2-4 0-7 4-6-2 1-2 3-1 5Z" fill={hc} />}
        {hair === "pigtails" && (
          <>
            <circle cx="17.5" cy="31" r="1.6" fill={PINK} />
            <circle cx="46.5" cy="31" r="1.6" fill={PINK} />
          </>
        )}
        {(hair === "long" || hair === "wavy") && <path d="M18 29c1-10 7-14 14-14s13 4 14 14c-5-5-9-7-14-7-3 3-9 6-14 7Z" fill={hc} />}
        {hair === "bun" && (
          <>
            <circle cx="32" cy="12" r="6" fill={hc} />
            <path d="M18 28c0-9 6-13 14-13s14 4 14 13c-3-3-8-6-14-6s-11 3-14 6Z" fill={hc} />
          </>
        )}
        {hair === "curly" && <path d="M17 29c-2-5 1-9 4-10 0-4 4-6 7-5 2-3 6-3 8 0 3-1 7 1 7 5 3 1 6 5 4 10-2-2-4-3-6-2-2-3-5-3-7-1-2-2-5-2-7 0-2-1-5-1-7 1-1-1-2 0-3 2Z" fill={hc} />}
        {hair === "scarf" && <path d="M17 31c0-11 7-17 15-17s15 6 15 17c-3-6-8-9-15-9s-12 3-15 9Z" fill="rgba(255,255,255,0.35)" />}
        {hair === "bob" && <path d="M18 27c0-9 6-13 14-13s14 4 14 13l-2 1-2-3-2 3-2-3-2 3-2-3-2 3-2-3-2 3-2-3-2 3Z" fill={hc} />}
        {hair === "spiky" && <path d="M18 27l1-8 4 4 2-7 4 5 3-7 3 7 4-5 2 7 4-4 1 8c-4-3-9-4-14-4s-10 1-14 4Z" fill={hc} />}
        {(hair === "sidepart" || hair === "braid" || hair === "ponytail") && <path d="M18 28c0-10 6-14 14-14s14 4 14 13c-6-1-12-4-15-8-2 4-7 8-13 9Z" fill={hc} />}
        {hair === "afro" && <path d="M17 28c-1-8 6-14 15-14s16 6 15 14c-4-3-9-5-15-5s-11 2-15 5Z" fill={hc} />}

        {/* brows */}
        {brows === "soft" && <path d="M24 26.5q2.5-1.6 5 0M35 26.5q2.5-1.6 5 0" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />}
        {brows === "straight" && <path d="M24 26.2h5M35 26.2h5" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />}
        {brows === "raised" && <path d="M24 25.6q2.5-2.6 5-0.4M35 25.2q2.5-2.2 5 0.4" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />}
        {brows === "determined" && <path d="M24 25.4l5 1.4M40 25.4l-5 1.4" stroke={INK} strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />}

        {/* eyes */}
        {eyes === "round" && <>{eye(26.5)}{eye(37.5)}</>}
        {eyes === "happy" && <path d="M24 32q2.5-3 5 0M35 32q2.5-3 5 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />}
        {eyes === "wink" && (
          <>
            {eye(26.5)}
            <path d="M35 31.5q2.5-2 5 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {eyes === "sparkle" && [26.5, 37.5].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="31" rx="2.6" ry="3" fill={INK} />
            <circle cx={x + 0.9} cy="29.9" r="1" fill={WHITE} />
            <circle cx={x - 0.8} cy="32.2" r="0.5" fill={WHITE} />
          </g>
        ))}
        {eyes === "sleepy" && <path d="M24 31.5q2.5 1.6 5 0M35 31.5q2.5 1.6 5 0M24.2 31.6l-1 1M39.8 31.6l1 1" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />}
        {eyes === "star" && <><path d={star(26.5, 31, 3)} fill="#ffd166" stroke={INK} strokeWidth="0.6" /><path d={star(37.5, 31, 3)} fill="#ffd166" stroke={INK} strokeWidth="0.6" /></>}
        {eyes === "heart" && <><path d={heart(26.5, 31, 2.6)} fill="#f48fb8" /><path d={heart(37.5, 31, 2.6)} fill="#f48fb8" /></>}
        {eyes === "lashes" && (
          <>
            {eye(26.5)}
            {eye(37.5)}
            <path d="M24 29.4l-1.2-1M24.9 28.7l-.6-1.3M40 29.4l1.2-1M39.1 28.7l.6-1.3" stroke={INK} strokeWidth="0.9" strokeLinecap="round" />
          </>
        )}
        {eyes === "dot" && <><circle cx="26.5" cy="31" r="1.3" fill={INK} /><circle cx="37.5" cy="31" r="1.3" fill={INK} /></>}
        {eyes === "wide" && [26.5, 37.5].map((x) => (
          <g key={x}>
            <circle cx={x} cy="31" r="3.2" fill={WHITE} stroke={INK} strokeWidth="0.8" />
            <circle cx={x + 0.4} cy="31.3" r="1.7" fill={INK} />
            <circle cx={x + 1} cy="30.6" r="0.55" fill={WHITE} />
          </g>
        ))}
        {eyes === "relaxed" && <path d="M24 30.5q2.5 2.6 5 0M35 30.5q2.5 2.6 5 0" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />}
        {eyes === "squint" && <path d="M24.5 29.4l3.6 1.8-3.6 1.8M39.5 29.4l-3.6 1.8 3.6 1.8" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}

        {/* glasses */}
        {glasses === "round" && (
          <>
            <circle cx="26.5" cy="31" r="4.4" fill="rgba(255,255,255,0.3)" stroke={INK} strokeWidth="1.2" />
            <circle cx="37.5" cy="31" r="4.4" fill="rgba(255,255,255,0.3)" stroke={INK} strokeWidth="1.2" />
            <path d="M30.9 31h2.2" stroke={INK} strokeWidth="1.2" />
          </>
        )}
        {glasses === "square" && (
          <>
            <rect x="22" y="27.4" width="9" height="7.2" rx="2" fill="rgba(255,255,255,0.3)" stroke={INK} strokeWidth="1.2" />
            <rect x="33" y="27.4" width="9" height="7.2" rx="2" fill="rgba(255,255,255,0.3)" stroke={INK} strokeWidth="1.2" />
            <path d="M31 31h2" stroke={INK} strokeWidth="1.2" />
          </>
        )}
        {glasses === "heart" && (
          <>
            <path d={heart(26.5, 31, 4)} fill="rgba(246,166,200,0.45)" stroke="#e07aa8" strokeWidth="1.1" />
            <path d={heart(37.5, 31, 4)} fill="rgba(246,166,200,0.45)" stroke="#e07aa8" strokeWidth="1.1" />
            <path d="M31 30.4h2" stroke="#e07aa8" strokeWidth="1.1" />
          </>
        )}
        {glasses === "star" && (
          <>
            <path d={star(26.5, 31, 5.2)} fill="rgba(255,224,138,0.5)" stroke="#e8b84a" strokeWidth="1" strokeLinejoin="round" />
            <path d={star(37.5, 31, 5.2)} fill="rgba(255,224,138,0.5)" stroke="#e8b84a" strokeWidth="1" strokeLinejoin="round" />
          </>
        )}
        {glasses === "sunnies" && (
          <>
            <path d="M21.5 28h10v3.5a4.5 4.5 0 0 1-10 0Z M32.5 28h10v3.5a4.5 4.5 0 0 1-10 0Z" fill="#c9b8f0" stroke={INK} strokeWidth="1" />
            <path d="M23.5 29.4l2.6 0" stroke={WHITE} strokeWidth="1" strokeLinecap="round" />
            <path d="M34.5 29.4l2.6 0" stroke={WHITE} strokeWidth="1" strokeLinecap="round" />
          </>
        )}

        {/* cheeks */}
        {cheeks === "blush" && <><circle cx="23" cy="36" r="2.3" fill="#f6a6c8" opacity="0.6" /><circle cx="41" cy="36" r="2.3" fill="#f6a6c8" opacity="0.6" /></>}
        {cheeks === "peach" && <><ellipse cx="23" cy="36" rx="2.8" ry="2" fill="#ffbfa3" opacity="0.7" /><ellipse cx="41" cy="36" rx="2.8" ry="2" fill="#ffbfa3" opacity="0.7" /></>}
        {cheeks === "freckles" && [[22, 35.4], [24, 36.4], [22.6, 37.4], [42, 35.4], [40, 36.4], [41.4, 37.4]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.55" fill="#b07a55" opacity="0.8" />)}
        {cheeks === "hearts" && <><path d={heart(23, 36, 1.6)} fill="#f6a6c8" /><path d={heart(41, 36, 1.6)} fill="#f6a6c8" /></>}
        {cheeks === "sparkles" && <><path d={sparkle(22.5, 36, 1.8)} fill={WHITE} /><path d={sparkle(41.5, 36, 1.8)} fill={WHITE} /></>}
        {cheeks === "shy" && <path d="M21.5 37l1.2-2M23.3 37l1.2-2M25.1 37l1.2-2M38.9 37l1.2-2M40.7 37l1.2-2M42.5 37l1.2-2" stroke="#f08db6" strokeWidth="0.9" strokeLinecap="round" />}

        {/* mouth */}
        {mouth === "smile" && <path d="M28 38q4 3.5 8 0" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />}
        {mouth === "grin" && <path d="M27.5 37.5h9q-1 5-4.5 5t-4.5-5Z" fill={INK} />}
        {mouth === "small" && <circle cx="32" cy="39" r="1.3" fill={INK} />}
        {mouth === "open" && (
          <>
            <ellipse cx="32" cy="39.4" rx="2" ry="2.4" fill={INK} />
            <ellipse cx="32" cy="40.6" rx="1.2" ry="0.8" fill="#f48fb8" />
          </>
        )}
        {mouth === "tongue" && (
          <>
            <path d="M28 38q4 3.5 8 0" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M31 39.6q1 3 2.4 0Z" fill="#f48fb8" />
          </>
        )}
        {mouth === "cat" && <path d="M28 38.2q2 2 4 0q2 2 4 0" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
        {mouth === "toothy" && (
          <>
            <path d="M27.5 37.5h9q-1 5-4.5 5t-4.5-5Z" fill={INK} />
            <path d="M28.4 37.5h7.2v1.4h-7.2Z" fill={WHITE} />
          </>
        )}
        {mouth === "smirk" && <path d="M29 39.2q4 1.4 7-1.6" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />}
        {mouth === "laugh" && (
          <>
            <path d="M27 37h10q-1 6-5 6t-5-6Z" fill={INK} />
            <ellipse cx="32" cy="41.6" rx="2.2" ry="1.1" fill="#f48fb8" />
          </>
        )}
        {mouth === "wavy" && <path d="M28.5 39q1-1 2 0t2 0 2 0 2 0" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />}

        {/* hats and headwear */}
        {hat === "cap" && (
          <>
            <path d="M17 24c1-8 7-12 15-12s14 4 15 12Z" fill={oc} />
            <path d="M40 22c5 0 10 1 12 3-4 1-8 1-12 0Z" fill={oc} />
            <path d="M17 24c1-8 7-12 15-12s14 4 15 12" fill="none" stroke={SOFT} strokeWidth="1" />
          </>
        )}
        {hat === "beanie" && (
          <>
            <path d="M17 25c0-9 7-14 15-14s15 5 15 14Z" fill={oc} />
            <rect x="16" y="22" width="32" height="5" rx="2.5" fill="rgba(255,255,255,0.6)" />
            <circle cx="32" cy="10" r="3.4" fill={WHITE} />
          </>
        )}
        {hat === "cat" && (
          <>
            <path d="M18 22l2-11 8 6Z M46 22l-2-11-8 6Z" fill={hc} />
            <path d="M20.2 19l1-5.5 3.8 3Z M43.8 19l-1-5.5-3.8 3Z" fill="#fbd5e6" />
          </>
        )}
        {hat === "flowers" && [[18, 23, "#f6a6c8"], [23.5, 17.5, "#c9b8f0"], [32, 15, "#a9cdee"], [40.5, 17.5, "#a8d8c8"], [46, 23, "#f6a6c8"]].map(([x, y, c], i) => flower(Number(x), Number(y), 1.8, String(c), i))}
        {hat === "crown" && (
          <>
            <path d="M22 19l2-9 4 5 4-7 4 7 4-5 2 9Z" fill="#ffe08a" stroke="#e8b84a" strokeWidth="0.8" strokeLinejoin="round" />
            <circle cx="32" cy="15.5" r="1.2" fill="#f6a6c8" />
            <circle cx="26" cy="16.5" r="0.9" fill="#a9cdee" />
            <circle cx="38" cy="16.5" r="0.9" fill="#a8d8c8" />
          </>
        )}
        {hat === "party" && (
          <>
            <path d="M33 1l7 15H26Z" fill={oc} />
            <circle cx="31" cy="9" r="0.9" fill={WHITE} />
            <circle cx="34.5" cy="12.5" r="0.9" fill={WHITE} />
            <circle cx="33" cy="1.5" r="2" fill="#ffe08a" />
          </>
        )}
        {hat === "bow" && (
          <>
            <path d="M42 16l-7-5v10Z M42 16l7-5v10Z" fill="#f6a6c8" />
            <circle cx="42" cy="16" r="1.8" fill="#f08db6" />
          </>
        )}
        {hat === "headband" && (
          <>
            <path d="M18 24c2-7 7-11 14-11s12 4 14 11" fill="none" stroke={oc} strokeWidth="3.4" strokeLinecap="round" />
            {flower(23, 17.5, 1.7, "#f6a6c8")}
          </>
        )}
        {hat === "grad" && (
          <>
            <path d="M22 17v5c3 2 7 3 10 3s7-1 10-3v-5Z" fill="#4a5568" />
            <path d="M14 15l18-6 18 6-18 6Z" fill="#5a6678" />
            <path d="M32 15l13 1.4v6" fill="none" stroke="#ffe08a" strokeWidth="1" strokeLinecap="round" />
            <circle cx="45" cy="23" r="1.2" fill="#ffe08a" />
          </>
        )}

        {/* fun extras */}
        {extra === "star" && <path d={star(46, 18, 4.4)} fill="#ffe08a" stroke="#e8b84a" strokeWidth="0.8" strokeLinejoin="round" />}
        {extra === "headphones" && (
          <>
            <path d="M16 31c0-11 7-18 16-18s16 7 16 18" fill="none" stroke="#c9b8f0" strokeWidth="2.6" />
            <rect x="12" y="28" width="6" height="10" rx="3" fill="#f6a6c8" />
            <rect x="46" y="28" width="6" height="10" rx="3" fill="#f6a6c8" />
          </>
        )}
        {extra === "sparkles" && <><path d={sparkle(11, 18, 3.4)} fill={WHITE} /><path d={sparkle(53, 22, 2.8)} fill={WHITE} /><path d={sparkle(50, 10, 2)} fill="#ffe08a" /></>}
        {extra === "heart" && <path d={heart(51, 14, 3.4)} fill="#f6a6c8" />}
        {extra === "butterfly" && (
          <>
            <ellipse cx="42" cy="15" rx="3" ry="2.2" fill="#c9b8f0" transform="rotate(-25 42 15)" />
            <ellipse cx="47" cy="15" rx="3" ry="2.2" fill="#c9b8f0" transform="rotate(25 47 15)" />
            <ellipse cx="42.6" cy="18.4" rx="2" ry="1.5" fill="#f6a6c8" />
            <ellipse cx="46.4" cy="18.4" rx="2" ry="1.5" fill="#f6a6c8" />
            <path d="M44.5 13.5v6" stroke={INK} strokeWidth="0.8" strokeLinecap="round" />
          </>
        )}
        {extra === "notes" && (
          <>
            <path d="M50 18v-7l5-1.5v7" fill="none" stroke="#a78bdb" strokeWidth="1" />
            <ellipse cx="48.8" cy="18" rx="1.6" ry="1.2" fill="#a78bdb" />
            <ellipse cx="53.8" cy="16.5" rx="1.6" ry="1.2" fill="#a78bdb" />
            <path d="M12 24v-6" stroke="#f08db6" strokeWidth="1" />
            <ellipse cx="10.8" cy="24" rx="1.6" ry="1.2" fill="#f08db6" />
          </>
        )}
        {extra === "pencil" && (
          <g transform="rotate(-35 48 26)">
            <rect x="46" y="16" width="3.2" height="16" rx="1" fill="#ffe08a" />
            <rect x="46" y="14.5" width="3.2" height="2.4" rx="1" fill="#f6a6c8" />
            <path d="M46 32h3.2l-1.6 3Z" fill="#f6d3b5" />
          </g>
        )}
        {extra === "book" && (
          <>
            <rect x="23" y="53" width="18" height="11" rx="1.5" fill="#a9cdee" />
            <path d="M32 53v11" stroke={WHITE} strokeWidth="1" />
            <path d={heart(36.5, 57.5, 1.4)} fill={WHITE} />
          </>
        )}
        {extra === "balloon" && (
          <>
            <path d="M54 22q-2 9-4 18" fill="none" stroke={INK} strokeWidth="0.6" opacity="0.6" />
            <ellipse cx="54" cy="15" rx="5.2" ry="6.4" fill="#f6a6c8" />
            <ellipse cx="52.4" cy="12.6" rx="1.2" ry="1.8" fill="rgba(255,255,255,0.6)" />
          </>
        )}
        {extra === "bubbletea" && (
          <>
            <path d="M46 51h10l-1.4 12h-7.2Z" fill="#f6efe6" />
            <path d="M46.6 56h8.8l-.7 7h-7.4Z" fill="#e8c9a8" />
            {[[49, 61], [51.5, 60], [53, 61.6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.9" fill={INK} />)}
            <rect x="45.5" y="49.5" width="11" height="2.2" rx="1.1" fill="#f6a6c8" />
            <path d="M52 49.5l2-6" stroke="#c9b8f0" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}
        {extra === "kitten" && (
          <>
            <path d="M6 52l1-6 4 3Z M18 52l-1-6-4 3Z" fill="#f4d9c6" />
            <circle cx="12" cy="55" r="6.2" fill="#f4d9c6" />
            <circle cx="10" cy="54.4" r="0.8" fill={INK} />
            <circle cx="14" cy="54.4" r="0.8" fill={INK} />
            <path d="M11 56.6q1 1 2 0" fill="none" stroke={INK} strokeWidth="0.6" strokeLinecap="round" />
            <circle cx="8.6" cy="56.6" r="1" fill="#f6a6c8" opacity="0.6" />
            <circle cx="15.4" cy="56.6" r="1" fill="#f6a6c8" opacity="0.6" />
          </>
        )}
        {extra === "sprout" && (
          <>
            <path d="M32 16v-6" stroke="#7fbf8e" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M32 11c-1-3-4-4-6-3 1 3 4 4 6 3Z" fill="#a8d8a8" />
            <path d="M32 10c1-3 4-4 6-3-1 3-4 4-6 3Z" fill="#a8d8a8" />
          </>
        )}
        {extra === "rainbow" && [["#f6a6c8", 8], ["#ffe08a", 6.2], ["#a8d8c8", 4.4]].map(([c, r]) => (
          <path key={String(c)} d={`M${51 - Number(r)} 18a${r} ${r} 0 0 1 ${Number(r) * 2} 0`} fill="none" stroke={String(c)} strokeWidth="1.8" strokeLinecap="round" />
        ))}
      </g>
    </svg>
  );
}
