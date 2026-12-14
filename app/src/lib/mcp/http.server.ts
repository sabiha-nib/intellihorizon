// HTTP side of the MCP servers (Streamable HTTP, stateless JSON). Shared by the route files.
import { rateLimit } from "../auth/session.server";
import { bindings } from "../bindings.server";
import { sha256Hex } from "../auth/crypto.server";
import { handleBody } from "./protocol";
import { serverByName } from "./servers.server";

const MAX_BODY = 64 * 1024;
// Public, read-only and cookie-free, so any origin may call it (browser-based MCP inspectors included).
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Max-Age": "86400",
};
const jsonHeaders = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS };

export async function clientBucket(request: Request): Promise<string> {
  const h = request.headers;
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("cf-connecting-ip") ?? "local";
  return (await sha256Hex(`mcp:${ip}`)).slice(0, 24);
}

const rpcError = (code: number, message: string, status: number) =>
  new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code, message } }), { status, headers: jsonHeaders });

export async function mcpPost(request: Request, name: string): Promise<Response> {
  const server = serverByName(name);
  if (!server) return rpcError(-32601, `No MCP server named "${name}"`, 404);
  const { DB } = bindings();
  if (!DB) return rpcError(-32603, "The service is not available right now", 503);
  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) return rpcError(-32600, "Request too large", 413);
  if (!(await rateLimit(`mcp:${await clientBucket(request)}`, 300, 600))) return rpcError(-32000, "Too many requests; try again in a few minutes", 429);
  const body = await request.text();
  if (body.length > MAX_BODY) return rpcError(-32600, "Request too large", 413);
  const origin = new URL(request.url).origin;
  const out = await handleBody(server, body, { DB, origin });
  if (out === null) return new Response(null, { status: 202, headers: CORS });
  return new Response(JSON.stringify(out), { status: 200, headers: jsonHeaders });
}

/** GET on an endpoint: this server offers no event stream (stateless), so 405 as the transport spec says. */
export const mcpNoStream = () => new Response(JSON.stringify({ error: "This MCP endpoint takes JSON-RPC over POST. It has no event stream." }), { status: 405, headers: { ...jsonHeaders, Allow: "POST, OPTIONS" } });
export const mcpOptions = () => new Response(null, { status: 204, headers: CORS });
