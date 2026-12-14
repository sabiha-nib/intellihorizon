// Visibility and scheduling for the public /docs page. Pure: no database, no clock of its own, so it is fully tested.
// Times are stored as UTC ISO strings. The admin enters them in Bangladesh time (Asia/Dhaka, UTC+6 all year, no DST).

export type DocsMode = "window" | "duration" | "always";

export type DocsConfig = {
  /** Master switch. Off means closed whatever the schedule says. */
  enabled: boolean;
  mode: DocsMode;
  /** UTC ISO. Used by "window" and "duration". */
  start: string;
  /** UTC ISO. Used by "window". */
  end: string;
  /** Used by "duration": open from start for this many hours. */
  durationHours: number;
  updatedAt: string | null;
  updatedBy: string | null;
};

export const DHAKA_OFFSET_MIN = 6 * 60;

/** "2027-06-10T00:00" in Dhaka time → UTC ISO. Returns null for anything that is not a real local date-time. */
export function dhakaLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "0"].map(Number);
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - DHAKA_OFFSET_MIN * 60_000;
  const back = new Date(ms + DHAKA_OFFSET_MIN * 60_000);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59 || s > 59) return null;
  return new Date(ms).toISOString();
}

/** UTC ISO → "2027-06-10T00:00" in Dhaka time, for a datetime-local input. */
export function isoToDhakaLocal(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return new Date(t + DHAKA_OFFSET_MIN * 60_000).toISOString().slice(0, 16);
}

/** Human label in Dhaka time, e.g. "10 Jun 2027, 00:00 (Dhaka)". */
export function dhakaLabel(iso: string | null): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "—";
  const d = new Date(t + DHAKA_OFFSET_MIN * 60_000);
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${mon} ${d.getUTCFullYear()}, ${hh}:${mm} (Dhaka)`;
}

/** The brief's default: public from 10 June 00:00 to 14 June 23:59, Dhaka time, of the next June that has not ended. */
export function defaultConfig(now: Date = new Date()): DocsConfig {
  let year = now.getUTCFullYear();
  const endOf = (y: number) => dhakaLocalToIso(`${y}-06-14T23:59:59`)!;
  if (Date.parse(endOf(year)) < now.getTime()) year += 1;
  return { enabled: true, mode: "window", start: dhakaLocalToIso(`${year}-06-10T00:00`)!, end: endOf(year), durationHours: 120, updatedAt: null, updatedBy: null };
}

export type Availability =
  | { open: true; reason: "always" | "in_window"; closesAt: string | null }
  | { open: false; reason: "disabled" | "not_yet" | "ended" | "invalid"; opensAt: string | null; closedAt: string | null };

export function windowOf(c: DocsConfig): { start: string; end: string } | null {
  const s = Date.parse(c.start);
  if (!Number.isFinite(s)) return null;
  if (c.mode === "duration") {
    if (!(c.durationHours > 0)) return null;
    return { start: c.start, end: new Date(s + c.durationHours * 3_600_000).toISOString() };
  }
  const e = Date.parse(c.end);
  if (!Number.isFinite(e) || e <= s) return null;
  return { start: c.start, end: c.end };
}

export function availability(c: DocsConfig, now: Date): Availability {
  if (!c.enabled) return { open: false, reason: "disabled", opensAt: null, closedAt: null };
  if (c.mode === "always") return { open: true, reason: "always", closesAt: null };
  const w = windowOf(c);
  if (!w) return { open: false, reason: "invalid", opensAt: null, closedAt: null };
  const t = now.getTime();
  if (t < Date.parse(w.start)) return { open: false, reason: "not_yet", opensAt: w.start, closedAt: null };
  if (t > Date.parse(w.end)) return { open: false, reason: "ended", opensAt: null, closedAt: w.end };
  return { open: true, reason: "in_window", closesAt: w.end };
}

/** Validates an admin-submitted config. Returns an error code or null. */
export function checkConfig(c: DocsConfig): string | null {
  if (c.mode === "always") return null;
  if (!Number.isFinite(Date.parse(c.start))) return "start_invalid";
  if (c.mode === "duration") return c.durationHours > 0 && c.durationHours <= 24 * 366 ? null : "duration_invalid";
  if (!Number.isFinite(Date.parse(c.end))) return "end_invalid";
  return Date.parse(c.end) > Date.parse(c.start) ? null : "end_before_start";
}
