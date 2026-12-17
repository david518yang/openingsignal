import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { absoluteUrl, SITE_NAME } from "@/lib/site-metadata";

export type McpToolCategory = "discover" | "export" | "crm" | "audit";

export interface McpToolSpec {
  name: string;
  category: McpToolCategory;
  mode: "read" | "write";
  shortSummary: string;
  description: string;
  keyParams: readonly string[];
  returns: string;
}

export interface McpFilterGroup {
  id: string;
  title: string;
  summary: string;
  params: readonly {
    name: string;
    detail: string;
  }[];
}

export interface McpHttpSurfaceGroup {
  id: string;
  title: string;
  auth: string;
  endpoints: readonly {
    method: "GET" | "POST";
    path: string;
    summary: string;
  }[];
}

export const MCP_SERVER = {
  name: "OpeningSignal Remote MCP Server",
  endpoint: "https://api.openingsignal.com/mcp",
  healthEndpoint: "https://api.openingsignal.com/mcp/health",
  apiBaseUrl: "https://api.openingsignal.com",
  transport: "Stateless Streamable HTTP",
  protocolVersion: "2025-03-26",
  toolsCount: 9,
  availability: "Enterprise plans only",
  liveZonesCount: 97,
  grokPluginVersion: "1.2.0",
  grokSkillName: "crm-lead-sync",
  authHeaders: ["Authorization: Bearer <API_KEY>", "X-API-Key: <API_KEY>"] as const,
  keyScopes: [
    { name: "allow_contacts", description: "Grants access to owner and business contact fields." },
    { name: "allow_brief", description: "Includes AI research briefs with concept and operator context." },
    { name: "allow_crm_sync", description: "Enables read/write CRM check, dry-run, and sync tools." },
    { name: "team_id", description: "Scopes CRM workspace access and audit logs to your team." },
    { name: "zones", description: "Restricts lead discovery to authorized territory zone slugs." },
  ] as const,
} as const;

