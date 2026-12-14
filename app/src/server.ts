import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { applySecurityHeaders, newNonce } from "./lib/security-headers.server";
import { CSP_NONCE_HEADER } from "./lib/csp-nonce";
import { recordEvent } from "./lib/monitor.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response, requestId: string): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  const err = consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`);
  console.error(err);
  await recordEvent({ level: "error", source: "server", message: err instanceof Error ? `${err.name}: ${err.message}` : String(err), route: pathOf(response.url), requestId });
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Correlation id: kept if a trusted-looking one came in, otherwise new; returned on every response.
    const incoming = request.headers.get("x-request-id") ?? "";
    const requestId = /^[A-Za-z0-9-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
    // A fresh nonce per request, passed to the router on an internal header (an incoming copy is never trusted).
    const nonce = newNonce();
    // (Set in place: the Node adapter's request can't be re-constructed. set() replaces any incoming value.)
    let withNonce = true;
    try { request.headers.set(CSP_NONCE_HEADER, nonce); } catch { withNonce = false; }
    try {
      const handler = await getServerEntry();
      const response = await docsStatus(request, await normalizeCatastrophicSsrResponse(await handler.fetch(request, env, ctx), requestId));
      const secured = applySecurityHeaders(response, withNonce ? nonce : undefined);
      // Pages rendered for a signed-in student contain private profile data: never let browsers or the
      // offline cache store them.
      const type = secured.headers.get("content-type") ?? "";
      if (type.includes("text/html") && /(?:^|;\s*)edu_sid=/.test(request.headers.get("cookie") ?? "")) {
        secured.headers.set("Cache-Control", "private, no-store");
      }
      secured.headers.set("X-Request-Id", requestId);
      return secured;
    } catch (error) {
      console.error(error);
      await recordEvent({ level: "error", source: "server", message: error instanceof Error ? `${error.name}: ${error.message}` : String(error), route: pathOf(request.url), requestId });
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8", "X-Request-Id": requestId },
      });
    }
  },
};

// /docs renders a "Not available" page while the admin has it switched off or outside its schedule. The page marks
// that with a meta tag; here it becomes a real 403 so crawlers and link checkers see the page as closed.
const DOCS_CLOSED = '<meta name="ih-http-status" content="403"';
async function docsStatus(request: Request, response: Response): Promise<Response> {
  if (request.method !== "GET" || response.status !== 200 || !/^\/docs\/?$/.test(pathOf(request.url) ?? "")) return response;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  const html = await response.text();
  return new Response(html, { status: html.includes(DOCS_CLOSED) ? 403 : 200, statusText: html.includes(DOCS_CLOSED) ? "Forbidden" : "OK", headers: response.headers });
}

function pathOf(url: string): string | null {
  try { return new URL(url).pathname; } catch { return null; }
}
