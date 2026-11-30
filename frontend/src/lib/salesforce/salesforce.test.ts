import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  config,
  pilotConfig,
  CrmError,
  exportLeadId,
  parseCrmExportBody,
  decrypt,
  encrypt,
  hash,
  instanceUrl,
  leadPayload,
  pkce,
  type SalesforceConfig,
} from "./core";
import { SalesforceClient } from "./client";
import {
  SalesforceService,
  exportMetadata,
  connectionMetadata,
} from "./service";
import { authenticatedTeam } from "./access";
import { canonicalLead, leadAccessForContext } from "./lead";
import type { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import type { Connection, ExportRow, OAuthState, Store } from "./store";
import type { SupabaseClient } from "@supabase/supabase-js";

const settings: SalesforceConfig = {
  pilot: {
    adminUserIds: ["dddddddd-dddd-dddd-dddd-dddddddddddd"],
    teamId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  },
  clientId: "client",
  clientSecret: "secret",
  redirectUri: "http://localhost:3000/api/integrations/salesforce/callback",
  appOrigin: "http://localhost:3000",
  loginBaseUrl: "https://login.salesforce.com",
  apiVersion: "67.0",
  encryptionKey: Buffer.alloc(32, 7),
};

const context = {
  teamId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  userId: "dddddddd-dddd-dddd-dddd-dddddddddddd",
  pilotAdmin: true,
  canManage: true,
};

const lead = {
  id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  restaurant_name: "Test Restaurant",
  address: "1 Main Street",
  city: "Oakland",
  state: "CA",
  zip_code: "94612",
  phone_numbers: [{ number: "5551234567" }],
  operational_status: "opening_soon",
  lead_analysis_json: { brief: "Opening this fall." },
};

const sfId = "00Q000000000001AAA",
  orgId = "00D000000000001AAA",
  userId = "005000000000001AAA";

const tokens = {
  access_token: "access-secret",
  refresh_token: "refresh-secret",
  instance_url: "https://example.my.salesforce.com",
  id: `https://login.salesforce.com/id/${orgId}/${userId}`,
};

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function fetchSequence(...results: (Response | Error)[]) {
  const calls: { url: string; init: RequestInit }[] = [];

  const fn = async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init: init! });
    const result = results.shift();

    if (result instanceof Error) throw result;

    if (!result) throw Error("unexpected request");

    return result;
  };

  return { fetcher: fn as typeof fetch, calls };
}

class MemoryStore implements Store {
  current: Connection | null = null;
  states: OAuthState[] = [];
  exports: ExportRow[] = [];
  isOwner = true;
  locked = false;
  failFinish = false;
  async connection(team: string) {
    return this.current?.team_id === team ? { ...this.current } : null;
  }
  async lock(team: string, operation: string) {
    if (this.locked || this.current?.team_id !== team) return null;
    this.locked = true;
    this.current.operation_id = operation;

    return { ...this.current };
  }
  async release() {
    this.locked = false;
  }
  async updateConnection(_connection: Connection, patch: Partial<Connection>) {
    Object.assign(this.current!, patch);
  }
  async insertConnection(connection: Connection) {
    this.current = { ...connection };
  }
  async putState(state: OAuthState) {
    this.states.push(state);
  }
  async consumeState(state: string, browser: string) {
    const i = this.states.findIndex(
      (s) =>
        s.state_hash === state &&
        s.browser_hash === browser &&
        Date.parse(s.expires_at) > Date.now(),
    );

    return i < 0 ? null : this.states.splice(i, 1)[0];
  }
  async owner() {
    return this.isOwner;
  }
  async exported(team: string, connection: string, id: string) {
    return (
      this.exports.find(
        (e) =>
          e.team_id === team &&
          e.crm_connection_id === connection &&
          e.opening_signal_lead_id === id,
      ) || null
    );
  }
  async reserve(row: ExportRow) {
    const old = await this.exported(
      row.team_id,
      row.crm_connection_id,
      row.opening_signal_lead_id,
    );

    if (old) {
      if (old.status !== "failed") return false;
      row.id = old.id;
      Object.assign(old, { status: "pending" });

      return true;
    }

    this.exports.push({ ...row });

    return true;
  }
  async finish(row: ExportRow, patch: Partial<ExportRow>) {
    if (this.failFinish) throw Error("database outage");
    Object.assign(this.exports.find((e) => e.id === row.id)!, patch);
  }
  connect() {
    this.current = {
      id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      team_id: context.teamId,
      salesforce_org_id: orgId,
      salesforce_user_id: userId,
      instance_url: tokens.instance_url,
      access_token_encrypted: encrypt(
        tokens.access_token,
        settings.encryptionKey,
        context.teamId,
      ),
      refresh_token_encrypted: encrypt(
        tokens.refresh_token,
        settings.encryptionKey,
        context.teamId,
      ),
      scopes: "api refresh_token",
      connected_by_user_id: context.userId,
      status: "connected",
    };

    return this;
  }
}