export const MCP_TOOLS: readonly McpToolSpec[] = [
  {
    name: "list_territories",
    category: "discover",
    mode: "read",
    shortSummary: "Discover available market zones, ZIP3 prefixes, cuisines, opening scales, and API key scopes.",
    description:
      "Lists all live market zone slugs (97 zones such as la_county and austin), ZIP3 prefixes, supported verticals, opening statuses, cuisine families, opening/brand scales, and the calling key's active permission scopes.",
    keyParams: [],
    returns: "zones[], zip3 prefixes, verticals, statuses, cuisines[], opening_scales[], key scopes",
  },
  {
    name: "crm_status",
    category: "crm",
    mode: "read",
    shortSummary: "Check which CRM workspace is connected and active for your team.",
    description:
      "Reports active and connected CRM workspace status across Twenty, HubSpot, Salesforce, and Freshsales so agents know the target CRM before checking or syncing records.",
    keyParams: [],
    returns: "active_provider, connected workspace metadata",
  },
  {
    name: "query_leads",
    category: "discover",
    mode: "read",
    shortSummary: "Search and paginate pre-opening leads by territory, cuisine, opening scale, and contact filters.",
    description:
      "Paginated, filtered lead discovery across zones, states, cities, ZIPs, verticals, cuisines, opening/brand scales, statuses, and contact availability. Defaults to sort=\"newest\" when since is omitted and include_evidence=false for compact, low-token agent responses.",
    keyParams: [
      "zone",
      "state",
      "city",
      "zips",
      "cuisine",
      "opening_scale",
      "has_phone",
      "has_email",
      "has_owner",
      "vertical",
      "status",
      "since",
      "sort",
      "cursor",
      "exclude_already_exported",
    ],
    returns: "leads[] (with cuisines & opening_scale), next_cursor, compact metadata",
  },
  {
    name: "get_lead",
    category: "discover",
    mode: "read",
    shortSummary: "Inspect one full restaurant or retail lead by ID, including evidence and redirects.",
    description:
      "Full single-lead inspection by ID with automatic merge-redirect resolution when duplicate records have been consolidated into a canonical lead.",
    keyParams: ["lead_id"],
    returns: "full lead record, contacts, AI brief, evidence links",
  },
  {
    name: "export_leads_csv",
    category: "export",
    mode: "read",
    shortSummary: "Generate an RFC-4180 CSV export matching your filters with attribution tracking.",
    description:
      "Exports filtered leads as RFC-4180 CSV alongside exported_fields, lead_ids, and referral_source: \"OpeningSignal\" logged for downstream attribution.",
    keyParams: [
      "zone",
      "state",
      "zips",
      "cuisine",
      "opening_scale",
      "has_phone",
      "has_email",
      "status",
      "since",
      "exclude_already_exported",
    ],
    returns: "csv, exported_fields[], lead_ids[], referral_source",
  },
  {
    name: "crm_check_leads",
    category: "crm",
    mode: "read",
    shortSummary: "Preview which 1–50 leads already exist in CRM and which blank fields would be filled.",
    description:
      "Read-only pre-flight check on 1 to 50 lead IDs showing existed_in_crm, missing_fields, present_fields, and would_write_fields before any write occurs.",
    keyParams: ["lead_ids (1..50)"],
    returns: "existed_in_crm, missing_fields[], present_fields[], would_write_fields[]",
  },
  {
    name: "crm_sync_leads",
    category: "crm",
    mode: "write",
    shortSummary: "Create new CRM records or enrich only missing fields on 1–50 leads.",
    description:
      "Selective write and non-destructive enrichment for 1 to 50 lead IDs. Auto-maps Twenty workspace custom fields (Opportunity Stage, People source, Company AI enrichment analysis & ICP) and supports optional stage override plus dry_run=true|false.",
    keyParams: ["lead_ids (1..50)", "stage", "dry_run (true|false)"],
    returns: "action, written_fields[], skipped_existing_fields[], attribution_action",
  },
  {
    name: "crm_query_and_sync_leads",
    category: "crm",
    mode: "write",
    shortSummary: "Filter leads and run CRM check or sync in a single streamlined tool call.",
    description:
      "Combines filtered lead querying (including cuisine and opening/brand scale) with CRM duplicate check and selective sync in one call. Supports optional stage override, dry_run=true|false, and exclude_already_exported.",
    keyParams: ["query filters (incl. cuisine, opening_scale)", "stage", "dry_run (true|false)", "exclude_already_exported"],
    returns: "matched leads + per-lead dry-run or committed sync summary",
  },
  {
    name: "get_export_tracking",
    category: "audit",
    mode: "read",
    shortSummary: "Read durable field-level CRM write and CSV export audit logs.",
    description:
      "Reads durable field-level export and write audit logs (crm_export_field_logs) recording written_fields, skipped_existing_fields, existed_in_crm, and referral_source.",
    keyParams: ["lead_id", "since", "cursor"],
    returns: "crm_export_field_logs entries with field-level provenance",
  },
];

export const MCP_FILTER_GROUPS: readonly McpFilterGroup[] = [
  {
    id: "location",
    title: "Location & Text",
    summary: "Pinpoint territories by market zone, state, city, ZIP codes, or free-text search.",
    params: [
      { name: "zone", detail: "Market slug from list_territories (97 live zones, e.g. la_county, austin)" },
      { name: "state / city", detail: "Filter by US state code or city name" },
      { name: "zips / zip_prefix", detail: "5-digit ZIP list, comma-separated string, or ZIP3 prefix" },
      { name: "search", detail: "Matches restaurant DBA name, legal entity, address, or city" },
    ],
  },
  {
    id: "contacts",
    title: "Contact Hygiene",
    summary: "Tri-state filters (true, false, or omitted) so reps and agents pull callable leads only.",
    params: [
      { name: "has_phone", detail: "Require or exclude leads with verified phone numbers" },
      { name: "has_email", detail: "Require or exclude leads with direct email contacts" },
      { name: "has_owner", detail: "Require or exclude leads with identified owner or operator names" },
    ],
  },
  {
    id: "freshness",
    title: "Vertical, Stage & Freshness",
    summary: "Target opening timing and prevent re-exporting leads already worked by your team.",
    params: [
      { name: "vertical", detail: "food (core restaurant feed) or retail (with retail_category / retail_subcategory)" },
      { name: "cuisine", detail: "Food cuisine family or sub-style (e.g. japanese, sushi, mexican, italian, coffee_tea)" },
      {
        name: "opening_scale",
        detail:
          "Brand/operator scale (independent_first, independent_expansion, regional_group, national_chain, franchise, unknown; alias: brand_scale)",
      },
      { name: "status", detail: "pre_open (during buildout) or newly_operational" },
      { name: "since / sort / cursor", detail: "Incremental sync window, newest/oldest sort, and cursor pagination" },
      { name: "exclude_already_exported", detail: "Skip leads already exported or synced to your CRM" },
    ],
  },
];

