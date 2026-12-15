import { renderMcpSpecMarkdown } from "@/lib/mcp-spec";

export const dynamic = "force-static";

/** Plain-text Markdown specification of the OpeningSignal MCP server for AI agents. */
export function GET() {
  return new Response(renderMcpSpecMarkdown(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
