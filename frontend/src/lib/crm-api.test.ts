import assert from "node:assert/strict";
import test from "node:test";
import { resolveActiveCrm } from "./crm/active";
import {
  activeCrmBody,
  composeCrmStatus,
  crmExportBody,
  crmExportTarget,
  normalizeCrmAuthorization,
  normalizeCrmExport,
  normalizeCrmStatus,
  normalizeSalesforceStatus,
  overlaySalesforceStatus,
  safeHubSpotRecordUrl,
  type CrmProviderStatus,
  safeCrmRecordUrl,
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

test("normalizeCrmStatus accepts FastAPI snake_case extensions", () => {
  const status = normalizeCrmStatus({
    salesforce: {
      connected: true,
      enabled: true,
      can_manage: true,
      requires_reconnect: false,
      connection: { salesforce_org_id: "00D000000000001AAA" },
    },
    hubspot: { connected: false, enabled: false },
    active_crm: "salesforce",
    feature_enabled: true,
    pilot_admin: true,
    team_available: true,
    can_manage: true,
  });

  assert.equal(status.activeCrm, "salesforce");
  assert.equal(status.featureEnabled, true);
  assert.equal(status.pilotAdmin, true);
  assert.equal(status.providers.salesforce.canManage, true);
  assert.equal(
    status.providers.salesforce.connection?.orgId,
    "00D000000000001AAA",
  );
});

test("set-active body uses active, not provider", () => {
  assert.deepEqual(activeCrmBody("hubspot"), { active: "hubspot" });
  assert.deepEqual(activeCrmBody("salesforce"), { active: "salesforce" });
  assert.deepEqual(activeCrmBody("none"), { active: "none" });
  assert.deepEqual(activeCrmBody(null), { active: "none" });
  assert.equal("provider" in activeCrmBody("hubspot"), false);
});

test("both active CRMs export through FastAPI /crm/export", () => {
  assert.equal(crmExportTarget("hubspot"), "crm/export");
  assert.equal(crmExportTarget("salesforce"), "crm/export");
  assert.equal(crmExportTarget(null), null);
});

test("connect accepts FastAPI snake_case and legacy Next camelCase", () => {
  assert.deepEqual(
    normalizeCrmAuthorization({
      authorization_url: "https://login.salesforce.com/oauth",
    }),
    { authorizationUrl: "https://login.salesforce.com/oauth" },
  );
  assert.deepEqual(
    normalizeCrmAuthorization({
      authorizationUrl: "https://app.hubspot.com/oauth",
    }),
    { authorizationUrl: "https://app.hubspot.com/oauth" },
  );
  assert.throws(
    () => normalizeCrmAuthorization({ ok: true }),
    (error: unknown) =>
      error instanceof Error &&
      "code" in error &&
      error.code === "invalid_response",
  );
});

test("HubSpot export body prefers Salesforce-shaped { leadId }", () => {
  assert.deepEqual(crmExportBody("lead-1"), { leadId: "lead-1" });
  assert.equal("restaurant_id" in crmExportBody("lead-1"), false);
  assert.deepEqual(crmExportBody("lead-1", "retail"), {
    leadId: "lead-1",
    leadKind: "retail",
  });
  assert.deepEqual(crmExportBody("lead-1", null), { leadId: "lead-1" });
  assert.deepEqual(crmExportBody("lead-1", "food", "Meeting booked"), {
    leadId: "lead-1",
    leadKind: "food",
    stage: "Meeting booked",
  });
  assert.deepEqual(crmExportBody("lead-1", null, "  "), { leadId: "lead-1" });
});

test("normalizeCrmExport preserves Twenty opportunity stage when returned", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "twenty",
      status: "exported",
      export_id: "exp-tw-1",
      company_id: "comp-1",
      record_id: "opp-1",
      record_url: "https://foodfluence.twenty.com/object/opportunity/opp-1",
      stage: "NURTURING",
    },
    undefined,
    "twenty",
  );

  assert.equal(result.provider, "twenty");
  assert.equal(result.stage, "NURTURING");
  assert.equal(result.recordId, "opp-1");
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

