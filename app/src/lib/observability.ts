// Error monitoring helpers shared by server and client code: redaction and fingerprints. Pure and unit-tested.
// Nothing a student wrote, and no email, phone number, token or id, is ever kept in a log message.

/** Removes personal data and secrets from a log message and caps its length. */
export function redact(input: string, max = 600): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b(?:\+?88)?01[3-9]\d{8}\b/g, "[phone]")
    .replace(/\b(?:sk|pk|gsk|AIza|ghp|xox[bp])[-_A-Za-z0-9]{10,}\b/g, "[secret]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[token]")
    .replace(/(password|token|secret|authorization|cookie)\s*[=:]\s*\S+/gi, "$1=[redacted]")
    // Bangla text in an error message is almost always student or textbook content: drop it.
    .replace(/[ঀ-৿][ঀ-৿\s]*/g, "[bn-text]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Groups repeats of the same error: digits and ids don't make a new error. FNV-1a, 16 hex characters. */
export function fingerprint(source: string, message: string): string {
  const norm = `${source}|${message.replace(/\d+/g, "#").replace(/\[(?:id|token|email|phone|secret|bn-text)\]/g, "_")}`.slice(0, 300);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < norm.length; i++) { const c = norm.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export type Level = "error" | "warning" | "info";
export type Source = "client" | "server" | "ai" | "db";
