import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { EARN_EVERY, MAX_FREEZES } from "../../lib/learning/freeze";
import { useLearner } from "../../lib/store";

/**
 * Streak freezes in candy ice: the ice-cube freeze (with a sleepy-happy face, like the candy flame), the frozen
 * flame for a day a freeze covered, the slot row, and the "used" / "earned" pop-ups. Rules live in lib/learning/freeze.ts.
 */

/** A candy ice cube. `empty` draws the dashed outline of a free slot. */
export function IceCube({ size = 64, empty = false, label }: { size?: number; empty?: boolean; label?: string }) {
  const id = `ic${size}${empty ? 0 : 1}`;
  if (empty)
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <rect x="9" y="11" width="46" height="44" rx="14" fill="none" stroke="#a9dcff" strokeWidth="3" strokeDasharray="6 5" />
        <path d="M32 26v12M26 32h12" stroke="#a9dcff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="ih-ice">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f3f9ff" />
          <stop offset="0.45" stopColor="#a9dcff" />
          <stop offset="1" stopColor="#5aa7e8" />
        </linearGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dcefff" />
        </linearGradient>
      </defs>
      {/* body, top face and a frosty rim */}
      <rect x="8" y="12" width="48" height="44" rx="14" fill={`url(#${id}f)`} stroke="#ffffff" strokeWidth="3" />
      <path d="M14 20c4-5 32-5 36 0" stroke={`url(#${id}t)`} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M16 30c0-5 2-8 5-10" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
      <circle cx="47" cy="45" r="2.2" fill="#ffffff" opacity="0.8" />
      {/* face */}
      <path d="M24 37q2.5-2.6 5 0M35 37q2.5-2.6 5 0" stroke="#2f6fb8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M29.5 43q2.5 2.4 5 0" stroke="#2f6fb8" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="21.5" cy="42" r="2.6" fill="#ff9ccb" opacity="0.65" />
      <circle cx="42.5" cy="42" r="2.6" fill="#ff9ccb" opacity="0.65" />
    </svg>
  );
}

/** The streak flame, iced over: the day a freeze kept the streak alive. */
export function FrozenFlame({ size = 120 }: { size?: number }) {
  const id = `ff${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dcefff" />
          <stop offset="1" stopColor="#5aa7e8" />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#a9dcff" />
        </linearGradient>
      </defs>
      <path d="M60 8c6 20 30 30 30 58a30 30 0 0 1-60 0c0-12 6-21 12-27 0 12 6 18 12 18 0-18-6-30 6-49z" fill={`url(#${id}o)`} stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 60c6 10 15 14 15 26a15 15 0 0 1-30 0c0-7 4-12 8-16 0 5 2 7 5 7 0-7-2-12 2-17z" fill={`url(#${id}i)`} />
      <path d="M44 44c-3 5-5 10-5 16" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      {/* frost sparkles */}
      <path d="M86 30v10M81 35h10M28 22v8M24 26h8" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
      {/* sleepy face: it's resting, not out */}
      <path d="M49 80q3-3 6 0M65 80q3-3 6 0" stroke="#2f6fb8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M56 89q4 3 8 0" stroke="#2f6fb8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="46" cy="87" r="3.5" fill="#ff9ccb" opacity="0.6" />
      <circle cx="74" cy="87" r="3.5" fill="#ff9ccb" opacity="0.6" />
    </svg>
  );
}

/** The freeze slots: a cube for each freeze held, a dashed slot for each free one. */
export function FreezeSlots({ held, max, size = 56 }: { held: number; max: number; size?: number }) {
  const { tx } = useLearner();
  return (
    <ul className="flex items-center gap-2" data-testid="freeze-slots" data-held={held} aria-label={tx(`${held} of ${max} streak freezes`, `${max}টির মধ্যে ${held}টি ধারা-ফ্রিজ`)}>
      {Array.from({ length: max }, (_, i) => (
        <li key={i} className={`ih-freeze-slot ${i < held ? "is-full" : ""}`}>
          <IceCube size={size} empty={i >= held} />
        </li>
      ))}
    </ul>
  );
}

/* ─────────── Pop-ups ─────────── */

export type FreezeEventLite = { id: string; kind: "used" | "earned"; ref: string; at: string };
export type FreezeMoment = { kind: "used"; days: string[]; streak: number } | { kind: "earned"; count: number; welcome: boolean; held: number };

const KEY = (uid: string) => `ih-freeze-seen-v1:${uid}`;

/**
 * Freeze events this device hasn't shown yet, folded into at most two moments: freezes used (with the days) and
 * freezes earned. Each event shows once per account on this device.
 */
