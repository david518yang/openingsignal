import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CrmIntegrationsView } from "../src/components/integrations/CrmIntegrations";
import { CrmExportView } from "../src/components/integrations/CrmExportButton";
import type { CrmStatus } from "../src/lib/crm-api";

const connected: CrmStatus = {
  featureEnabled: true,
  pilotAdmin: true,
  teamAvailable: true,
  canManage: true,
  activeCrm: "salesforce",
  providers: {
    salesforce: {
      connected: true,
      enabled: true,
      canManage: true,
      requiresReconnect: false,
      connection: { orgId: "00D000000000001AAA" },
    },
    hubspot: {
      connected: false,
      enabled: false,
      canManage: true,
      requiresReconnect: false,
      connection: null,
    },
  },
};
const both: CrmStatus = {
  ...connected,
  activeCrm: "hubspot",
  providers: {
    salesforce: { ...connected.providers.salesforce, enabled: false },
    hubspot: {
      connected: true,
      enabled: true,
      canManage: true,
      requiresReconnect: false,
      connection: { portalId: "12345678" },
    },
  },
};
const none: CrmStatus = {
  ...connected,
  activeCrm: null,
  providers: {
    salesforce: { ...connected.providers.salesforce, enabled: false },
    hubspot: connected.providers.hubspot,
  },
};
const noop = () => {};
function integration(status: CrmStatus, overrides = {}) {
  return renderToStaticMarkup(
    <CrmIntegrationsView
      status={status}
      loading={false}
      busy={null}
      enabling={null}
      error=""
      onConnect={noop}
      onDisconnect={noop}
      onEnable={noop}
      onReload={noop}
      {...overrides}
    />,
  );
}
function lead(status: CrmStatus, overrides = {}) {
  return renderToStaticMarkup(
    <CrmExportView
      status={status}
      loading={false}
      exporting={false}
      onExport={noop}
      onCheck={noop}
      {...overrides}
    />,
  );
}

test("settings lists Salesforce and HubSpot with Enable toggles", () => {
  const html = integration(connected);
  assert.match(html, /Salesforce/);
  assert.match(html, /HubSpot/);
  assert.match(html, /aria-label="Enable Salesforce"/);
  assert.match(html, /aria-label="Enable HubSpot"/);
  assert.match(html, /hubspot-logo-captain\.png/);
  assert.match(html, /<svg/);
  assert.match(html, /Salesforce Connected/);
  assert.match(html, /HubSpot Not connected/);
  assert.match(html, />Connect<\/button>/);
  assert.match(html, /Disconnect/);
});

test("only a connected CRM can be enabled", () => {
  const html = integration(connected);
  assert.match(html, /role="switch"[^>]*disabled=""[^>]*aria-label="Enable HubSpot"/);
  assert.match(html, /role="switch"[^>]*aria-checked="true"[^>]*aria-label="Enable Salesforce"/);
  assert.doesNotMatch(html, /role="switch"[^>]*disabled=""[^>]*aria-label="Enable Salesforce"/);
});

test("enabling one CRM is reflected as the only active toggle", () => {
  const salesforceOn = integration(connected);
  assert.match(salesforceOn, /role="switch"[^>]*aria-checked="true"[^>]*aria-label="Enable Salesforce"/);
  assert.match(salesforceOn, /role="switch"[^>]*aria-checked="false"[^>]*aria-label="Enable HubSpot"/);
  const hubspotOn = integration(both);
  assert.match(hubspotOn, /role="switch"[^>]*aria-checked="true"[^>]*aria-label="Enable HubSpot"/);
  assert.match(hubspotOn, /role="switch"[^>]*aria-checked="false"[^>]*aria-label="Enable Salesforce"/);
});

test("export button uses the active CRM logo and label", () => {
  assert.match(lead(connected), /aria-label="Export to Salesforce"/);
  assert.match(lead(connected), /<svg/);
  assert.match(lead(both), /aria-label="Export to HubSpot"/);
  assert.match(lead(both), /hubspot-logo-captain\.png/);
  assert.match(lead(both), />Export<\/span>/);
});

test("neither-active export is disabled in a neutral state", () => {
  const html = lead(none);
  assert.match(html, /aria-label="Export unavailable"/);
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /aria-label="Export to Salesforce"|aria-label="Export to HubSpot"/);
});