function setup(...results: (Response | Error)[]) {
  const store = new MemoryStore().connect(),
    http = fetchSequence(...results);

  return {
    store,
    http,
    service: new SalesforceService(
      store,
      settings,
      new SalesforceClient(settings, http.fetcher),
    ),
  };
}

const rejectsCode = (code: string) => (error: unknown) =>
  error instanceof CrmError && error.code === code;

test("PKCE uses a fresh verifier and S256 challenge", () => {
  const a = pkce(),
    b = pkce();

  assert.notEqual(a.verifier, b.verifier);
  assert.equal(a.verifier.length, 43);
  assert.equal(
    a.challenge,
    createHash("sha256").update(a.verifier).digest("base64url"),
  );
});

test("AES-GCM tokens use random IV and cannot cross teams or keys", () => {
  const one = encrypt("secret", settings.encryptionKey, "a"),
    two = encrypt("secret", settings.encryptionKey, "a");

  assert.notEqual(one, two);
  assert.equal(decrypt(one, settings.encryptionKey, "a"), "secret");
  assert.throws(() => decrypt(one, settings.encryptionKey, "b"));
  assert.throws(() => decrypt(one, Buffer.alloc(32), "a"));
  assert.ok(!one.includes("secret"));
});

test("instance URL blocks SSRF, credentials, redirects and deceptive hosts", () => {
  for (const url of [
    "http://example.salesforce.com",
    "https://salesforce.com.evil.test",
    "https://127.0.0.1",
    "https://example.salesforce.com/path",
    "https://u:p@example.salesforce.com",
    "https://example.salesforce.com:8443",
  ])
    assert.throws(() => instanceUrl(url));
  assert.equal(instanceUrl(tokens.instance_url), tokens.instance_url);
});

test("configuration requires explicit secure cross-subdomain cookie scope", () => {
  const env = {
    NEXT_PUBLIC_APP_URL: "https://openingsignal.com",
    SALESFORCE_CLIENT_ID: "id",
    SALESFORCE_CLIENT_SECRET: "secret",
    SALESFORCE_REDIRECT_URI:
      "https://api.openingsignal.com/integrations/salesforce/callback",
    SALESFORCE_TOKEN_ENCRYPTION_KEY: settings.encryptionKey.toString("base64"),
  };

  assert.throws(() => config(env));
  assert.equal(
    config({ ...env, SALESFORCE_COOKIE_DOMAIN: "openingsignal.com" })
      .cookieDomain,
    "openingsignal.com",
  );
  assert.throws(() => config({ ...env, SALESFORCE_COOKIE_DOMAIN: "com" }));
});

test("restaurant export keeps phone in its field and description focused on status and people", () => {
  const payload = leadPayload({ ...lead, operational_status: "pre_open", people: [
    { name: "Troy Guard", role: "owner", phone: "720-555-0101" },
    { name: "Pat Landlord", role: "property_owner" },
  ], phone_numbers: JSON.stringify(["(720) 585-3900", {phone: "303-555-0123"}, {number: "(720) 585-3900"}, {number:"Unknown"}]) });

  assert.equal(payload.Company, "Test Restaurant");
  assert.equal(payload.LastName, "Test Restaurant");
  assert.equal(payload.Phone, "(720) 585-3900");
  assert.match(payload.Description, /Operational status: pre open/);
  assert.match(payload.Description, /Troy Guard/);
  assert.doesNotMatch(payload.Description, /Pat Landlord|\[object Object\]/);
  assert.doesNotMatch(payload.Description, /Phone|720|303/);
  assert.equal(payload.LeadSource, "OpeningSignal");
  assert.equal(payload.State, undefined);
  assert.equal(payload.Status, undefined);
});

test("restaurant export preserves operator labels and handles missing details", () => {
  const operator = leadPayload({restaurant_name: "HashTAG", people:[{name:"Troy Guard",role:"operator"}]});
  assert.match(operator.Description, /Troy Guard \(operator\)/);
  assert.equal(operator.Owner_Name__c, "Troy Guard");
  const empty = leadPayload({restaurant_name:" El Piñon "});
  assert.equal(empty.Company,"El Piñon");
  assert.equal(empty.Phone, undefined);
  assert.equal(empty.Description, undefined);
  assert.equal(leadPayload({restaurant_name:"Test",operational_status:"Not available"}).Description, undefined);
  const long = leadPayload({ restaurant_name: "x".repeat(300) });
  assert.equal(long.Company.length, 255);
  assert.equal(long.LastName.length, 80);
  assert.throws(() => leadPayload({ id: lead.id }));
  assert.throws(() => leadPayload({ restaurant_name: "  " }));
});

