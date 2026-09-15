import assert from "node:assert/strict";
import test from "node:test";
import { resolveActiveCrm } from "./crm/active";
import {
  composeCrmStatus,
  safeHubSpotRecordUrl,
  type CrmProviderStatus,
} from "./crm-api";
import type { SalesforceStatus } from "./salesforce-api";

const salesforce: SalesforceStatus = {
  featureEnabled: true,
  pilotAdmin: true,
  connected: true,
  canManage: true,
  teamAvailable: true,
  requiresReconnect: false,
  connection: { salesforceOrgId: "00D000000000001AAA" },
};
const hubspot: CrmProviderStatus = {
  connected: true,
  enabled: true,
  canManage: true,
  requiresReconnect: false,
  connection: { portalId: "12345678" },
};

test("composeCrmStatus exposes both providers and a single active CRM", () => {
  const status = composeCrmStatus(salesforce, hubspot, "hubspot");
  assert.equal(status.activeCrm, "hubspot");
  assert.equal(status.providers.hubspot.enabled, true);
  assert.equal(status.providers.salesforce.enabled, false);
  assert.equal(status.providers.salesforce.connected, true);
});

test("explicitly disabled CRM stays inactive even when Salesforce is connected", () => {
  const connected = { status: "connected" };
  assert.equal(
    resolveActiveCrm(
      { active_provider: null, exists: true },
      { salesforce: connected, hubspot: connected },
    ),
    null,
  );
  assert.equal(
    resolveActiveCrm(
      { active_provider: null, exists: false },
      { salesforce: connected, hubspot: connected },
    ),
    "salesforce",
  );
  assert.equal(
    resolveActiveCrm(
      { active_provider: "hubspot", exists: true },
      { salesforce: connected, hubspot: connected },
    ),
    "hubspot",
  );
  assert.equal(
    resolveActiveCrm(
      { active_provider: "salesforce", exists: true },
      { salesforce: { status: "reconnect_required" } },
    ),
    "salesforce",
  );
});

test("composeCrmStatus cannot mark a disconnected CRM active", () => {
  const status = composeCrmStatus(salesforce, { ...hubspot, connected: false }, "hubspot");
  assert.equal(status.activeCrm, null);
  assert.equal(status.providers.hubspot.enabled, false);
});

test("HubSpot record URLs never allow credentials, tokens, arbitrary domains or script schemes", () => {
  for (const value of [
    "javascript:alert(1)",
    "https://evil.com/contacts/1/contact/2",
    "https://app.hubspot.com.evil.com/contacts/1/contact/2",
    "https://user:pass@app.hubspot.com/contacts/1/contact/2",
    "https://app.hubspot.com/contacts/1/contact/2?token=secret",
    "https://app.hubspot.com/contacts/1/contact/2#x",
  ])
    assert.equal(safeHubSpotRecordUrl(value), undefined);
  assert.equal(
    safeHubSpotRecordUrl("https://app.hubspot.com/contacts/123/contact/456"),
    "https://app.hubspot.com/contacts/123/contact/456",
  );
  assert.equal(
    safeHubSpotRecordUrl("https://app.hubspot.com/contacts/123/record/0-1/456"),
    "https://app.hubspot.com/contacts/123/record/0-1/456",
  );
});
