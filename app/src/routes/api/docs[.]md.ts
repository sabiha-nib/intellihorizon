import { createFileRoute } from "@tanstack/react-router";

import { bindings } from "../../lib/bindings.server";
import { toMarkdown } from "../../lib/docs/export";
import { liveData } from "../../lib/docs/live.server";
import { availability } from "../../lib/docs/schedule";
import { readConfig, readPublished } from "../../lib/docs/store.server";

// Shareable Markdown export of /docs. It follows the same visibility switch and schedule as the page: 403 when closed.
export const Route = createFileRoute("/api/docs.md")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { DB } = bindings();
        const a = availability(await readConfig(DB), new Date());
        if (!a.open) return new Response("The IntelliHorizon documentation is not available right now.\n", { status: 403, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
        const [doc, live] = await Promise.all([readPublished(DB), liveData()]);
        const url = new URL("/docs", request.url).toString();
        return new Response(toMarkdown(doc.content, live, url), {
          headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": 'inline; filename="intellihorizon-docs.md"', "cache-control": "public, max-age=60" },
        });
      },
    },
  },
});