test("custom Salesforce fields use exact API names and restricted status values", () => {
  for (const [source, expected] of [["pre_open", "pre open"], [" NEWLY_OPERATIONAL ", "newly operational"], ["Pre  Open", "pre open"]]) {
    const payload = leadPayload({ restaurant_name: "Test", operational_status: source,
      people: [{ name: "Maria Garcia", role: "co_owner" }, { name: "Pat Smith", role: "property_owner" }],
      lead_analysis_json: { concept: { cuisine: ["mexican", "seafood"] } },
    });

    assert.equal(payload.operational_status__c, expected);
    assert.equal(payload.Owner_Name__c, "Maria Garcia");
    assert.equal(payload.Cuisine__c, "Mexican, Seafood");
    assert.equal(payload.OwnerId, undefined);
    assert.equal(payload.Status, undefined);
  }

  for (const status of [undefined, "unknown", "closed", "operational", "pre open, newly operational"]) {
    const payload = leadPayload({ restaurant_name: "Test", operational_status: status });
    assert.equal(payload.operational_status__c, undefined);
    assert.equal(payload.Owner_Name__c, undefined);
    assert.equal(payload.Cuisine__c, undefined);
  }
});

test("Company uses the saved entity while LastName keeps restaurant identity", () => {
  const payload = leadPayload({ restaurant_name: "HashTAG", business_entity_name: "  TAG Restaurant Group LLC  " });
  assert.equal(payload.Company, "TAG Restaurant Group LLC");
  assert.equal(payload.LastName, "HashTAG");
  assert.equal(leadPayload({ restaurant_name: "HashTAG", business_entity_name: " " }).Company, "HashTAG");
});

test("address exports street, city, postal code and paired Salesforce state/country codes", () => {
  const payload = leadPayload({restaurant_name:"Upstairs at The Warbler",address:"1923 St Charles Ave, New Orleans, LA 70130",city:"New Orleans",state:"LA",zip_code:"70130"});
  assert.equal(payload.Street,"1923 St Charles Ave");
  assert.equal(payload.City,"New Orleans");
  assert.equal(payload.PostalCode,"70130");
  assert.equal(payload.StateCode,"LA");
  assert.equal(payload.CountryCode,"US");
  assert.equal(payload.State,undefined);
  assert.equal(payload.Country,undefined);
  assert.equal(leadPayload({restaurant_name:"Test",state:" california "}).StateCode,"CA");
  const partial = leadPayload({restaurant_name:"Test",city:"New Orleans",address:"Address pending",state:"unknown"});
  assert.equal(partial.City,"New Orleans");

  for (const field of ["Street","PostalCode","StateCode","CountryCode"]) assert.equal(partial[field],undefined);
  const missing = leadPayload({restaurant_name:"Test"});

  for (const field of ["Street","City","PostalCode","StateCode","CountryCode"]) assert.equal(missing[field],undefined);
});

test("multiple partners and founders populate owner names without duplicating or clipping people", () => {
  const payload = leadPayload({restaurant_name:"Upstairs at The Warbler", people:[
    {name:"Neal Bodenheimer",role:"food and beverage partner"},
    {name:"Kirk Estopinal",role:"food and beverage partner"},
    {name:"Neal Bodenheimer",role:"founder"},
    {name:"Pat Landlord",role:"property_owner"},
    {name:"Alex Smith",role:"registered_agent"},
  ]});

  assert.equal(payload.Owner_Name__c, "Neal Bodenheimer; Kirk Estopinal");
  assert.equal(payload.Description.split("Neal Bodenheimer").length, 2);
  assert.match(payload.Description, /Kirk Estopinal \(food and beverage partner\)/);
  assert.doesNotMatch(payload.Description, /Landlord|Alex Smith|Not available/);
  const longName = "Alexandra " + "Montgomery".repeat(5);
  const long = leadPayload({restaurant_name:"Test",people:[{name:longName,role:"owner"}]});
  assert.equal(long.Owner_Name__c, undefined);
  assert.ok(long.Description.includes(longName));
});

