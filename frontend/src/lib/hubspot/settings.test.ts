import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_HUBSPOT_REDIRECT_URI,
  hubspotRedirectUriFor,
  hubspotSettingsForm,
  hubspotSettingsFormProblem,
  hubspotSettingsPatch,
  isEmptyPatch,
  normalizeHubSpotSettings,
  parseHubSpotSettingsBody,
  patchTouchesCredentials,
  redactHubSpotSecret,
  redirectUriProblem,
  type HubSpotSettings,
} from "./settings";

const stored: HubSpotSettings = {
  clientId: "11111111-2222-3333-4444-555555555555",
  clientSecretSet: true,
  redirectUri: DEFAULT_HUBSPOT_REDIRECT_URI,
  staticListId: "123",
  source: "team",
};

test("default redirect URI is the CRM origin + connect path", () => {
  assert.equal(
    DEFAULT_HUBSPOT_REDIRECT_URI,
    "https://api.openingsignal.com/api/integrations/hubspot/connect",
  );
  assert.equal(hubspotRedirectUriFor(null), DEFAULT_HUBSPOT_REDIRECT_URI);
  assert.equal(
    hubspotRedirectUriFor("https://crm.example.test/some/path"),
    "https://crm.example.test/api/integrations/hubspot/connect",
  );
  assert.equal(
    hubspotRedirectUriFor("http://localhost:8080"),
    "http://localhost:8080/api/integrations/hubspot/connect",
  );
  assert.equal(hubspotRedirectUriFor("http://evil.example"), DEFAULT_HUBSPOT_REDIRECT_URI);
  assert.equal(hubspotRedirectUriFor("not a url"), DEFAULT_HUBSPOT_REDIRECT_URI);
});

test("redirect URI must be https (or localhost http) with no query, hash or credentials", () => {
  assert.equal(redirectUriProblem(DEFAULT_HUBSPOT_REDIRECT_URI), null);
  assert.equal(redirectUriProblem("http://localhost:3000/api/integrations/hubspot/connect"), null);
  assert.match(redirectUriProblem("http://api.openingsignal.com/x") ?? "", /https/);
  assert.match(redirectUriProblem("https://u:p@api.openingsignal.com/x") ?? "", /credentials/);
  assert.match(redirectUriProblem("https://api.openingsignal.com/x?y=1") ?? "", /query/);
  assert.match(redirectUriProblem("javascript:alert(1)") ?? "", /https/);
  assert.match(redirectUriProblem("nope") ?? "", /absolute/);
});

test("normalizeHubSpotSettings reads the masked contract and never the secret", () => {
  const settings = normalizeHubSpotSettings({
    settings: {
      client_id: " abc ",
      client_secret: "SHOULD-NEVER-BE-READ",
      client_secret_set: true,
      redirect_uri: DEFAULT_HUBSPOT_REDIRECT_URI,
      static_list_id: "123",
      source: "team",
    },
  });
  assert.deepEqual(settings, {
    clientId: "abc",
    clientSecretSet: true,
    redirectUri: DEFAULT_HUBSPOT_REDIRECT_URI,
    staticListId: "123",
    source: "team",
  });
  assert.ok(!JSON.stringify(settings).includes("SHOULD-NEVER"));
  // Flat / camelCase / legacy stub shapes.
  assert.equal(normalizeHubSpotSettings({ clientId: "x", clientSecretSet: false })?.clientId, "x");
  assert.deepEqual(normalizeHubSpotSettings({ ok: true, static_list_id: "9" }), {
    clientId: "",
    clientSecretSet: false,
    redirectUri: "",
    staticListId: "9",
    source: null,
  });
  // has_client_secret is not the contract; only client_secret_set counts.
  assert.equal(
    normalizeHubSpotSettings({ client_id: "x", has_client_secret: true })?.clientSecretSet,
    false,
  );
  assert.equal(normalizeHubSpotSettings({ connected: true }), null);
  assert.equal(normalizeHubSpotSettings(null), null);
  assert.equal(normalizeHubSpotSettings("nope"), null);
});

test("form seeds from masked settings with a blank secret and default redirect", () => {
  assert.deepEqual(hubspotSettingsForm(null), {
    clientId: "",
    clientSecret: "",
    redirectUri: DEFAULT_HUBSPOT_REDIRECT_URI,
    staticListId: "",
  });
  const form = hubspotSettingsForm(stored);
  assert.equal(form.clientId, stored.clientId);
  assert.equal(form.clientSecret, "");
  assert.equal(form.staticListId, "123");
});

