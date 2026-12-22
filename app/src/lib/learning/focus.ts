/** Candy Focus Timer: study for a set time with Jolly. Kept on this device; it gives no XP (XP comes from learning). */
export const FOCUS_MINUTES = [10, 15, 25] as const;
export const focusDone = (startedAt: number, minutes: number, now = Date.now()) => now - startedAt >= minutes * 60_000;
export const remaining = (startedAt: number, minutes: number, now = Date.now()) => Math.max(0, minutes * 60_000 - (now - startedAt));

const KEY = (uid: string) => `ih-focus-v1:${uid}`;
export type FocusLog = { sessions: number; minutes: number; today: number; day: string };

export function readFocus(uid: string, day: string): FocusLog {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) ?? "null") as FocusLog | null;
    if (!v) return { sessions: 0, minutes: 0, today: 0, day };
    return v.day === day ? v : { ...v, today: 0, day };
  } catch {
    return { sessions: 0, minutes: 0, today: 0, day };
  }
}
export function logFocus(uid: string, day: string, minutes: number): FocusLog {
  const v = readFocus(uid, day);
  const next = { sessions: v.sessions + 1, minutes: v.minutes + minutes, today: v.today + 1, day };
  try {
    localStorage.setItem(KEY(uid), JSON.stringify(next));
  } catch {
    /* storage blocked */
  }
  return next;
}