test("Email prefers a business address, includes contact emails and skips invalid values", () => {
  const payload = leadPayload({ restaurant_name: "Test", emails: JSON.stringify([
    {email:"maria@example.com",person:"Maria Garcia"}, {address:" hello@example.com "},
    {address:"HELLO@example.com"}, {address:"not an email"},
  ]), people: [{name:"Troy Guard",role:"operator",email:"troy@example.com"}] });

  assert.equal(payload.Email, "hello@example.com");
  assert.equal(payload.Owner_Name__c, "Troy Guard");
  assert.doesNotMatch(payload.Description, /@|Email addresses/);
  assert.doesNotMatch(payload.Description, /HELLO@example.com|not an email/);
  assert.equal(leadPayload({restaurant_name:"Test",people:[{name:"Maria Garcia",role:"owner",email:"maria@example.com"}]}).Email,"maria@example.com");
  const long = "a".repeat(70) + "@example.com";
  const missing = leadPayload({restaurant_name:"Test",emails:[{address:long}]});
  assert.equal(missing.Email, undefined);
  assert.equal(missing.Description, undefined);
  assert.equal(leadPayload({restaurant_name:"Test",emails:"broken JSON"}).Email,undefined);
});

test("custom text respects 50 character limits and retains full detail in Description", () => {
  const names = ["Maria Garcia", "Robert Johnson", "Elizabeth Williams", "Michael Anderson"];
  const cuisine = "a".repeat(49) + "🍜" + "b".repeat(10);

  const payload = leadPayload({ restaurant_name: "Test", people: names.map(name => ({ name, role: "owner" })),
    lead_analysis_json: { concept: { cuisine: [cuisine] } },
  });

  assert.equal(payload.Owner_Name__c, "Maria Garcia; Robert Johnson (+2 more)");
  assert.ok(payload.Owner_Name__c.length <= 50);
  assert.equal(payload.Cuisine__c.length, 49);

  for (const name of names) assert.ok(payload.Description.includes(`${name} (owner)`));
  assert.doesNotMatch(payload.Description, /Cuisine|🍜/);
  assert.equal(leadPayload({restaurant_name:"Test",lead_analysis_json:"malformed"}).Cuisine__c, undefined);
});

test("connect is owner-only and stores hashed state, encrypted verifier, browser binding", async () => {
  const { service, store } = setup();
  await assert.rejects(
    service.connect({ ...context, canManage: false }),
    rejectsCode("forbidden"),
  );

  const result = await service.connect(context),
    url = new URL(result.authorizationUrl);

  assert.equal(url.searchParams.get("scope"), "api refresh_token");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(
    store.states[0].state_hash,
    hash(url.searchParams.get("state")!),
  );
  assert.equal(store.states[0].browser_hash, hash(result.browser));
  assert.ok(!JSON.stringify(result).includes("clientSecret"));
});

test("callback rejects invalid, expired and wrong-browser state before HTTP", async () => {
  const { service, store, http } = setup();

  const started = await service.connect(context),
    state = new URL(started.authorizationUrl).searchParams.get("state");

  await assert.rejects(
    service.callback("bad", started.browser, "code", false),
    rejectsCode("invalid_state"),
  );
  await assert.rejects(
    service.callback(state, "wrong", "code", false),
    rejectsCode("invalid_state"),
  );
  store.states[0].expires_at = new Date(0).toISOString();
  await assert.rejects(
    service.callback(state, started.browser, "code", false),
    rejectsCode("invalid_state"),
  );
  assert.equal(http.calls.length, 0);
});

test("callback exchanges code+secret+verifier once and persists encrypted team connection", async () => {
  const { service, store, http } = setup(response(tokens));

  const start = await service.connect(context),
    state = new URL(start.authorizationUrl).searchParams.get("state");

  await service.callback(state, start.browser, "auth-code", false);
  assert.equal(store.current!.team_id, context.teamId);
  assert.equal(
    decrypt(
      store.current!.access_token_encrypted!,
      settings.encryptionKey,
      context.teamId,
    ),
    tokens.access_token,
  );
  const body = http.calls[0].init.body as URLSearchParams;
  assert.equal(body.get("client_secret"), settings.clientSecret);
  assert.equal(body.get("code"), "auth-code");
  assert.equal(body.get("code_verifier")!.length, 43);
  await assert.rejects(
    service.callback(state, start.browser, "code", false),
    rejectsCode("invalid_state"),
  );
  assert.equal(http.calls.length, 1);
});

test("callback revalidates owner and rejects denied authorization", async () => {
  const { service, store, http } = setup();
  let started = await service.connect(context);
  store.isOwner = false;
  await assert.rejects(
    service.callback(
      new URL(started.authorizationUrl).searchParams.get("state"),
      started.browser,
      "code",
      false,
    ),
    rejectsCode("forbidden"),
  );
  store.isOwner = true;
  started = await service.connect(context);
  await assert.rejects(
    service.callback(
      new URL(started.authorizationUrl).searchParams.get("state"),
      started.browser,
      null,
      true,
    ),
    rejectsCode("authorization_denied"),
  );
  assert.equal(http.calls.length, 0);
});

