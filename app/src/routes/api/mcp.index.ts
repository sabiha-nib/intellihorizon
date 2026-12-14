import { createFileRoute } from "@tanstack/react-router";

import { MCP_PROTOCOL_VERSIONS, MCP_SERVERS, mcpEndpoint } from "../../lib/mcp/catalog";
import { CORS, mcpOptions } from "../../lib/mcp/http.server";

// Discovery: the list of IntelliHorizon's MCP servers with their endpoints and tools.
export const Route = createFileRoute("/api/mcp/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        return Response.json(
          {
            transport: "streamable-http",
            protocolVersions: MCP_PROTOCOL_VERSIONS,
            auth: "none (public, read-only)",
            servers: MCP_SERVERS.map((s) => ({ name: s.name, title: s.title, description: s.description, url: mcpEndpoint(origin, s.name), tools: s.tools.map((t) => ({ name: t.name, description: t.description })) })),
          },
          { headers: { "cache-control": "public, max-age=300", ...CORS } },
        );
      },
      OPTIONS: async () => mcpOptions(),
    },
  },
});
