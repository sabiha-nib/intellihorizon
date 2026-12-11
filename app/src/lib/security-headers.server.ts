/**
 * Security headers applied to every Worker response. Import in app/src/server.ts
 * and wrap the final response: `return applySecurityHeaders(response)`.
 */
/**
 * The stricter policy (G23), sent as Content-Security-Policy-Report-Only so it is measured in real browsers before it
 * can block anything: scripts only with this response's nonce (and what they load, via strict-dynamic), no plugins.
 * Styles keep 'unsafe-inline' because React style attributes need it. The enforced policy above is unchanged.
 */
export function strictPolicy(nonce: string): string {
  return (
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'self'; ` +
    "object-src 'none'; worker-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; " +
    "img-src 'self' data: blob: https:; media-src 'self' https:; connect-src 'self' https:; default-src 'self'"
  );
}

export function newNonce(): string {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_");
}

export function applySecurityHeaders(response: Response, nonce?: string): Response {
  const headers = new Headers(response.headers);
  // Framing: the app is served directly (Vercel), so it refuses to be embedded by other sites (clickjacking).
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline'; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' data: https://fonts.gstatic.com; " +
      "img-src 'self' data: blob: https:; media-src 'self' https:; " +
      "connect-src 'self' https:; " +
      "base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  );
  if (nonce && (headers.get('content-type') ?? '').includes('text/html')) {
    // CSP_STRICT=enforce makes the strict nonce policy the enforced one (owner switch, after Report-Only shows no
    // violations in production). Otherwise it is only reported, and the long-standing policy above stays enforced.
    const enforce = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CSP_STRICT === 'enforce';
    if (enforce) headers.set('Content-Security-Policy', strictPolicy(nonce));
    else headers.set('Content-Security-Policy-Report-Only', strictPolicy(nonce));
  }
  headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Microphone is allowed for this site only, for speaking a question to the tutor (browser speech recognition).
  headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  headers.set('X-XSS-Protection', '0');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