test("missing refresh token is actionable and never stores partial connection", async () => {
  const { service, store } = setup(
    response({ ...tokens, refresh_token: undefined }),
  );

  const start = await service.connect(context);
  await assert.rejects(
    service.callback(
      new URL(start.authorizationUrl).searchParams.get("state"),
      start.browser,
      "code",
      false,
    ),
    rejectsCode("missing_refresh_token"),
  );
  assert.equal(store.current!.status, "connected");
});

test("identity comes from token response identity path, not instance hostname", async () => {
  const client = new SalesforceClient(settings);
  assert.deepEqual(await client.identity(tokens), { orgId, userId });
  await assert.rejects(
    client.identity({
      ...tokens,
      id: "https://evil.test/id/" + orgId + "/" + userId,
    }),
  );
});

test("export rejects no connection and cross-team connection", async () => {
  const { service, store, http } = setup();
  await assert.rejects(
    service.export({ ...context, teamId: "other" }, lead),
    rejectsCode("no_connection"),
  );
  store.current = null;
  await assert.rejects(
    service.export(context, lead),
    rejectsCode("no_connection"),
  );
  assert.equal(http.calls.length, 0);
});

test("successful export persists receipt and repeat reuses remote ID across service restart", async () => {
  const { service, store, http } = setup(
    response({ success: true, id: sfId }, 201),
  );

  const first = await service.export({ ...context, canManage: false }, lead);
  assert.equal(first.status, "exported");
  assert.equal(first.recordId, sfId);
  assert.equal(store.exports.length, 1);
  assert.equal(store.exports[0].external_record_id, sfId);

  const second = await new SalesforceService(
    store,
    settings,
    new SalesforceClient(settings, http.fetcher),
  ).export(context, lead);

  assert.equal(second.alreadyExported, true);
  assert.equal(http.calls.length, 1);
  assert.ok(!JSON.stringify(second).includes("secret"));
});

test("concurrent double-click creates one Salesforce Lead", async () => {
  const { service, http } = setup(response({ success: true, id: sfId }, 201));

  const results = await Promise.allSettled([
    service.export(context, lead),
    service.export(context, lead),
  ]);

  assert.ok(results.some((r) => r.status === "fulfilled"));
  assert.equal(http.calls.length, 1);
});

test("definite validation rejection returns safe reason and can retry", async () => {
  const { service, store, http } = setup(
    response(
      [
        {
          errorCode: "REQUIRED_FIELD_MISSING",
          message: "secret malicious raw payload",
        },
      ],
      400,
    ),
    response({ success: true, id: sfId }, 201),
  );

  await assert.rejects(
    service.export(context, lead),
    (error: unknown) =>
      error instanceof CrmError &&
      error.code === "salesforce_validation" &&
      !error.message.includes("secret"),
  );
  assert.equal(store.exports[0].status, "failed");
  assert.equal(exportMetadata(store.exports[0]), null);
  await service.export(context, lead);
  assert.equal(store.exports.length, 1);
  assert.equal(http.calls.length, 2);
});

test("invalid session refreshes and persists rotated tokens before single retry", async () => {
  const { service, store, http } = setup(
    response([{ errorCode: "INVALID_SESSION_ID" }], 401),
    response({
      ...tokens,
      access_token: "new-access",
      refresh_token: "new-refresh",
    }),
    response({ success: true, id: sfId }, 201),
  );

  await service.export(context, lead);
  assert.equal(http.calls.length, 3);
  assert.equal(
    decrypt(
      store.current!.refresh_token_encrypted!,
      settings.encryptionKey,
      context.teamId,
    ),
    "new-refresh",
  );
  assert.equal(
    (http.calls[2].init.headers as Record<string, string>).Authorization,
    "Bearer new-access",
  );
});

test("refresh failure marks reconnect and does not loop", async () => {
  const { service, store, http } = setup(
    response([{ errorCode: "INVALID_SESSION_ID" }], 401),
    response({ error: "invalid_grant", error_description: "raw secret" }, 400),
  );

  await assert.rejects(
    service.export(context, lead),
    rejectsCode("reconnect_required"),
  );
  assert.equal(store.current!.status, "reconnect_required");
  assert.equal(http.calls.length, 2);
});

