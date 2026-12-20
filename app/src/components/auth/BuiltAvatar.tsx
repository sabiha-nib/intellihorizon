// Renders a built avatar: a round face on a coloured circle with a chosen hairstyle, eyes, mouth and accessory.
// Drawn for IntelliHorizon; every shape here is original.
import { AVATAR_PARTS, type Built } from "../../lib/auth/avatar-builder";

const INK = "#191d23";

export function BuiltAvatar({ b, size }: { b: Built; size: number }) {
  const bg = AVATAR_PARTS.bg[b.bg];
  const skin = AVATAR_PARTS.skin[b.skin];
  const hc = AVATAR_PARTS.hairColor[b.hairColor];
  const hair = AVATAR_PARTS.hair[b.hair];
  const eyes = AVATAR_PARTS.eyes[b.eyes];
  const mouth = AVATAR_PARTS.mouth[b.mouth];
  const extra = AVATAR_PARTS.extra[b.extra];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" data-built-avatar="">
      <circle cx="32" cy="32" r="32" fill={bg} />
      {/* back hair (behind the head) */}
      {hair === "long" && <path d="M14 30c0-12 8-19 18-19s18 7 18 19v22H14Z" fill={hc} />}
      {hair === "scarf" && <path d="M11 33c0-14 9-22 21-22s21 8 21 22v20c-6 6-14 9-21 9s-15-3-21-9Z" fill="#57707a" />}
      {/* shoulders */}
      <path d="M12 64c2-10 10-15 20-15s18 5 20 15Z" fill={hair === "scarf" ? "#57707a" : INK} />
      {/* neck and head */}
      <rect x="27" y="40" width="10" height="10" rx="4" fill={skin} />
      <ellipse cx="32" cy="31" rx="14" ry="15" fill={skin} />
      <ellipse cx="18.5" cy="32" rx="2.6" ry="3.4" fill={skin} />
      <ellipse cx="45.5" cy="32" rx="2.6" ry="3.4" fill={skin} />
      {/* front hair */}
      {hair === "short" && <path d="M18 27c0-9 6-13 14-13s14 4 14 13c-4-4-9-5-14-5s-10 1-14 5Z" fill={hc} />}
      {hair === "long" && <path d="M18 29c1-10 7-14 14-14s13 4 14 14c-5-5-9-7-14-7-3 3-9 6-14 7Z" fill={hc} />}
      {hair === "bun" && (
        <>
          <circle cx="32" cy="12" r="6" fill={hc} />
          <path d="M18 28c0-9 6-13 14-13s14 4 14 13c-3-3-8-6-14-6s-11 3-14 6Z" fill={hc} />
        </>
      )}
      {hair === "curly" && <path d="M17 29c-2-5 1-9 4-10 0-4 4-6 7-5 2-3 6-3 8 0 3-1 7 1 7 5 3 1 6 5 4 10-2-2-4-3-6-2-2-3-5-3-7-1-2-2-5-2-7 0-2-1-5-1-7 1-1-1-2 0-3 2Z" fill={hc} />}
      {hair === "scarf" && <path d="M17 31c0-11 7-17 15-17s15 6 15 17c-3-6-8-9-15-9s-12 3-15 9Z" fill="#7b919c" />}
      {/* eyes */}
      {eyes === "round" && (
        <>
          <circle cx="26.5" cy="31" r="2.2" fill={INK} />
          <circle cx="37.5" cy="31" r="2.2" fill={INK} />
          <circle cx="27.2" cy="30.3" r="0.7" fill="#fce7f3" />
          <circle cx="38.2" cy="30.3" r="0.7" fill="#fce7f3" />
        </>
      )}
      {eyes === "happy" && <path d="M24 32q2.5-3 5 0M35 32q2.5-3 5 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />}
      {eyes === "wink" && (
        <>
          <circle cx="26.5" cy="31" r="2.2" fill={INK} />
          <path d="M35 31.5h5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {eyes === "glasses" && (
        <>
          <circle cx="26.5" cy="31" r="4.2" fill="#fce7f3" fillOpacity="0.4" stroke={INK} strokeWidth="1.6" />
          <circle cx="37.5" cy="31" r="4.2" fill="#fce7f3" fillOpacity="0.4" stroke={INK} strokeWidth="1.6" />
          <path d="M30.7 31h2.6" stroke={INK} strokeWidth="1.6" />
          <circle cx="26.5" cy="31" r="1.5" fill={INK} />
          <circle cx="37.5" cy="31" r="1.5" fill={INK} />
        </>
      )}
      {/* cheeks */}
      <circle cx="23" cy="36" r="2.2" fill="#f9a8d4" opacity="0.6" />
      <circle cx="41" cy="36" r="2.2" fill="#f9a8d4" opacity="0.6" />
      {/* mouth */}
      {mouth === "smile" && <path d="M28 38q4 3.5 8 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />}
      {mouth === "grin" && <path d="M27.5 37.5h9q-1 5-4.5 5t-4.5-5Z" fill={INK} />}
      {mouth === "small" && <circle cx="32" cy="39" r="1.4" fill={INK} />}
      {/* accessory */}
      {extra === "star" && <path d="M44 17l1.6 3.6 3.9.4-2.9 2.6.8 3.8-3.4-2-3.4 2 .8-3.8-2.9-2.6 3.9-.4Z" fill="#ffc94d" stroke={INK} strokeWidth="1" strokeLinejoin="round" />}
      {extra === "cap" && (
        <>
          <path d="M17 24c1-8 7-12 15-12s14 4 15 12Z" fill="#6cb4ff" stroke={INK} strokeWidth="1.2" />
          <path d="M40 22c5 0 10 1 12 3-4 1-8 1-12 0Z" fill="#6cb4ff" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </>
      )}
      {extra === "headphones" && (
        <>
          <path d="M16 31c0-11 7-18 16-18s16 7 16 18" fill="none" stroke={INK} strokeWidth="2.6" />
          <rect x="12" y="28" width="6" height="10" rx="3" fill="#ff8b6b" stroke={INK} strokeWidth="1.2" />
          <rect x="46" y="28" width="6" height="10" rx="3" fill="#ff8b6b" stroke={INK} strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}
