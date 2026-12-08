import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CrmIntegrationsView,
  crmAccessNote,
  FreshsalesConnectForm,
  TwentyConnect,
  TwentyConnectForm,
} from "../src/components/integrations/CrmIntegrations";
import {
  CrmExportView,
  exportUnavailableHint,
} from "../src/components/integrations/CrmExportButton";
import {
  CRM_OAUTH_MESSAGE,
  parseCrmOAuthMessage,
  twentyOAuthErrorMessage,
  type CrmStatus,
} from "../src/lib/crm-api";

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
    freshsales: {
      connected: false,
      enabled: false,
      canManage: true,
      requiresReconnect: false,
      connection: null,
    },
    twenty: {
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
    freshsales: connected.providers.freshsales,
    twenty: connected.providers.twenty,
  },
};

const none: CrmStatus = {
  ...connected,
  activeCrm: null,
  providers: {
    salesforce: { ...connected.providers.salesforce, enabled: false },
    hubspot: connected.providers.hubspot,
    freshsales: connected.providers.freshsales,
    twenty: connected.providers.twenty,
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
      onConnectFreshsales={async () => null}
      onConnectTwenty={async () => null}
      onSignInTwenty={async () => null}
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
      eligible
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
  assert.doesNotMatch(
    html,
    /Client ID|Client Secret|Redirect URI|Static list ID|Save HubSpot settings/,
  );
});