test("second invalid session after refresh never refreshes recursively", async () => {
  const { service, http } = setup(
    response([{ errorCode: "INVALID_SESSION_ID" }], 401),
    response(tokens),
    response([{ errorCode: "INVALID_SESSION_ID" }], 401),
  );

  await assert.rejects(
    service.export(context, lead),
    rejectsCode("reconnect_required"),
  );
  assert.equal(http.calls.length, 3);
});

test("ambiguous network result prevents all repeat create attempts", async () => {
  const { service, store, http } = setup(new Error("timeout"));
  assert.equal((await service.export(context, lead)).status, "uncertain");
  assert.equal(store.exports[0].status, "uncertain");
  assert.equal((await service.export(context, lead)).status, "uncertain");
  assert.equal(http.calls.length, 1);
});

test("remote success plus database outage leaves pending receipt and blocks retry", async () => {
  const { service, store, http } = setup(
    response({ success: true, id: sfId }, 201),
  );

  store.failFinish = true;
  await assert.rejects(service.export(context, lead));
  assert.equal(store.exports[0].status, "pending");
  store.failFinish = false;
  assert.equal((await service.export(context, lead)).status, "pending");
  assert.equal(http.calls.length, 1);
});

test("disconnect deletes local tokens but preserves connection and receipts", async () => {
  const { service, store } = setup(response({ success: true, id: sfId }, 201));
  await service.export(context, lead);
  const id = store.current!.id;
  await assert.rejects(
    service.disconnect({ ...context, canManage: false }),
    rejectsCode("forbidden"),
  );
  await service.disconnect(context);
  assert.equal(store.current!.id, id);
  assert.equal(store.current!.status, "disconnected");
  assert.equal(store.current!.access_token_encrypted, null);
  assert.equal(store.exports.length, 1);
});

test("reconnecting another Salesforce org is blocked without replacing original identity", async () => {
  const { service, store } = setup(
    response({
      ...tokens,
      id: `https://login.salesforce.com/id/00D000000000002AAA/${userId}`,
    }),
  );

  const start = await service.connect(context);
  await assert.rejects(
    service.callback(
      new URL(start.authorizationUrl).searchParams.get("state"),
      start.browser,
      "code",
      false,
    ),
    rejectsCode("different_salesforce_org"),
  );
  assert.equal(store.current!.salesforce_org_id, orgId);
});

function authFactories(user: { id: string } | null, rows: unknown[] = []) {
  const filters: unknown[] = [];

  const db = {
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          filters.push([table, column, value]);

          return query;
        },
        maybeSingle: async () => ({ data: rows.shift() || null, error: null }),
      };

      return query;
    },
  } as unknown as SupabaseClient;

  return {
    filters,
    user: () =>
      ({
        auth: { getUser: async () => ({ data: { user }, error: null }) },
      }) as unknown as SupabaseClient,
    service: () => db,
  };
}

test("all integration actions require authenticated bearer identity", async () => {
  await assert.rejects(
    authenticatedTeam(new Request("http://localhost"), authFactories(null)),
    rejectsCode("unauthorized"),
  );
  await assert.rejects(
    authenticatedTeam(
      new Request("http://localhost", {
        headers: { authorization: "Bearer invalid" },
      }),
      authFactories(null),
    ),
    rejectsCode("unauthorized"),
  );
});

test("pilot owner uses fixed configured team, ignoring browser organization and paid tier", async () => {
  const f = authFactories({ id: context.userId }, [
    { id: context.teamId, owner_id: context.userId },
  ]);

  const actual = await authenticatedTeam(
    new Request("http://localhost?organization_id=attacker", {
      headers: { authorization: "Bearer valid" },
    }),
    f,
    settings.pilot,
  );

  assert.deepEqual(actual, context);
  assert.deepEqual(f.filters, [
    ["teams", "id", context.teamId],
    ["teams", "owner_id", context.userId],
  ]);
});

test("ordinary team owners and members are disabled before privileged database lookup", async () => {
  for (const id of ["member", "owner", "solo"]) {
    const f = authFactories({ id }, [{ id: context.teamId, owner_id: id }]);
    assert.equal(
      await authenticatedTeam(
        new Request("http://localhost", {
          headers: { authorization: "Bearer valid" },
        }),
        f,
        settings.pilot,
      ),
      null,
    );
    assert.deepEqual(f.filters, []);
  }
});

test("empty deployment allowlist disables the pilot even for a team owner", async () => {
  const f = authFactories({ id: context.userId }, [
    { id: context.teamId, owner_id: context.userId },
  ]);

  assert.equal(
    await authenticatedTeam(
      new Request("http://localhost", {
        headers: { authorization: "Bearer valid" },
      }),
      f,
      pilotConfig({}),
    ),
    null,
  );
});

