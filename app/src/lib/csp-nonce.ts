import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

/** Internal header carrying this request's CSP nonce from src/server.ts to the router (set there; any incoming copy is dropped). */
export const CSP_NONCE_HEADER = "x-ih-csp-nonce";

/** The per-request nonce on the server, so every script the router renders carries it; nothing on the client. */
export const cspNonce = createIsomorphicFn()
  .server((): string | undefined => {
    const n = getRequestHeader(CSP_NONCE_HEADER);
    return n && /^[A-Za-z0-9+/=_-]{16,64}$/.test(n) ? n : undefined;
  })
  .client((): string | undefined => undefined);
