import assert from "node:assert/strict";
import test from "node:test";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { GET as getMcpTxt } from "@/app/mcp.txt/route";
import {
  buildAgentSetupGuide,
  buildMcpStructuredData,
  MCP_SERVER,
  MCP_TOOLS,
  renderMcpSpecMarkdown,
} from "./mcp-spec";

const EXPECTED_TOOLS = [
  "list_territories",
  "crm_status",
  "query_leads",
  "get_lead",
  "export_leads_csv",
  "crm_check_leads",
  "crm_sync_leads",
  "crm_query_and_sync_leads",
  "get_export_tracking",
];

test("MCP_TOOLS exposes all 9 backend MCP tools in order", () => {
  assert.equal(MCP_TOOLS.length, MCP_SERVER.toolsCount);
  assert.deepEqual(
    MCP_TOOLS.map((tool) => tool.name),
    EXPECTED_TOOLS,
  );
});

test("buildAgentSetupGuide includes endpoint, auth, all 9 tools, and dry-run workflow", () => {
  const guide = buildAgentSetupGuide();

  assert.match(guide, /https:\/\/api\.openingsignal\.com\/mcp/);
  assert.match(guide, /2025-03-26/);
  assert.match(guide, /dry_run=true/);

  for (const toolName of EXPECTED_TOOLS) {
    assert.ok(guide.includes(toolName), `expected setup guide to include ${toolName}`);
  }
});

test("renderMcpSpecMarkdown and /mcp.txt include full agent-readable specification", async () => {
  const markdown = renderMcpSpecMarkdown();
  const response = getMcpTxt();
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.equal(body, markdown);
  assert.match(body, /https:\/\/api\.openingsignal\.com\/mcp\/health/);
  assert.match(body, /GET \/v1\/leads/);
  assert.match(body, /Twenty CRM/);
  assert.match(body, /HubSpot/);
  assert.match(body, /Salesforce/);
  assert.match(body, /Freshsales/);
  assert.match(body, /Enterprise plans only/);
  assert.match(body, /cuisine/);
  assert.match(body, /opening_scale/);
  assert.match(body, /AI enrichment analysis/);
  assert.match(body, /ICP/);
});

test("/llms.txt advertises the MCP server, docs, and /mcp.txt spec", async () => {
  const response = getLlmsTxt();
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(body, /\/mcp\)/);
  assert.doesNotMatch(body, /\/mcp\/docs/);
  assert.match(body, /\/mcp\.txt\)/);
  assert.match(body, /https:\/\/api\.openingsignal\.com\/mcp/);
});

test("buildMcpStructuredData exposes WebAPI and SoftwareApplication entries", () => {
  const data = buildMcpStructuredData();

  assert.equal(data["@context"], "https://schema.org");
  assert.equal(data["@graph"].length, 2);
  assert.equal(data["@graph"][0]["@type"], "WebAPI");
  assert.equal(data["@graph"][1]["@type"], "SoftwareApplication");
  assert.equal(data["@graph"][1]?.featureList.length, 9);
});