test("allowed admin cannot use an unconfigured or differently owned pilot team", async () => {
  const request = new Request("http://localhost", {
    headers: { authorization: "Bearer valid" },
  });

  await assert.rejects(
    authenticatedTeam(request, authFactories({ id: context.userId }), {
      adminUserIds: [context.userId],
    }),
    rejectsCode("pilot_not_configured"),
  );
  await assert.rejects(
    authenticatedTeam(
      request,
      authFactories({ id: context.userId }, [
        { id: context.teamId, owner_id: "another" },
      ]),
      settings.pilot,
    ),
    rejectsCode("pilot_not_configured"),
  );
});

test("pilot configuration only accepts explicit UUIDs", () => {
  assert.throws(
    () => pilotConfig({ SALESFORCE_ADMIN_USER_IDS: "admin" }),
    rejectsCode("pilot_not_configured"),
  );
  assert.throws(
    () => pilotConfig({ SALESFORCE_PILOT_TEAM_ID: "all" }),
    rejectsCode("pilot_not_configured"),
  );
  assert.deepEqual(
    pilotConfig({
      SALESFORCE_ADMIN_USER_IDS: context.userId,
      SALESFORCE_PILOT_TEAM_ID: context.teamId,
    }),
    settings.pilot,
  );
});

test("OAuth callback rechecks removal from pilot allowlist before exchanging code", async () => {
  const { service, store, http } = setup(response(tokens));
  const start = await service.connect(context);

  const removed = new SalesforceService(
    store,
    { ...settings, pilot: { adminUserIds: [], teamId: context.teamId } },
    new SalesforceClient(settings, http.fetcher),
  );

  await assert.rejects(
    removed.callback(
      new URL(start.authorizationUrl).searchParams.get("state"),
      start.browser,
      "code",
      false,
    ),
    rejectsCode("feature_unavailable"),
  );
  assert.equal(http.calls.length, 0);
});

test("OAuth callback rejects a reconfigured pilot team", async () => {
  const { service, store, http } = setup(response(tokens));
  const start = await service.connect(context);

  const changed = new SalesforceService(
    store,
    {
      ...settings,
      pilot: {
        ...settings.pilot,
        teamId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
      },
    },
    new SalesforceClient(settings, http.fetcher),
  );

  await assert.rejects(
    changed.callback(
      new URL(start.authorizationUrl).searchParams.get("state"),
      start.browser,
      "code",
      false,
    ),
    rejectsCode("feature_unavailable"),
  );
  assert.equal(http.calls.length, 0);
});

function leadAccess(row: unknown) {
  const calls: unknown[] = [];

  const db = {
    from: (table: string) => {
      calls.push(table);

      const query = {
        select: () => query,
        eq: (key: string, value: unknown) => {
          calls.push([key, value]);

          return query;
        },
        is: () => query,
        order: () => query,
        limit: async () => ({ data: [], error: null }),
        maybeSingle: async () => ({ data: row, error: null }),
      };

      return query;
    },
  };

  return {
    calls,
    access: (async () => ({
      ok: true,
      supabase: db,
      user: { id: "member" },
      token: "valid",
    })) as unknown as typeof requireRestaurantMapAccess,
  };
}

test("invalid lead IDs fail before a data query", async () => {
  const f = leadAccess(lead);
  await assert.rejects(
    canonicalLead(new Request("http://localhost"), "invalid", f.access),
    rejectsCode("not_found"),
  );
  assert.equal(f.calls.length, 0);
});

test("lead export preserves existing plan denial", async () => {
  const denied = new Response("denied", { status: 403 });

  const access = (async () => ({
    ok: false,
    response: denied,
  })) as unknown as typeof requireRestaurantMapAccess;

  const result = await canonicalLead(
    new Request("http://localhost"),
    lead.id,
    access,
  );

  assert.equal(result.response, denied);
});

test("RLS-inaccessible or invisible lead returns not found, with no privileged fallback", async () => {
  const f = leadAccess(null);
  await assert.rejects(
    canonicalLead(new Request("http://localhost"), lead.id, f.access),
    rejectsCode("not_found"),
  );
  assert.deepEqual(f.calls, [
    "restaurants_prod",
    ["id", lead.id],
    ["display_eligible", true],
  ]);
});

test("export loads canonical visible lead through authenticated client", async () => {
  const f = leadAccess(lead);

  const result = await canonicalLead(
    new Request("http://localhost"),
    lead.id,
    f.access,
  );

  assert.equal(result.lead, lead);
  assert.ok(!f.calls.includes("restaurant_evidence_prod"));
});

