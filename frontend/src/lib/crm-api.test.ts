import assert from "node:assert/strict";
import test from "node:test";
import { resolveActiveCrm } from "./crm/active";
import {
  activeCrmBody,
  composeCrmStatus,
  crmExportBody,
  crmExportTarget,
  normalizeCrmExport,
  normalizeCrmStatus,
  overlaySalesforceStatus,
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

test("normalizeCrmStatus maps BE #802 slim {salesforce,hubspot,active}", () => {
  const status = normalizeCrmStatus({
    salesforce: { connected: true, enabled: false },
    hubspot: { connected: true, enabled: true },
    active: "hubspot",
  });
  assert.equal(status.activeCrm, "hubspot");
  assert.equal(status.providers.hubspot.connected, true);
  assert.equal(status.providers.hubspot.enabled, true);
  assert.equal(status.providers.salesforce.enabled, false);
  assert.equal(status.featureEnabled, true);
  assert.equal(normalizeCrmStatus({ ...status, active: "none" }).activeCrm, null);
});

test("set-active body uses active, not provider", () => {
  assert.deepEqual(activeCrmBody("hubspot"), { active: "hubspot" });
  assert.deepEqual(activeCrmBody("salesforce"), { active: "salesforce" });
  assert.deepEqual(activeCrmBody("none"), { active: "none" });
  assert.deepEqual(activeCrmBody(null), { active: "none" });
  assert.equal("provider" in activeCrmBody("hubspot"), false);
});

test("export target is BE /crm/export for HubSpot and FE /salesforce/export for Salesforce", () => {
  assert.equal(crmExportTarget("hubspot"), "crm/export");
  assert.equal(crmExportTarget("salesforce"), "salesforce/export");
  assert.equal(crmExportTarget(null), null);
});

test("HubSpot export body prefers Salesforce-shaped { leadId }", () => {
  assert.deepEqual(crmExportBody("lead-1"), { leadId: "lead-1" });
  assert.equal("restaurant_id" in crmExportBody("lead-1"), false);
});

test("normalizeCrmExport maps BE {ok, export_id, company_id, contact_id}", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "hubspot",
      status: "exported",
      export_id: "exp-1",
      company_id: "111",
      contact_id: "456",
    },
    "123",
  );
  assert.equal(result.status, "exported");
  assert.equal(result.provider, "hubspot");
  assert.equal(result.recordId, "456");
  assert.equal(result.exportId, "exp-1");
  assert.equal(result.companyId, "111");
  assert.equal(
    result.recordUrl,
    "https://app.hubspot.com/contacts/123/contact/456",
  );
});

test("overlaySalesforceStatus keeps HubSpot active and the FE Salesforce connection", () => {
  const unified = normalizeCrmStatus({
    salesforce: { connected: false, enabled: false },
    hubspot: { connected: true, enabled: true },
    active: "hubspot",
  });
  const merged = overlaySalesforceStatus(unified, salesforce);
  assert.equal(merged.activeCrm, "hubspot");
  assert.equal(merged.featureEnabled, true);
  assert.equal(merged.providers.salesforce.connected, true);
  assert.equal(merged.providers.salesforce.enabled, false);
  assert.equal(merged.providers.hubspot.enabled, true);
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