test("settings shows one CRM integration heading with no explainer copy", () => {
  const html = integration(none);
  assert.match(html, />CRM integration<\/h2>/);
  assert.doesNotMatch(html, /Only one CRM can be enabled/);
  assert.match(html, /<ul class="divide-y/);
  assert.doesNotMatch(html, /data-locked/);
});

test("enabling one CRM grays out and disables the other card", () => {
  const html = integration(both);
  const [salesforce, hubspot] = html.split("</li>");
  assert.match(salesforce, /<li data-locked="true"[^>]*class="[^"]*opacity-50"/);
  assert.match(salesforce, /title="Turn off HubSpot to use Salesforce\."/);
  assert.match(salesforce, /role="switch"[^>]*disabled=""[^>]*aria-label="Enable Salesforce"/);
  assert.match(salesforce, /<button[^>]*disabled=""[^>]*>Disconnect<\/button>/);
  assert.match(hubspot, /<li class="flex [^"]*py-1\.5">/);
  assert.doesNotMatch(hubspot, /role="switch"[^>]*disabled=""[^>]*aria-label="Enable HubSpot"/);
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
  assert.equal(lead(connected, { eligible: false }), "");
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
  const companyUrl = "https://app.hubspot.com/contacts/123/record/0-2/789";
  openCrmRecord(
    { status: "exported", recordUrl: companyUrl, provider: "hubspot" },
    "hubspot",
    open,
  );
  assert.deepEqual(calls.at(-1), [companyUrl, "_blank", "noopener,noreferrer"]);
});

const freshworks: CrmStatus = {
  ...connected,
  activeCrm: "freshsales",
  providers: {
    salesforce: connected.providers.hubspot,
    hubspot: connected.providers.hubspot,
    freshsales: {
      connected: true,
      enabled: true,
      canManage: true,
      requiresReconnect: false,
      connection: { instanceUrl: "https://acme.myfreshworks.com/crm/sales" },
    },
    twenty: connected.providers.twenty,
  },
};

test("Freshworks row has the same Connect button and no inline form", () => {
  const html = integration(none);
  const row = html.split("</li>")[2];
  assert.match(row, /freshworks-logo\.png/);
  assert.match(row, /Freshworks Not connected/);
  assert.match(row, />Connect<\/button>/);
  assert.doesNotMatch(html, /API key/);
});

test("Freshworks modal form asks for the URL and a masked API key", () => {
  const html = renderToStaticMarkup(
    <FreshsalesConnectForm reconnect={false} onSubmit={async () => null} />,
  );

  assert.match(html, /<label[^>]*for="freshworks-url"[^>]*>CRM URL<\/label>/);
  assert.match(html, /id="freshworks-key" type="password"|type="password"[^>]*id="freshworks-key"/);
  assert.match(html, /Personal Settings → API Settings/);
  assert.match(html, /<button[^>]*type="submit"[^>]*disabled=""/);
});

test("connected Freshworks hides the key form and offers Disconnect", () => {
  const html = integration(freshworks);
  const card = html.split("</li>")[2];
  assert.match(card, /Freshworks Connected/);
  assert.doesNotMatch(card, /Freshworks API key/);
  assert.match(card, /Disconnect/);
  assert.match(card, /aria-label="Enable Freshworks"/);
});

test("Freshworks export shows Exported with a new-tab link to the deal", () => {
  const html = lead(
    {
      ...freshworks,
      export: {
        status: "exported",
        provider: "freshsales",
        recordUrl: "https://acme.myfreshworks.com/crm/sales/deals/701",
      },
    },
    { inline: true },
  );

  assert.match(html, /href="https:\/\/acme\.myfreshworks\.com\/crm\/sales\/deals\/701"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /View exported lead in Freshworks/);
});

test("Freshworks export button names the CRM", () => {
  assert.match(lead(freshworks), /aria-label="Export to Freshworks"/);
});

const twentyRecordId = "0b6c1f9e-3a51-4c2e-9d7a-6f1e2b3c4d5e";

const twenty: CrmStatus = {
  ...connected,
  activeCrm: "twenty",
  providers: {
    salesforce: connected.providers.hubspot,
    hubspot: connected.providers.hubspot,
    freshsales: connected.providers.freshsales,
    twenty: {
      connected: true,
      enabled: true,
      canManage: true,
      requiresReconnect: false,
      connection: { instanceUrl: "https://crm.acme.dev" },
    },
  },
};

test("Twenty row is fourth, with the same Connect button and no inline form", () => {
  const html = integration(none);
  const row = html.split("</li>")[3];
  assert.match(row, /data-crm-logo="twenty"/);
  assert.match(row, /Twenty Not connected/);
  assert.match(row, />Connect<\/button>/);
  assert.doesNotMatch(html, /Workspace URL/);
});

test("Twenty modal form asks for the workspace URL and a masked API key", () => {
  const html = renderToStaticMarkup(
    <TwentyConnectForm reconnect={false} onSubmit={async () => null} />,
  );

  assert.match(html, /<label[^>]*for="twenty-url"[^>]*>Workspace URL<\/label>/);
  assert.match(html, /placeholder="https:\/\/yourworkspace\.twenty\.com"/);
  assert.match(html, /id="twenty-key" type="password"|type="password"[^>]*id="twenty-key"/);
  assert.match(html, /Settings → APIs &amp; Webhooks \(Developers\) → Create API key/);
  assert.match(html, /companies, people, opportunities and notes/);
  assert.match(html, /<button[^>]*type="submit"[^>]*disabled=""/);
});

test("Twenty dialog leads with sign-in; the workspace URL is optional and no key is asked", () => {
  const html = renderToStaticMarkup(
    <TwentyConnect
      reconnect={false}
      onSignIn={async () => null}
      onSubmitKey={async () => null}
    />,
  );

  assert.match(html, /<label[^>]*for="twenty-workspace"[^>]*>Workspace URL \(optional\)<\/label>/);
  assert.match(html, /Leave blank for Twenty Cloud/);
  assert.match(html, /<button[^>]*type="submit"[^>]*>Sign in with Twenty<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*type="submit"[^>]*disabled=""/);
  assert.match(html, />Use an API key instead<\/button>/);
  assert.doesNotMatch(html, /type="password"/);
});

test("Twenty dialog says Reconnect when the sign-in was revoked", () => {
  const html = renderToStaticMarkup(
    <TwentyConnect reconnect onSignIn={async () => null} onSubmitKey={async () => null} />,
  );

  assert.match(html, />Reconnect with Twenty<\/button>/);
});

test("only a well-formed popup report is accepted", () => {
  type PopupData = { type: string; provider: string; result: string } | string | null;

  const event = (data: PopupData) => new MessageEvent("message", { data });

  assert.deepEqual(
    parseCrmOAuthMessage(event({ type: CRM_OAUTH_MESSAGE, provider: "twenty", result: "connected" })),
    { type: CRM_OAUTH_MESSAGE, provider: "twenty", result: "connected" },
  );
  assert.equal(parseCrmOAuthMessage(event({ type: "other", provider: "twenty", result: "connected" })), null);
  assert.equal(parseCrmOAuthMessage(event({ type: CRM_OAUTH_MESSAGE, provider: "hubspot", result: "connected" })), null);
  assert.equal(parseCrmOAuthMessage(event("connected")), null);
  assert.equal(parseCrmOAuthMessage(event(null)), null);
});

test("Twenty sign-in errors read as plain sentences", () => {
  assert.equal(twentyOAuthErrorMessage("authorization_denied"), "Twenty sign-in was cancelled.");
  assert.equal(
    twentyOAuthErrorMessage("different_twenty_workspace"),
    "Disconnect Twenty before connecting a different workspace.",
  );
  assert.equal(twentyOAuthErrorMessage("anything_else"), "Twenty sign-in did not complete. Please try again.");
});

test("connected Twenty offers Disconnect and Enable", () => {
  const card = integration(twenty).split("</li>")[3];
  assert.match(card, /Twenty Connected/);
  assert.match(card, /Disconnect/);
  assert.match(card, /aria-label="Enable Twenty"/);
});

test("Twenty export links Open in Twenty on the self-hosted workspace", () => {
  const recordUrl = `https://crm.acme.dev/object/opportunity/${twentyRecordId}`;

  const html = lead(
    { ...twenty, export: { status: "exported", provider: "twenty", recordUrl } },
    { inline: true },
  );

  assert.ok(html.includes(`href="${recordUrl}"`));
  assert.match(html, /target="_blank"/);
  assert.match(html, /Open in Twenty/);
  assert.match(html, /View exported lead in Twenty/);

  const block = lead({
    ...twenty,
    export: { status: "exported", provider: "twenty", recordUrl },
  });

  assert.match(block, /Exported to Twenty/);
  assert.match(block, />Open in Twenty </);
});

test("Twenty re-export says Already in Twenty", () => {
  const html = lead(
    {
      ...twenty,
      export: {
        status: "exported",
        provider: "twenty",
        alreadyExported: true,
        recordUrl: `https://crm.acme.dev/object/opportunity/${twentyRecordId}`,
      },
    },
    { inline: true },
  );

  assert.match(html, /Already in Twenty/);
  assert.doesNotMatch(html, /Open in Twenty/);
});

test("Twenty export link to another host is dropped", () => {
  const html = lead(
    {
      ...twenty,
      export: {
        status: "exported",
        provider: "twenty",
        recordUrl: `https://evil.example/object/opportunity/${twentyRecordId}`,
      },
    },
    { inline: true },
  );

  assert.doesNotMatch(html, /href=/);
  assert.match(html, />Exported</);
});

test("new tab opens a self-hosted Twenty record only for the connected workspace", async () => {
  const { openCrmRecord } = await import("../src/lib/crm-record-tab");
  const calls: string[][] = [];
  const open = (...args: string[]) => calls.push(args);
  const recordUrl = `https://crm.acme.dev/object/opportunity/${twentyRecordId}`;
  const result = { status: "exported" as const, recordUrl, provider: "twenty" as const };
  openCrmRecord(result, "twenty", open);
  openCrmRecord(result, "twenty", open, "https://other.acme.dev");
  assert.equal(calls.length, 0);
  openCrmRecord(result, "twenty", open, "https://crm.acme.dev");
  assert.deepEqual(calls, [[recordUrl, "_blank", "noopener,noreferrer"]]);
});

test("a user with no team sees only the team link, not the owner line", () => {
  const html = integration({ ...connected, teamAvailable: false, canManage: false });
  assert.match(html, /href="\/settings\/team"[^>]*>Set up your team<\/a> to connect a CRM\./);
  assert.doesNotMatch(html, /team owner manages/);
  assert.equal(crmAccessNote({ ...connected, teamAvailable: false, canManage: false }), null);
});

test("a teammate sees who manages CRMs and where leads export, with no controls", () => {
  const teammate = { ...connected, canManage: false };
  const html = integration(teammate);
  assert.match(html, /Your team owner manages these connections\. Leads export to Salesforce\./);
  assert.doesNotMatch(html, /role="switch"|>Connect<|>Disconnect</);
  assert.equal(
    crmAccessNote({ ...none, canManage: false }),
    "Your team owner manages these connections. No CRM is enabled for export yet.",
  );
  assert.equal(crmAccessNote(connected), null);
});

test("export hint sends a teammate to the owner, and an owner to Settings", () => {
  const teammate = { ...none, canManage: false };
  assert.equal(exportUnavailableHint(none), "Enable a CRM in Settings before exporting leads.");
  assert.equal(exportUnavailableHint(teammate), "Ask your team owner to enable a CRM before exporting leads.");

  const stale: CrmStatus = {
    ...connected,
    providers: {
      ...connected.providers,
      salesforce: { ...connected.providers.salesforce, requiresReconnect: true },
    },
  };

  assert.equal(exportUnavailableHint(stale), "Reconnect Salesforce in Settings before exporting leads.");
  assert.equal(
    exportUnavailableHint({ ...stale, canManage: false }),
    "Ask your team owner to reconnect Salesforce before exporting leads.",
  );

  const disconnected: CrmStatus = {
    ...both,
    providers: { ...both.providers, hubspot: { ...both.providers.hubspot, connected: false } },
  };

  assert.equal(exportUnavailableHint(disconnected), "Connect HubSpot in Settings before exporting leads.");
  assert.equal(exportUnavailableHint(connected), "");
});