export const MCP_SYNC_GUARANTEES = [
  {
    title: "Smart duplicate detection",
    description:
      "Matches existing CRM companies by domain, restaurant DBA name, or legal entity fallback so entity-named records never duplicate.",
  },
  {
    title: "Blank-field-only enrichment",
    description:
      "When a record already exists, OpeningSignal fills only blank fields and updates attribution—never overwriting rep notes or existing CRM values.",
  },
  {
    title: "Actionable contacts, Twenty custom fields & deep links",
    description:
      "Creates Companies under the restaurant DBA (mapping Website, AI enrichment analysis, and ICP), People contacts with Name, email, title, phone, and source (including a Business Contact for phone-only leads), Opportunities matched to your Twenty workspace Stage options, clickable openingsignal.com/restaurantmap?id=<lead_id> links, and referralSource = \"OpeningSignal\".",
  },
  {
    title: "Durable field-level audit log",
    description:
      "Every sync and CSV export logs exported_fields, written_fields, skipped_existing_fields, existed_in_crm, and attribution_action in crm_export_field_logs.",
  },
] as const;

export const MCP_HTTP_SURFACE: readonly McpHttpSurfaceGroup[] = [
  {
    id: "mcp",
    title: "Remote MCP",
    auth: "Bearer / X-API-Key",
    endpoints: [
      { method: "POST", path: "/mcp", summary: "Stateless Streamable HTTP MCP server (protocol 2025-03-26, 9 tools)" },
      { method: "GET", path: "/mcp/health", summary: "Readiness probe returning ready: true and tools_count: 9" },
    ],
  },
  {
    id: "lead-api",
    title: "Enterprise Lead & CSV API",
    auth: "API Key",
    endpoints: [
      { method: "GET", path: "/v1/leads", summary: "Paginated, filtered lead search matching MCP query filters" },
      { method: "GET", path: "/v1/leads/{lead_id}", summary: "Single-lead inspection with merge-redirect support" },
      { method: "GET", path: "/v1/leads/export.csv", summary: "RFC-4180 CSV export with attribution tracking" },
    ],
  },
  {
    id: "crm-api",
    title: "CRM Integrations & Sync API",
    auth: "Session / API Key",
    endpoints: [
      { method: "GET", path: "/api/integrations/crm", summary: "Inspect connected CRM workspaces and active provider" },
      { method: "POST", path: "/api/integrations/crm/active", summary: "Switch the active CRM workspace" },
      { method: "POST", path: "/api/integrations/crm/check", summary: "Read-only duplicate & missing-field preview" },
      { method: "POST", path: "/api/integrations/crm/sync", summary: "Selective non-destructive CRM write & enrichment" },
      { method: "POST", path: "/api/integrations/crm/export", summary: "Direct lead export to the active CRM" },
      { method: "GET", path: "/api/integrations/crm/tracking", summary: "Field-level sync & export audit logs" },
    ],
  },
  {
    id: "app-export",
    title: "Customer App CSV Export",
    auth: "User JWT",
    endpoints: [
      { method: "GET", path: "/api/exports/csv", summary: "Authenticated customer territory CSV export" },
      { method: "GET", path: "/api/exports/quota", summary: "Remaining export quota for the signed-in user" },
    ],
  },
];