test("normalizeCrmExport reports HubSpot people skipped to avoid duplicates", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "hubspot",
      status: "exported",
      contact_id: "456",
      skipped_contacts: [{ name: "Sam Lee", reason: "search_unavailable" }, { reason: "search_unavailable" }],
    },
    "123",
  );

  assert.deepEqual(result.skippedContacts, ["Sam Lee"]);
  assert.equal(normalizeCrmExport({ ok: true, provider: "hubspot", contact_id: "456" }, "123").skippedContacts, undefined);
});

test("normalizeCrmExport builds a HubSpot company record URL when no contact is returned", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "hubspot",
      status: "exported",
      company_id: "111",
      contact_id: null,
    },
    "123",
  );

  assert.equal(result.recordId, "111");
  assert.equal(result.companyId, "111");
  assert.equal(
    result.recordUrl,
    "https://app.hubspot.com/contacts/123/record/0-2/111",
  );
});

test("normalizeCrmExport maps FastAPI Salesforce snake_case receipts", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "salesforce",
      status: "exported",
      export_id: "exp-sf-1",
      record_id: "00Q000000000001AAA",
      instance_url: "https://example.my.salesforce.com",
      already_exported: true,
    },
    undefined,
    "salesforce",
  );

  assert.equal(result.provider, "salesforce");
  assert.equal(result.recordId, "00Q000000000001AAA");
  assert.equal(
    result.recordUrl,
    "https://example.my.salesforce.com/00Q000000000001AAA",
  );
  assert.equal(result.exportId, "exp-sf-1");
  assert.equal(result.alreadyExported, true);
});

test("normalizeSalesforceStatus preserves FastAPI pilot gates and receipts", () => {
  const status = normalizeSalesforceStatus({
    feature_enabled: true,
    pilot_admin: true,
    connected: true,
    can_manage: true,
    team_available: true,
    requires_reconnect: false,
    connection: { salesforce_org_id: "00D000000000001AAA" },
    export: {
      provider: "salesforce",
      status: "exported",
      record_id: "00Q000000000001AAA",
    },
  });

  assert.equal(status.featureEnabled, true);
  assert.equal(status.pilotAdmin, true);
  assert.equal(status.canManage, true);
  assert.equal(status.teamAvailable, true);
  assert.equal(status.connection?.salesforceOrgId, "00D000000000001AAA");
  assert.equal(status.export?.recordId, "00Q000000000001AAA");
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
    safeHubSpotRecordUrl("https://app.hubspot.com/contacts/123/record/0-2/456"),
    "https://app.hubspot.com/contacts/123/record/0-2/456",
  );
  assert.equal(
    safeHubSpotRecordUrl("https://app.hubspot.com/contacts/123/record/0-1/456"),
    "https://app.hubspot.com/contacts/123/record/0-1/456",
  );
});

test("normalizeCrmStatus reads the Freshworks provider and its org URL", () => {
  const status = normalizeCrmStatus({
    salesforce: { connected: false, enabled: false },
    hubspot: { connected: false, enabled: false },
    freshsales: {
      connected: true,
      enabled: true,
      canManage: true,
      connection: { instanceUrl: "https://acme.myfreshworks.com/crm/sales" },
    },
    active: "freshsales",
  });

  assert.equal(status.activeCrm, "freshsales");
  assert.equal(status.providers.freshsales.connected, true);
  assert.equal(status.providers.freshsales.enabled, true);
  assert.equal(
    status.providers.freshsales.connection?.instanceUrl,
    "https://acme.myfreshworks.com/crm/sales",
  );
});

test("normalizeCrmExport keeps the Freshworks deal URL", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "freshsales",
      status: "exported",
      record_id: "701",
      recordUrl: "https://acme.myfreshworks.com/crm/sales/deals/701",
      alreadyExported: true,
    },
    undefined,
    "freshsales",
  );

  assert.equal(result.provider, "freshsales");
  assert.equal(result.recordUrl, "https://acme.myfreshworks.com/crm/sales/deals/701");
  assert.equal(result.alreadyExported, true);
});

