// Sends uncaught browser errors to the server (redacted there). Installed once from the root component.
import { reportClientError } from "./api/monitor.functions";

let installed = false;
let sent = 0;
export function reportError(kind: "error" | "unhandledrejection" | "boundary", err: unknown) {
  if (typeof window === "undefined" || sent >= 10) return; // at most 10 reports per page load
  sent++;
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err ?? "unknown");
  void reportClientError({ data: { kind, message: message.slice(0, 2000), route: window.location.pathname } }).catch(() => undefined);
}
export function installClientErrorReporting() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => reportError("error", e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => reportError("unhandledrejection", e.reason));
}