export const MCP_JSON_SNIPPET = `{
  "mcpServers": {
    "openingsignal": {
      "type": "http",
      "url": "${MCP_SERVER.endpoint}",
      "headers": {
        "Authorization": "Bearer \${OPENINGSIGNAL_API_KEY}"
      }
    }
  }
}`;

/**
 * Copy-and-paste prompt for AI agents (Claude, OpenAI, Grok).
 * Gives an agent everything it needs to configure the OpeningSignal MCP server
 * and operate its 9 tools safely with dry-run checks before CRM writes.
 */
export function buildAgentSetupGuide(): string {
  const toolLines = MCP_TOOLS.map(
    (tool, index) => `${index + 1}. \`${tool.name}\` (${tool.mode}) — ${tool.shortSummary}`,
  );

  return [
    "# OpeningSignal MCP Setup Guide for AI Agents",
    "",
    "Connect to the OpeningSignal Remote MCP Server to discover pre-opening restaurant leads, export CSVs, and safely sync records into Twenty, HubSpot, Salesforce, or Freshsales.",
    "",
    "## Connection",
    `- Availability: ${MCP_SERVER.availability}. API keys are issued per team.`,
    `- Endpoint: \`POST ${MCP_SERVER.endpoint}\``,
    `- Health check: \`GET ${MCP_SERVER.healthEndpoint}\` (expects \`ready: true\`, \`tools_count: 9\`)`,
    `- Transport: ${MCP_SERVER.transport} (MCP protocol \`${MCP_SERVER.protocolVersion}\`)`,
    "- Auth header: `Authorization: Bearer <OPENINGSIGNAL_API_KEY>` (or `X-API-Key: <OPENINGSIGNAL_API_KEY>`)",
    `- Full machine-readable spec: ${absoluteUrl("/mcp.txt")}`,
    `- Overview: ${absoluteUrl("/mcp")}`,
    "",
    "## Client Configuration (`mcp.json`)",
    "```json",
    MCP_JSON_SNIPPET,
    "```",
    "",
    "## Available Tools (9)",
    ...toolLines,
    "",
    "## Recommended Safe Workflow",
    "1. Call `list_territories` first to inspect valid `zone` slugs (97 live zones), `cuisines`, `opening_scales`, and this API key's scopes (`allow_contacts`, `allow_brief`, `allow_crm_sync`, `zones`).",
    "2. Call `crm_status` to confirm the team's active CRM workspace before attempting CRM operations.",
    "3. Call `query_leads` with compact defaults (`include_evidence=false`, `sort=\"newest\"`), taxonomy filters (`cuisine`, `opening_scale`), and contact hygiene filters (`has_phone`, `has_email`, `has_owner`, `status=\"pre_open\"`, `exclude_already_exported=true`).",
    "4. Call `get_lead` only for specific leads that need full evidence or AI brief inspection.",
    "5. Before writing to CRM, run `crm_check_leads` or call `crm_sync_leads` / `crm_query_and_sync_leads` with `dry_run=true` to review `existed_in_crm`, `missing_fields`, and `would_write_fields`.",
    "6. Commit with `dry_run=false` only after confirming the preview. Sync is non-destructive: existing CRM records only get blank fields filled and attribution updated.",
    "7. Verify writes anytime with `get_export_tracking` (`written_fields`, `skipped_existing_fields`, `referral_source: \"OpeningSignal\"`).",
    "",
  ].join("\n");
}

/**
 * Full plain-text / Markdown capability report served at `/mcp.txt`
 * so AI agents and crawlers reading the site can inspect the exact MCP & API spec.
 */