test("identity rejects malformed paths and object ID prefixes", async () => {
  const client = new SalesforceClient(settings);

  for (const id of [
    `https://login.salesforce.com/id/${userId}/${orgId}`,
    `https://login.salesforce.com/id/${orgId}/${userId}/extra`,
    `https://login.salesforce.com/id/${orgId}/${userId}?token=nope`,
  ])
    await assert.rejects(client.identity({ ...tokens, id }));
});

test("Salesforce HTTP requests enforce bounded timeouts and no redirects", async () => {
  const { service, http } = setup(response({ success: true, id: sfId }, 201));
  await service.export(context, lead);
  assert.ok(http.calls[0].init.signal instanceof AbortSignal);
  assert.equal(http.calls[0].init.redirect, "error");
  assert.equal(http.calls[0].init.cache, "no-store");
});

test("browser can submit only a lead ID, never payload or organization", () => {
  assert.equal(exportLeadId({ leadId: lead.id }), lead.id);

  for (const body of [
    { leadId: lead.id, teamId: "other" },
    { leadId: lead.id, Company: "forged" },
    { leadId: 1 },
    null,
    [],
  ])
    assert.throws(() => exportLeadId(body), rejectsCode("invalid_request"));
});

test("unified CRM export accepts only lead identifiers", () => {
  assert.deepEqual(parseCrmExportBody({ leadId: lead.id }), { leadId: lead.id });
  assert.deepEqual(parseCrmExportBody({ restaurant_id: lead.id }), {
    leadId: lead.id,
  });
  assert.deepEqual(
    parseCrmExportBody({ leadId: lead.id, restaurant_id: "other" }),
    { leadId: lead.id },
  );
  assert.throws(
    () => parseCrmExportBody({ leadId: lead.id, listId: "123" }),
    /Provide only a lead ID/,
  );
  assert.throws(
    () => parseCrmExportBody({ leadId: lead.id, Company: "forged" }),
    rejectsCode("invalid_request"),
  );
});

test("status response uses explicit safe metadata and excludes all tokens", () => {
  const store = new MemoryStore().connect();
  const status = connectionMetadata(context, store.current, null);
  assert.deepEqual(status, {
    featureEnabled: true,
    pilotAdmin: true,
    connected: true,
    canManage: true,
    teamAvailable: true,
    requiresReconnect: false,
    connection: { salesforceOrgId: orgId },
    export: null,
  });
  assert.ok(!JSON.stringify(status).includes("encrypted"));
  assert.ok(!JSON.stringify(status).includes("secret"));
});

test("verified pilot admin reads canonical leads without a paid plan using only user RLS", async () => {
  const f = leadAccess(lead);

  const userDb = (
    (await f.access(new Request("http://localhost"))) as {
      ok: true;
      supabase: SupabaseClient;
    }
  ).supabase;

  let mapChecks = 0;

  const requireMap = (async () => {
    mapChecks++;
    throw new Error("paid gate must not run for pilot admin");
  }) as typeof requireRestaurantMapAccess;

  const seen: string[] = [];

  const access = leadAccessForContext(
    context,
    (token) => {
      seen.push(token);

      return userDb;
    },
    requireMap,
  );

  const result = await canonicalLead(
    new Request("http://localhost", {
      headers: { authorization: "Bearer verified-user-token" },
    }),
    lead.id,
    access,
  );

  assert.equal(result.lead, lead);
  assert.equal(mapChecks, 0);
  assert.deepEqual(seen, ["verified-user-token"]);
  assert.deepEqual(f.calls.slice(0, 3), [
    "restaurants_prod",
    ["id", lead.id],
    ["display_eligible", true],
  ]);
});

test("nonpilot context cannot bypass existing paid map gate", async () => {
  const denied = new Response("denied", { status: 403 });
  let mapChecks = 0;

  const requireMap = (async () => {
    mapChecks++;

    return { ok: false, response: denied };
  }) as unknown as typeof requireRestaurantMapAccess;

  const access = leadAccessForContext(
    { ...context, pilotAdmin: false },
    () => {
      throw Error("no privileged bypass");
    },
    requireMap,
  );

  const result = await canonicalLead(
    new Request("http://localhost"),
    lead.id,
    access,
  );

  assert.equal(result.response, denied);
  assert.equal(mapChecks, 1);
});

test("organization contacts do not populate Salesforce owner names while named humans do", () => {
  const payload = leadPayload({
    restaurant_name: "Test",
    people: [
      { name: "Two Hands", role: "operator", entity_type: "organization" },
      { name: "Maya Chen", role: "owner" },
    ],
  });

  assert.equal(payload.Owner_Name__c, "Maya Chen");
  assert.match(payload.Description, /Maya Chen \(owner\)/);
  assert.doesNotMatch(payload.Description, /Two Hands/);
});