test("prechecked eligibility shows a disabled action before lead status arrives", () => {
  const html = renderToStaticMarkup(
    <CrmExportView status={null} eligible loading exporting={false} onExport={noop} onCheck={noop} inline />,
  );
  assert.match(html, /aria-label="Checking CRM"/);
  assert.match(html, /disabled=""/);
  assert.match(html, />Export<\/span>/);
  assert.equal(
    renderToStaticMarkup(
      <CrmExportView status={null} loading exporting={false} onExport={noop} onCheck={noop} />,
    ),
    "",
  );
});

test("HubSpot exported state shows a safe record link", () => {
  const html = lead({
    ...both,
    export: {
      status: "exported",
      provider: "hubspot",
      recordId: "456",
      recordUrl: "https://app.hubspot.com/contacts/12345678/contact/456",
    },
  });
  assert.match(html, /Exported to HubSpot/);
  assert.match(html, /View in HubSpot/);
  assert.match(html, /href="https:\/\/app\.hubspot\.com\/contacts\/12345678\/contact\/456"/);
});

test("ordinary accounts never see CRM controls", () => {
  const hidden: CrmStatus = {
    ...connected,
    featureEnabled: false,
    activeCrm: null,
  };
  assert.doesNotMatch(integration(hidden), /Salesforce|HubSpot|Connect|Disconnect/);
  assert.equal(lead(hidden), "");
});

test("new tab opens only after a successful HubSpot export with a safe record URL", async () => {
  const { openCrmRecord } = await import("../src/lib/crm-record-tab");
  const calls: string[][] = [];
  const open = (...args: string[]) => calls.push(args);
  const recordUrl = "https://app.hubspot.com/contacts/123/contact/456";
  openCrmRecord({ status: "pending", recordUrl, provider: "hubspot" }, "hubspot", open);
  openCrmRecord(
    { status: "exported", recordUrl: "https://evil.com/contacts/123/contact/456", provider: "hubspot" },
    "hubspot",
    open,
  );
  assert.equal(calls.length, 0);
  openCrmRecord({ status: "exported", recordUrl, provider: "hubspot" }, "hubspot", open);
  assert.deepEqual(calls, [[recordUrl, "_blank", "noopener,noreferrer"]]);
});

test("HubSpot card shows app credential fields with a masked, write-only secret", () => {
  const configured: CrmStatus = {
    ...both,
    providers: {
      ...both.providers,
      hubspot: {
        ...both.providers.hubspot,
        settings: {
          clientId: "11111111-2222-3333-4444-555555555555",
          clientSecretSet: true,
          redirectUri: "https://api.openingsignal.com/api/integrations/hubspot/connect",
          staticListId: "123",
          source: "team",
        },
      },
    },
  };
  const save = async () => null;
  const html = integration(configured, { onSaveHubSpotSettings: save });
  assert.match(html, /HubSpot app credentials/);
  assert.match(html, /id="hubspot-client-id"[^>]*value="11111111-2222-3333-4444-555555555555"/);
  assert.match(html, /<input[^>]*type="password"[^>]*id="hubspot-client-secret"/);
  assert.match(html, /autoComplete="new-password"|autocomplete="new-password"/i);
  assert.match(html, /configured — leave blank to keep/);
  assert.doesNotMatch(html, /id="hubspot-client-secret"[^>]*value="[^"]+"/);
  assert.match(
    html,
    /id="hubspot-redirect-uri"[^>]*value="https:\/\/api\.openingsignal\.com\/api\/integrations\/hubspot\/connect"/,
  );
  assert.match(html, /id="hubspot-static-list-id"[^>]*value="123"/);
  assert.match(html, /Save HubSpot settings/);
  assert.match(html, /hubspot-logo-captain\.png/);
});

test("HubSpot credential fields default the redirect URI and hide from non-managers", () => {
  const save = async () => null;
  const fresh = integration(connected, { onSaveHubSpotSettings: save });
  assert.match(
    fresh,
    /id="hubspot-redirect-uri"[^>]*value="https:\/\/api\.openingsignal\.com\/api\/integrations\/hubspot\/connect"/,
  );
  assert.match(fresh, /id="hubspot-client-id"[^>]*value=""/);
  assert.match(fresh, /placeholder="Client secret"/);
  assert.doesNotMatch(fresh, /configured — leave blank/);
  // Without a save handler (or without manage rights) the fields are absent.
  assert.doesNotMatch(integration(connected), /hubspot-client-secret/);
  const viewer: CrmStatus = { ...connected, canManage: false };
  assert.doesNotMatch(
    integration(viewer, { onSaveHubSpotSettings: save }),
    /hubspot-client-secret/,
  );
});
