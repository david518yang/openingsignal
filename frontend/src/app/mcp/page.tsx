import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import IndustryHeader from "@/components/industry/IndustryHeader";
import JsonLd from "@/components/industry/JsonLd";
import Footer from "@/components/landing/Footer";
import CopySetupPromptButton from "@/components/mcp/CopySetupPromptButton";
import McpFlow from "@/components/mcp/McpFlow";
import { buildPricingDemoUrl } from "@/lib/demo-links";
import {
  buildAgentSetupGuide,
  buildMcpStructuredData,
  MCP_SERVER,
} from "@/lib/mcp-spec";
import { createPageMetadata } from "@/lib/site-metadata";

const baseMetadata = createPageMetadata({
  title: "MCP server for AI agents | OpeningSignal",
  description:
    "Connect Claude, OpenAI or Grok agents to OpeningSignal over MCP. Search pre-opening restaurant and retail leads, export CSV, and sync to Twenty, HubSpot, Salesforce or Freshsales.",
  path: "/mcp",
  openGraphTitle: "OpeningSignal MCP server",
});

export const metadata: Metadata = {
  ...baseMetadata,
  alternates: {
    ...baseMetadata.alternates,
    types: { "text/markdown": "/mcp.txt" },
  },
};

const FEATURES = [
  {
    title: "Find leads",
    summary: `Fetch lead data across your sales territory and filter by ZIP, ownership type, cuisine, phone number, name.`,
    Icon: Search,
  },
  {
    title: "CRM Sync",
    summary:
      "Deduplicate CRM records and add new opportunities and contacts to your deal pipeline.",
    Icon: RefreshCw,
  },
  {
    title: "CSV Export",
    summary:
      "Generate a custom CSV with filtering criteria and custom columns.",
    Icon: FileSpreadsheet,
  },
] as const;

const API_DOCS = [
  { label: "Endpoint", note: "", value: MCP_SERVER.endpoint },
  {
    label: "GrokBot plugin",
    note: `v${MCP_SERVER.grokPluginVersion}`,
    value: "openingsignal-grok",
  },
] as const;

const setupPrompt = buildAgentSetupGuide();
const structuredData = buildMcpStructuredData();

function SectionTitle({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <h2 id={id} className="text-sm font-semibold text-[#17211c]">
      {children}
    </h2>
  );
}

export default function McpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f1e9] text-[#17211c]">
      <JsonLd data={structuredData} />
      <IndustryHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 text-[#17211c] px-4 pb-20 pt-28 sm:px-6">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              OpeningSignal MCP server
            </h1>
            <a
              href={buildPricingDemoUrl("Enterprise")}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[0.7rem] bg-[#17211c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#26342c]"
            >
              Talk to Sales
              <ArrowUpRight
                className="h-4 w-4 text-[#67d391]"
                aria-hidden="true"
              />
            </a>
          </div>
          <p className="mt-2 text-sm text-[#4e584f]">
            Available on Enterprise plans.
          </p>
        </header>

        <div className="mt-8">
          <McpFlow />
        </div>

        <section className="mt-12" aria-labelledby="features">
          <SectionTitle id="features">Features</SectionTitle>
          <ul className="mt-3 divide-y divide-[#e5dfd3] border-y border-[#e5dfd3]">
            {FEATURES.map(({ title, summary, Icon }) => (
              <li key={title} className="flex gap-3 py-4">
                <Icon
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-[13px] leading-snug text-[#4e584f]">
                    {summary}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12" aria-labelledby="api-docs">
          <SectionTitle id="api-docs">API docs</SectionTitle>
          <dl className="mt-3 space-y-3">
            {API_DOCS.map((row) => (
              <div
                key={row.label}
                className="grid gap-1.5 sm:grid-cols-[15rem_1fr] sm:items-center sm:gap-6"
              >
                <dt className="text-sm text-[#4e584f]">
                  {row.label}
                  {row.note ? (
                    <span className="ml-1.5 font-mono text-[12px] text-[#6f685d]">
                      {row.note}
                    </span>
                  ) : null}
                </dt>
                <dd>
                  <code className="inline-block break-all rounded-md bg-[#ebe4d8] px-2.5 py-1.5 font-mono text-[12px] text-[#17211c]">
                    {row.value}
                  </code>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          className="mt-14 flex flex-col gap-4 border-t border-[#e5dfd3] pt-6 sm:flex-row sm:items-center sm:justify-between"
          aria-label="Set up"
        >
          <p className="text-[13px] leading-relaxed text-[#6f685d]">
            API keys are issued per team on Enterprise plans. Full spec for
            agents:{" "}
            <Link
              href="/mcp.txt"
              className="underline underline-offset-4 hover:text-[#17211c]"
            >
              /mcp.txt
            </Link>
            .
          </p>
          <CopySetupPromptButton prompt={setupPrompt} />
        </section>
      </main>

      <Footer />
    </div>
  );
}
