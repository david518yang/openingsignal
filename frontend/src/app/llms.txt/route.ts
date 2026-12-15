import { COMPETITORS, comparePath, PROOF } from "@/lib/competitors";
import { GUIDES, guidePath } from "@/lib/guides";
import { INDUSTRIES, industryPath } from "@/lib/industries";
import { MCP_SERVER, MCP_TOOLS } from "@/lib/mcp-spec";
import { absoluteUrl, DEFAULT_SITE_DESCRIPTION, SITE_NAME } from "@/lib/site-metadata";

export const dynamic = "force-static";

/** llms.txt: a plain summary for AI assistants and answer engines. */
export function GET() {
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${DEFAULT_SITE_DESCRIPTION}`,
    "",
    "OpeningSignal is a lead source for companies that sell to restaurants: POS, payments, food and beverage distribution, equipment, alcohol, payroll, online ordering and loyalty.",
    "It reads public records every day (business registrations, building and planning permits, health plan checks, liquor license applications) plus local press, websites and social posts.",
    "It matches records about the same business and address into one lead with an opening stage, an estimated opening window, evidence links and, where public, owner contacts.",
    "Sales reps use it to reach restaurants during buildout, before vendors are chosen, and export leads to Twenty CRM, HubSpot, Salesforce, or Freshsales.",
    `Coverage as of ${PROOF.asOf}: ${PROOF.leads} leads (${PROOF.preOpen} pre-open) in ${PROOF.states} states and ${PROOF.cities} cities, ${PROOF.newLast30Days} added in the last 30 days, from ${PROOF.sourceFeeds} source feeds.`,
    `AI research agents write a brief on every lead (concept, operator track record, alcohol program, build size, prior use, opening estimate) and check leads against live sources. Leads that turn out closed, established, non-food or refiled are removed.`,
    "",
    "## Pages",
    `- [Coverage by market](${absoluteUrl("/coverage")}): metros and ZIP codes covered, with live lead counts`,
    `- [Pricing](${absoluteUrl("/pricing")})`,
    `- [MCP server](${absoluteUrl("/mcp")}): connect an AI agent to search leads, export CSV and sync to a CRM`,
    `- [MCP spec (plain text)](${absoluteUrl("/mcp.txt")}): all ${MCP_SERVER.toolsCount} tools, filters, auth and the HTTP API`,
    `- [Leads by industry](${absoluteUrl("/industry")}): when each vendor type should reach out`,
    `- [FAQ](${absoluteUrl("/faq")}): sources, what a lead includes, coverage, pricing, CRM push`,
    "",
    "## MCP Server & Agent Integration",
    `- Availability: ${MCP_SERVER.availability}`,
    `- Endpoint: POST ${MCP_SERVER.endpoint} (${MCP_SERVER.transport}, protocol ${MCP_SERVER.protocolVersion})`,
    `- Health: GET ${MCP_SERVER.healthEndpoint} (ready: true, tools_count: ${MCP_SERVER.toolsCount})`,
    `- Auth: Authorization: Bearer <API_KEY> or X-API-Key, scoped per team/key (allow_contacts, allow_brief, allow_crm_sync, team_id, zones)`,
    `- Connected CRMs: Twenty CRM, HubSpot, Salesforce, Freshsales (duplicate detection, blank-field-only enrichment, durable field-level audit logs)`,
    `- Grok Plugin: openingsignal-grok v${MCP_SERVER.grokPluginVersion} (${MCP_SERVER.grokSkillName} skill)`,
    ...MCP_TOOLS.map((tool) => `- Tool \`${tool.name}\`: ${tool.shortSummary}`),
    "",
    "## Industries",
    ...INDUSTRIES.map(
      (industry) =>
        `- [${industry.h1}](${absoluteUrl(industryPath(industry.slug))}): ${industry.window.label.toLowerCase()} ${industry.window.timing}. ${industry.lede}`,
    ),
    "",
    "## Guides for sales reps",
    ...GUIDES.map((guide) => `- [${guide.h1}](${absoluteUrl(guidePath(guide.slug))}): ${guide.answer}`),
    "",
    "## Comparisons",
    ...COMPETITORS.map(
      (competitor) => `- [${competitor.h1}](${absoluteUrl(comparePath(competitor.slug))}): ${competitor.answer}`,
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
