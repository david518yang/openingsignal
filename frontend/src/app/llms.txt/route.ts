import { COMPETITORS, comparePath, PROOF } from "@/lib/competitors";
import { GUIDES, guidePath } from "@/lib/guides";
import { INDUSTRIES, industryPath } from "@/lib/industries";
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
    "Sales reps use it to reach restaurants during buildout, before vendors are chosen, and push leads to Salesforce or HubSpot.",
    `Coverage as of ${PROOF.asOf}: ${PROOF.leads} leads (${PROOF.preOpen} pre-open) in ${PROOF.states} states and ${PROOF.cities} cities, ${PROOF.newLast30Days} added in the last 30 days, from ${PROOF.sourceFeeds} source feeds.`,
    `AI research agents write a brief on every lead (concept, operator track record, alcohol program, build size, prior use, opening estimate) and check leads against live sources. ${PROOF.removed} leads that were closed, established, non-food or refiled have been removed.`,
    "",
    "## Pages",
    `- [Coverage by market](${absoluteUrl("/coverage")}): metros and ZIP codes covered, with live lead counts`,
    `- [Pricing](${absoluteUrl("/pricing")})`,
    `- [Leads by industry](${absoluteUrl("/industry")}): when each vendor type should reach out`,
    `- [FAQ](${absoluteUrl("/faq")}): sources, what a lead includes, coverage, pricing, CRM push`,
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
