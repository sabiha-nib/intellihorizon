// A small, dependency-free implementation of the Model Context Protocol server side over Streamable HTTP, in its
// stateless form: every POST carries one JSON-RPC message (or a batch) and gets a JSON reply; there is no session and
// no server-sent stream. That is all a read-only tool server needs. Pure: no database, no request objects.
import { z } from "zod";

import { MCP_PROTOCOL_VERSIONS } from "./catalog";

export class ToolError extends Error {}

export type McpTool<C> = {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  run: (args: never, ctx: C) => Promise<unknown>;
};
export type McpServer<C> = { name: string; title: string; version: string; instructions: string; tools: McpTool<C>[] };

type Id = string | number | null;
type RpcMessage = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
export type RpcReply = { jsonrpc: "2.0"; id: Id; result?: unknown; error?: { code: number; message: string } };

export const RPC = { parse: -32700, invalid: -32600, method: -32601, params: -32602, internal: -32603 } as const;

const reply = (id: Id, result: unknown): RpcReply => ({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, message: string): RpcReply => ({ jsonrpc: "2.0", id, error: { code, message } });
const validId = (v: unknown): v is string | number => typeof v === "string" || (typeof v === "number" && Number.isFinite(v));

/** JSON Schema for a tool's input, as MCP clients expect it (an object schema, no $schema key). */
export function inputSchema(input: z.ZodObject): Record<string, unknown> {
  const { $schema: _drop, ...rest } = z.toJSONSchema(input) as Record<string, unknown>;
  return { ...rest, type: "object" };
}

export function negotiate(requested: unknown): string {
  return typeof requested === "string" && (MCP_PROTOCOL_VERSIONS as readonly string[]).includes(requested) ? requested : MCP_PROTOCOL_VERSIONS[0];
}

function text(data: unknown) {
  return typeof data === "string" ? data : JSON.stringify(data, null, 2);
}

async function callTool<C>(server: McpServer<C>, params: unknown, ctx: C, id: Id): Promise<RpcReply> {
  const p = (params ?? {}) as { name?: unknown; arguments?: unknown };
  const tool = server.tools.find((t) => t.name === p.name);
  if (!tool) return fail(id, RPC.params, `Unknown tool: ${String(p.name)}`);
  const parsed = tool.input.safeParse(p.arguments ?? {});
  if (!parsed.success) {
    const why = parsed.error.issues.map((i) => `${i.path.join(".") || "arguments"}: ${i.message}`).join("; ");
    return reply(id, { content: [{ type: "text", text: `Invalid arguments. ${why}` }], isError: true });
  }
  try {
    const data = await tool.run(parsed.data as never, ctx);
    const structured = data !== null && typeof data === "object" && !Array.isArray(data) ? { structuredContent: data } : {};
    return reply(id, { content: [{ type: "text", text: text(data) }], ...structured });
  } catch (e) {
    // A ToolError is a message meant for the caller. Anything else stays on the server.
    const message = e instanceof ToolError ? e.message : "The tool failed on the server. Try again later.";
    if (!(e instanceof ToolError)) console.error(`mcp ${server.name}/${tool.name}`, e);
    return reply(id, { content: [{ type: "text", text: message }], isError: true });
  }
}

/** Handles one JSON-RPC message. Returns null for a notification (nothing to send back). */
export async function handleMessage<C>(server: McpServer<C>, raw: unknown, ctx: C): Promise<RpcReply | null> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(null, RPC.invalid, "Invalid request");
  const m = raw as RpcMessage;
  if (m.jsonrpc !== "2.0") return fail(validId(m.id) ? m.id : null, RPC.invalid, "Invalid request");
  if (typeof m.method !== "string") {
    // A JSON-RPC response from the client (to a request this stateless server never sends): nothing to answer.
    return "result" in m || "error" in m ? null : fail(validId(m.id) ? m.id : null, RPC.invalid, "Invalid request");
  }
  if (m.id === undefined) return null; // notification, e.g. notifications/initialized
  if (!validId(m.id)) return fail(null, RPC.invalid, "Invalid request id");
  const id = m.id;
  switch (m.method) {
    case "initialize":
      return reply(id, {
        protocolVersion: negotiate((m.params as { protocolVersion?: unknown } | undefined)?.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: `intellihorizon-${server.name}`, title: server.title, version: server.version },
        instructions: server.instructions,
      });
    case "ping":
      return reply(id, {});
    case "tools/list":
      return reply(id, {
        tools: server.tools.map((t) => ({
          name: t.name,
          title: t.title,
          description: t.description,
          inputSchema: inputSchema(t.input),
          annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        })),
      });
    case "tools/call":
      return callTool(server, m.params, ctx, id);
    default:
      return fail(id, RPC.method, `Method not found: ${m.method}`);
  }
}

/** Handles a request body: one message or a batch. Returns null when there is nothing to send (HTTP 202). */
export async function handleBody<C>(server: McpServer<C>, body: string, ctx: C): Promise<RpcReply | RpcReply[] | null> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return fail(null, RPC.parse, "Parse error");
  }
  if (Array.isArray(parsed)) {
    if (!parsed.length || parsed.length > 20) return fail(null, RPC.invalid, "A batch holds 1 to 20 messages");
    const out = (await Promise.all(parsed.map((x) => handleMessage(server, x, ctx)))).filter((x): x is RpcReply => x !== null);
    return out.length ? out : null;
  }
  return handleMessage(server, parsed, ctx);
}