export function takeFreezeMoments(uid: string, events: FreezeEventLite[], streak: number, held: number): FreezeMoment[] {
  try {
    const seen = new Set<string>(JSON.parse(localStorage.getItem(KEY(uid)) ?? "[]"));
    const fresh = events.filter((e) => !seen.has(e.id));
    localStorage.setItem(KEY(uid), JSON.stringify([...seen, ...fresh.map((e) => e.id)].slice(-200)));
    const used = fresh.filter((e) => e.kind === "used").map((e) => e.ref).sort();
    const earned = fresh.filter((e) => e.kind === "earned");
    // In the order they happened: a freeze arrives before it can be used, so "earned" plays first, with the count
    // as it was then (before any of these days used it up).
    const out: FreezeMoment[] = [];
    if (earned.length) out.push({ kind: "earned", count: earned.length, welcome: earned.some((e) => e.ref === "welcome"), held: Math.min(MAX_FREEZES, held + used.length) });
    if (used.length) out.push({ kind: "used", days: used, streak });
    return out;
  } catch {
    return [];
  }
}

export function FreezePop({ moment, onClose }: { moment: FreezeMoment; onClose: () => void }) {
  const { tx, lang } = useLearner();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const host = typeof document !== "undefined" ? (document.querySelector(".ih-app") ?? document.body) : null;
  if (!host) return null;
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  const wd = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", timeZone: "UTC" });
  const used = moment.kind === "used";
  const flakes = ["#ffffff", "#dcefff", "#a9dcff", "#f3f9ff"];
  return createPortal(
    <div className="ih-candy">
      <div className="ih-lu ih-sp ih-fz" role="dialog" aria-modal="true" aria-labelledby="fz-h" data-testid="freeze-pop" data-kind={moment.kind}>
        <div className="ih-lu-card">
          <div className="ih-lu-stage" aria-hidden="true">
            <span className="ih-lu-rays" />
            <span className="ih-lu-new is-only ih-sp-flame">{used ? <FrozenFlame size={140} /> : <IceCube size={130} />}</span>
            {used ? <span className="ih-sp-count ih-fz-count">{N(moment.streak)}</span> : moment.count > 1 && <span className="ih-sp-count ih-fz-count">×{N(moment.count)}</span>}
            {Array.from({ length: 18 }, (_, i) => (
              <i key={i} className="ih-lu-bit ih-fz-flake" style={{ ["--x" as string]: `${(i * 37) % 100}%`, ["--d" as string]: `${(i % 6) * 0.14 + 1}s`, ["--r" as string]: `${(i * 53) % 360}deg`, background: flakes[i % flakes.length] }} />
            ))}
          </div>
          <p className="ih-lu-kicker ih-fz-kicker">{used ? tx("Streak freeze used", "ধারা-ফ্রিজ ব্যবহার হয়েছে") : moment.welcome ? tx("Welcome gift", "স্বাগত উপহার") : tx("Streak freeze earned!", "ধারা-ফ্রিজ পেয়েছ!")}</p>
          <h2 id="fz-h" className="ih-lu-title">
            {used
              ? tx(`Your ${moment.streak}-day streak is safe`, `তোমার ${N(moment.streak)} দিনের ধারা নিরাপদ`)
              : moment.count > 1
                ? tx(`${moment.count} streak freezes`, `${N(moment.count)}টি ধারা-ফ্রিজ`)
                : tx("A streak freeze for you", "তোমার জন্য একটি ধারা-ফ্রিজ")}
          </h2>
          <p className="ih-lu-sub">
            {used
              ? moment.days.length === 1
                ? tx(`You missed ${wd(moment.days[0])}, so a freeze covered it. Learn today to keep the flame going.`, `তুমি ${wd(moment.days[0])} বাদ দিয়েছিলে, তাই একটি ফ্রিজ সেটা ঢেকে দিয়েছে। শিখাটা জ্বালিয়ে রাখতে আজ শেখো।`)
                : tx(`You missed ${moment.days.length} days, so ${moment.days.length} freezes covered them. Learn today to keep the flame going.`, `তুমি ${N(moment.days.length)} দিন বাদ দিয়েছিলে, তাই ${N(moment.days.length)}টি ফ্রিজ সেগুলো ঢেকে দিয়েছে। শিখাটা জ্বালিয়ে রাখতে আজ শেখো।`)
              : tx(
                  `If you miss a day, a freeze covers it automatically and your streak stays. You hold ${moment.held} of ${MAX_FREEZES}. Earn more every ${EARN_EVERY} days of streak.`,
                  `কোনো দিন বাদ পড়লে ফ্রিজ নিজে থেকেই সেটা ঢেকে দেয়, ধারা থেকে যায়। তোমার কাছে আছে ${N(MAX_FREEZES)}টির মধ্যে ${N(moment.held)}টি। ধারার প্রতি ${N(EARN_EVERY)} দিনে আরও পাবে।`,
                )}
          </p>
          <button ref={btn} type="button" className="ih-lu-btn ih-fz-btn" onClick={onClose} data-testid="freeze-pop-close">
            {used ? tx("Phew, thanks", "যাক বাবা, ধন্যবাদ") : tx("Keep it safe", "যত্নে রাখো")}
          </button>
        </div>
      </div>
    </div>,
    host,
  );
}
