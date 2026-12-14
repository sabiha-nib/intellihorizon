import { createFileRoute } from "@tanstack/react-router";

import { mcpNoStream, mcpOptions, mcpPost } from "../../lib/mcp/http.server";

// One of the five public, read-only MCP servers (see src/lib/mcp/catalog.ts). Streamable HTTP, stateless JSON.
export const Route = createFileRoute("/api/mcp/$server")({
  server: {
    handlers: {
      POST: async ({ request, params }) => mcpPost(request, params.server),
      GET: async () => mcpNoStream(),
      OPTIONS: async () => mcpOptions(),
    },
  },
});