export function renderMcpSpecMarkdown(): string {
  const lines = [
    `# ${SITE_NAME} MCP Server & API Specification`,
    "",
    `> Remote Streamable HTTP MCP server for discovering pre-opening restaurant leads, exporting CSVs, and syncing non-destructively into Twenty, HubSpot, Salesforce, and Freshsales.`,
    "",
    `- Overview page: ${absoluteUrl("/mcp")}`,
    `- Site summary: ${absoluteUrl("/llms.txt")}`,
    "",
    "## 1. Remote MCP Server",
    `- **Availability:** ${MCP_SERVER.availability}. Talk to sales: ${CALENDLY_DEMO_URL}`,
    `- **Endpoint:** \`POST ${MCP_SERVER.endpoint}\``,
    `- **Health Check:** \`GET ${MCP_SERVER.healthEndpoint}\` (\`ready: true\`, \`tools_count: ${MCP_SERVER.toolsCount}\`)`,
    `- **Transport & Protocol:** ${MCP_SERVER.transport}, MCP \`${MCP_SERVER.protocolVersion}\``,
    `- **Authentication:** \`Authorization: Bearer <API_KEY>\` or \`X-API-Key: <API_KEY>\``,
    `- **Key Scopes:** ${MCP_SERVER.keyScopes.map((scope) => `\`${scope.name}\``).join(", ")}`,
    `- **Grok Plugin:** \`openingsignal-grok\` \`v${MCP_SERVER.grokPluginVersion}\` (includes \`plugin.json\`, \`mcp.json\`, and \`${MCP_SERVER.grokSkillName}\` workflow skill)`,
    "",
    "## 2. All 9 MCP Tools",
    ...MCP_TOOLS.map(
      (tool, index) =>
        `${index + 1}. **\`${tool.name}\`** (\`${tool.category}\`, \`${tool.mode}\`) — ${tool.description}${
          tool.keyParams.length > 0 ? ` Params: ${tool.keyParams.map((param) => `\`${param}\``).join(", ")}.` : ""
        }`,
    ),
    "",
    "## 3. Query Filters & Contact Hygiene",
    ...MCP_FILTER_GROUPS.flatMap((group) => [
      `### ${group.title}`,
      ...group.params.map((param) => `- \`${param.name}\`: ${param.detail}`),
    ]),
    "",
    "## 4. CRM Integrations & Non-Destructive Sync",
    "- **Connected CRMs:** Twenty CRM, HubSpot, Salesforce, and Freshsales via unified sync adapters.",
    ...MCP_SYNC_GUARANTEES.map((item) => `- **${item.title}:** ${item.description}`),
    "",
    "## 5. Full HTTP API Surface (`https://api.openingsignal.com`)",
    ...MCP_HTTP_SURFACE.flatMap((group) => [
      `### ${group.title} (${group.auth})`,
      ...group.endpoints.map((ep) => `- \`${ep.method} ${ep.path}\` — ${ep.summary}`),
    ]),
    "",
    "## 6. Quick Client Configuration (`mcp.json`)",
    "```json",
    MCP_JSON_SNIPPET,
    "```",
    "",
  ];

  return lines.join("\n");
}

export function buildMcpStructuredData() {
  const webApi = {
    "@type": "WebAPI" as const,
    name: MCP_SERVER.name,
    description:
      "Stateless Streamable HTTP Model Context Protocol (MCP) server with 9 tools for discovering pre-opening restaurant leads across 97 US market zones, exporting RFC-4180 CSVs, and syncing non-destructively to Twenty, HubSpot, Salesforce, and Freshsales.",
    url: absoluteUrl("/mcp"),
    documentation: absoluteUrl("/mcp.txt"),
    termsOfService: absoluteUrl("/privacy-policy"),
    provider: {
      "@type": "Organization" as const,
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
    potentialAction: {
      "@type": "ConsumeAction" as const,
      target: {
        "@type": "EntryPoint" as const,
        urlTemplate: MCP_SERVER.endpoint,
        httpMethod: "POST",
        contentType: "application/json",
      },
    },
  };

  const softwareApp = {
    "@type": "SoftwareApplication" as const,
    name: "OpeningSignal MCP Integration & Grok Plugin",
    applicationCategory: "BusinessApplication",
    softwareVersion: MCP_SERVER.grokPluginVersion,
    operatingSystem: "Any (Remote Streamable HTTP MCP 2025-03-26)",
    url: absoluteUrl("/mcp"),
    featureList: MCP_TOOLS.map((tool) => `${tool.name}: ${tool.shortSummary}`),
  };

  return {
    "@context": "https://schema.org" as const,
    "@graph": [webApi, softwareApp] as const,
  };
}