test("patch sends only changed fields and never clears an untouched secret", () => {
  const untouched = hubspotSettingsPatch(hubspotSettingsForm(stored), stored);
  assert.deepEqual(untouched, {});
  assert.ok(isEmptyPatch(untouched));

  const rotated = hubspotSettingsPatch(
    { ...hubspotSettingsForm(stored), clientSecret: " new-secret " },
    stored,
  );
  assert.deepEqual(rotated, { client_secret: "new-secret" });
  assert.ok(patchTouchesCredentials(rotated));

  const listOnly = hubspotSettingsPatch(
    { ...hubspotSettingsForm(stored), staticListId: "" },
    stored,
  );
  assert.deepEqual(listOnly, { static_list_id: null });
  assert.ok(!patchTouchesCredentials(listOnly));

  const fresh = hubspotSettingsPatch(
    {
      clientId: "id",
      clientSecret: "sec",
      redirectUri: DEFAULT_HUBSPOT_REDIRECT_URI,
      staticListId: "",
    },
    null,
  );
  assert.deepEqual(fresh, {
    client_id: "id",
    client_secret: "sec",
    redirect_uri: DEFAULT_HUBSPOT_REDIRECT_URI,
  });
});

test("form validation requires a secret with a new client id, but not when one is stored", () => {
  const base = hubspotSettingsForm(null);
  assert.match(
    hubspotSettingsFormProblem({ ...base, clientId: "id" }, null) ?? "",
    /Client Secret/,
  );
  assert.equal(
    hubspotSettingsFormProblem({ ...base, clientId: "id", clientSecret: "s" }, null),
    null,
  );
  assert.equal(
    hubspotSettingsFormProblem(hubspotSettingsForm(stored), stored),
    null,
  );
  assert.match(
    hubspotSettingsFormProblem({ ...base, clientSecret: "s" }, null) ?? "",
    /Client ID/,
  );
  assert.match(
    hubspotSettingsFormProblem({ ...base, clientId: "a b", clientSecret: "s" }, null) ?? "",
    /spaces/,
  );
  assert.match(
    hubspotSettingsFormProblem(
      { ...base, clientId: "id", clientSecret: "s", redirectUri: "http://x.test/cb" },
      null,
    ) ?? "",
    /https/,
  );
  assert.match(
    hubspotSettingsFormProblem(
      { ...base, clientId: "id", clientSecret: "s", redirectUri: "" },
      null,
    ) ?? "",
    /Redirect URI/,
  );
});

test("server body parser keeps omitted fields omitted and maps blanks to null", () => {
  assert.deepEqual(parseHubSpotSettingsBody({ static_list_id: " 42 " }), {
    patch: { static_list_id: "42" },
  });
  assert.deepEqual(
    parseHubSpotSettingsBody({
      client_id: "id",
      client_secret: "sec",
      redirect_uri: DEFAULT_HUBSPOT_REDIRECT_URI,
      static_list_id: "",
      unknown: "dropped",
    }),
    {
      patch: {
        client_id: "id",
        client_secret: "sec",
        redirect_uri: DEFAULT_HUBSPOT_REDIRECT_URI,
        static_list_id: null,
      },
    },
  );
  assert.deepEqual(parseHubSpotSettingsBody({ client_secret: null }), {
    patch: { client_secret: null },
  });
  assert.ok("error" in parseHubSpotSettingsBody(null));
  assert.ok("error" in parseHubSpotSettingsBody([]));
  assert.ok("error" in parseHubSpotSettingsBody({ client_secret: 5 }));
  assert.ok("error" in parseHubSpotSettingsBody({ static_list_id: 5 }));
  assert.ok("error" in parseHubSpotSettingsBody({ client_id: "a b" }));
  assert.ok("error" in parseHubSpotSettingsBody({ redirect_uri: "http://x.test/cb" }));
});

test("redactHubSpotSecret strips every secret key at any depth", () => {
  const cleaned = redactHubSpotSecret({
    settings: {
      client_id: "id",
      client_secret: "LEAK",
      clientSecret: "LEAK",
      client_secret_encrypted: "os1:LEAK",
      client_secret_set: true,
      nested: [{ client_secret: "LEAK", keep: 1 }],
    },
    error: null,
  });
  const text = JSON.stringify(cleaned);
  assert.ok(!text.includes("LEAK"));
  assert.deepEqual(cleaned, {
    settings: {
      client_id: "id",
      client_secret_set: true,
      nested: [{ keep: 1 }],
    },
    error: null,
  });
  assert.equal(redactHubSpotSecret("plain"), "plain");
  assert.equal(redactHubSpotSecret(null), null);
});