test("Freshworks record links allow only deal pages on the org host", () => {
  const ok = "https://acme.myfreshworks.com/crm/sales/deals/701";
  assert.equal(safeCrmRecordUrl("freshsales", ok), ok);
  assert.equal(
    safeCrmRecordUrl("freshsales", "https://acme.freshsales.io/deals/9"),
    "https://acme.freshsales.io/deals/9",
  );

  for (const bad of [
    "http://acme.myfreshworks.com/crm/sales/deals/701",
    "https://acme.myfreshworks.com.evil.com/crm/sales/deals/701",
    "https://evil.com/crm/sales/deals/701",
    "https://acme.myfreshworks.com/crm/sales/contacts/701",
    "https://acme.myfreshworks.com/crm/sales/deals/701?x=1",
    "https://a.b.myfreshworks.com/crm/sales/deals/701",
    "javascript:alert(1)",
  ])
    assert.equal(safeCrmRecordUrl("freshsales", bad), undefined, bad);
});

const twentyRecord =
  "https://acme.twenty.com/object/opportunity/0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e";

test("normalizeCrmStatus reads the Twenty provider and its workspace URL", () => {
  const status = normalizeCrmStatus({
    salesforce: { connected: false, enabled: false },
    hubspot: { connected: false, enabled: false },
    freshsales: { connected: false, enabled: false },
    twenty: {
      connected: true,
      enabled: true,
      canManage: true,
      requiresReconnect: false,
      fieldsLimited: false,
      connection: { instanceUrl: "https://acme.twenty.com" },
    },
    active: "twenty",
  });

  assert.equal(status.activeCrm, "twenty");
  assert.equal(status.providers.twenty.connected, true);
  assert.equal(status.providers.twenty.enabled, true);
  assert.equal(status.providers.twenty.connection?.instanceUrl, "https://acme.twenty.com");
  assert.equal(status.providers.freshsales.enabled, false);
});

test("normalizeCrmExport keeps the Twenty opportunity URL", () => {
  const result = normalizeCrmExport(
    {
      ok: true,
      provider: "twenty",
      status: "exported",
      export_id: "exp-1",
      object_type: "Opportunity",
      record_id: "0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e",
      record_url: twentyRecord,
      recordId: "0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e",
      recordUrl: twentyRecord,
      alreadyExported: true,
      company_id: "c-1",
      contact_ids: ["p-1", "p-2"],
      error: null,
      error_code: null,
    },
    undefined,
    "twenty",
  );

  assert.equal(result.provider, "twenty");
  assert.equal(result.status, "exported");
  assert.equal(result.recordId, "0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e");
  assert.equal(result.recordUrl, twentyRecord);
  assert.equal(result.alreadyExported, true);
  assert.equal(result.companyId, "c-1");
});

test("Twenty record links allow opportunity pages on the workspace host only", () => {
  assert.equal(safeCrmRecordUrl("twenty", twentyRecord), twentyRecord);

  const selfHosted =
    "https://crm.acme.dev/object/opportunity/0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e";

  assert.equal(safeCrmRecordUrl("twenty", selfHosted), undefined);
  assert.equal(
    safeCrmRecordUrl("twenty", selfHosted, "https://crm.acme.dev"),
    selfHosted,
  );
  assert.equal(
    safeCrmRecordUrl("twenty", selfHosted, "https://other.acme.dev"),
    undefined,
  );
  assert.equal(
    safeCrmRecordUrl("twenty", selfHosted.replace("https:", "http:"), "http://crm.acme.dev"),
    undefined,
  );

  for (const bad of [
    twentyRecord.replace("https:", "http:"),
    twentyRecord.replace("acme.twenty.com", "acme.twenty.com.evil.com"),
    twentyRecord.replace("acme.twenty.com", "a.b.twenty.com"),
    twentyRecord.replace("/opportunity/", "/person/"),
    `${twentyRecord}?x=1`,
    "https://acme.twenty.com/object/opportunity/not-a-uuid",
    "javascript:alert(1)",
  ])
    assert.equal(safeCrmRecordUrl("twenty", bad), undefined, bad);
});
