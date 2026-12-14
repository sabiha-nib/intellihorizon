// MCP servers: the JSON-RPC protocol layer, the catalog, and that every catalogued tool has an implementation.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { DEFAULT_SECTIONS } from "../src/lib/docs/defaults";
import { liveMarkdown } from "../src/lib/docs/export";
import type { LiveData } from "../src/lib/docs/types";
import { MCP_PROTOCOL_VERSIONS, MCP_SERVERS, mcpEndpoint } from "../src/lib/mcp/catalog";
import { handleBody, handleMessage, inputSchema, negotiate, ToolError, type McpServer, type RpcReply } from "../src/lib/mcp/protocol";

type Ctx = { calls: string[] };
const echo: McpServer<Ctx> = {
  name: "test", title: "Test", version: "1.0.0", instructions: "Use echo.",
  tools: [
    { name: "echo", title: "Echo", description: "Echoes", input: z.object({ word: z.string().min(1).max(10), times: z.number().int().min(1).max(3).default(1) }), run: (async (a: { word: string; times: number }, ctx: Ctx) => { ctx.calls.push(a.word); return { said: a.word.repeat(a.times) }; }) as never },
    { name: "refuse", title: "Refuse", description: "Fails politely", input: z.object({}), run: (async () => { throw new ToolError("Not that one."); }) as never },
    { name: "crash", title: "Crash", description: "Fails badly", input: z.object({}), run: (async () => { throw new Error("secret detail"); }) as never },
  ],
};
const call = (msg: unknown, ctx: Ctx = { calls: [] }) => handleMessage(echo, msg, ctx) as Promise<RpcReply>;

describe("MCP protocol", () => {
  test("initialize negotiates the protocol version and advertises tools only", async () => {
    const r = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "0" } } });
    const res = r.result as { protocolVersion: string; capabilities: Record<string, unknown>; serverInfo: { name: string } };
    expect(res.protocolVersion).toBe("2025-03-26");
    expect(Object.keys(res.capabilities)).toEqual(["tools"]);
    expect(res.serverInfo.name).toBe("intellihorizon-test");
    expect(negotiate("1999-01-01")).toBe(MCP_PROTOCOL_VERSIONS[0]);
  });

  test("notifications and client responses get no reply", async () => {
    expect(await handleMessage(echo, { jsonrpc: "2.0", method: "notifications/initialized" }, { calls: [] })).toBeNull();
    expect(await handleMessage(echo, { jsonrpc: "2.0", id: 5, result: {} }, { calls: [] })).toBeNull();
  });

  test("tools/list gives object input schemas and read-only annotations", async () => {
    const r = await call({ jsonrpc: "2.0", id: "a", method: "tools/list" });
    const tools = (r.result as { tools: { name: string; inputSchema: Record<string, unknown>; annotations: { readOnlyHint: boolean } }[] }).tools;
    expect(tools.map((t) => t.name)).toEqual(["echo", "refuse", "crash"]);
    expect(tools[0].inputSchema.type).toBe("object");
    expect(tools[0].inputSchema.$schema).toBeUndefined();
    expect((tools[0].inputSchema.properties as Record<string, unknown>).word).toBeDefined();
    expect(tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  });

  test("tools/call validates arguments, applies defaults and returns text plus structured content", async () => {
    const ctx = { calls: [] as string[] };
    const ok = await call({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "echo", arguments: { word: "hi", times: 2 } } }, ctx);
    expect((ok.result as { structuredContent: unknown }).structuredContent).toEqual({ said: "hihi" });
    expect(JSON.parse((ok.result as { content: { text: string }[] }).content[0].text)).toEqual({ said: "hihi" });
    const bad = await call({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "echo", arguments: { word: "" } } }, ctx);
    expect((bad.result as { isError: boolean }).isError).toBe(true);
    expect(ctx.calls).toEqual(["hi"]);
  });

  test("tool errors: a ToolError message is shown, any other error is hidden", async () => {
    const r1 = await call({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "refuse" } });
    expect((r1.result as { content: { text: string }[] }).content[0].text).toBe("Not that one.");
    const orig = console.error; console.error = () => {};
    const r2 = await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "crash" } });
    console.error = orig;
    expect(JSON.stringify(r2)).not.toContain("secret detail");
    expect((r2.result as { isError: boolean }).isError).toBe(true);
  });

  test("unknown tool, unknown method and malformed messages are JSON-RPC errors", async () => {
    expect((await call({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "nope" } })).error?.code).toBe(-32602);
    expect((await call({ jsonrpc: "2.0", id: 7, method: "resources/list" })).error?.code).toBe(-32601);
    expect((await call({ id: 8, method: "ping" })).error?.code).toBe(-32600);
    expect((await call([1])).error?.code).toBe(-32600);
    expect((await call({ jsonrpc: "2.0", id: 9, method: "ping" })).result).toEqual({});
  });

  test("bodies: parse errors, batches and notification-only batches", async () => {
    const ctx = { calls: [] as string[] };
    expect(((await handleBody(echo, "{oops", ctx)) as RpcReply).error?.code).toBe(-32700);
    const batch = (await handleBody(echo, JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }]), ctx)) as RpcReply[];
    expect(batch).toHaveLength(1);
    expect(await handleBody(echo, JSON.stringify([{ jsonrpc: "2.0", method: "notifications/initialized" }]), ctx)).toBeNull();
    expect(((await handleBody(echo, "[]", ctx)) as RpcReply).error?.code).toBe(-32600);
  });

  test("inputSchema marks required fields", () => {
    const s = inputSchema(z.object({ a: z.string(), b: z.number().optional() }));
    expect(s.required).toEqual(["a"]);
  });
});

describe("MCP catalog", () => {
  test("five servers with unique names and tools", () => {
    expect(MCP_SERVERS).toHaveLength(5);
    expect(new Set(MCP_SERVERS.map((s) => s.name)).size).toBe(5);
    for (const s of MCP_SERVERS) {
      expect(s.tools.length).toBeGreaterThan(0);
      expect(new Set(s.tools.map((t) => t.name)).size).toBe(s.tools.length);
      for (const t of s.tools) expect(t.name).toMatch(/^[a-z][a-z_]*$/);
    }
    expect(mcpEndpoint("https://x.example/", "docs")).toBe("https://x.example/api/mcp/docs");
  });

  test("every catalogued tool is implemented in servers.server.ts", () => {
    const src = readFileSync(join(import.meta.dir, "../src/lib/mcp/servers.server.ts"), "utf8");
    for (const s of MCP_SERVERS) {
      expect(src).toContain(`server("${s.name}"`);
      for (const t of s.tools) expect(src).toContain(`tool("${s.name}", "${t.name}"`);
    }
  });

  test("servers never select textbook passage text or account tables", () => {
    const src = readFileSync(join(import.meta.dir, "../src/lib/mcp/servers.server.ts"), "utf8");
    expect(src).not.toMatch(/FROM\s+passages|JOIN\s+passages/i);
    expect(src).not.toMatch(/\b(users|sessions|attempts|tutor_messages|profiles|learners)\b\s+(?:\w+\s+)?(?:WHERE|JOIN|ON)/i);
  });

  test("/docs has an MCP section and the live block exports as a table", () => {
    const sec = DEFAULT_SECTIONS.find((x) => x.id === "mcp");
    expect(sec?.part).toBe("tech");
    expect(sec?.body).toContain("::: live mcp");
    const md = liveMarkdown("mcp", {} as LiveData, { teamName: "", team: [], sections: [] }, "https://ih.example");
    expect(md).toContain("https://ih.example/api/mcp/curriculum");
    expect(md.split("\n")).toHaveLength(2 + MCP_SERVERS.length);
  });
});
