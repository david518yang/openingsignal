import assert from "node:assert/strict";
import test from "node:test";
import { contactCompanyPayload, hubspotRecordUrl } from "./core";
import type { HubSpotConfig } from "./core";
import { HubSpotClient } from "./client";
import { HubSpotService } from "./service";

test("HubSpot export maps restaurant fields onto Company and Contact", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Test Restaurant",
    business_entity_name: "Test LLC",
    address: "1 Main Street",
    city: "Oakland",
    state: "CA",
    zip_code: "94612",
    phone_numbers: [{ number: "5551234567", contact_type: "business" }],
    emails: [{ address: "hello@example.com", contact_type: "business" }],
    operational_status: "pre_open",
    people: [{ name: "Maria Garcia", role: "owner" }],
  });
  assert.equal(payload.company.name, "Test LLC");
  assert.equal(payload.company.city, "Oakland");
  assert.equal(payload.company.phone, "5551234567");
  assert.equal(payload.contact.email, "hello@example.com");
  assert.equal(payload.contact.company, "Test LLC");
  assert.ok(payload.contact.lastname);
  assert.match(payload.company.description || "", /Maria Garcia/);
});

test("HubSpot record links are portal-scoped contact URLs", () => {
  assert.equal(
    hubspotRecordUrl("123", "456"),
    "https://app.hubspot.com/contacts/123/contact/456",
  );
});

const TEAM = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const USER = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const hubspotSettings: HubSpotConfig = {
  pilot: { adminUserIds: [USER], teamId: TEAM },
  clientId: "hubspot-client",
  clientSecret: "hubspot-secret",
  redirectUri: "http://localhost:3000/api/integrations/hubspot/callback",
  appOrigin: "http://localhost:3000",
  encryptionKey: Buffer.alloc(32, 7),
  authorizeUrl: "https://app.hubspot.com/oauth/authorize",
  tokenUrl: "https://api.hubapi.com/oauth/v1/token",
  apiBase: "https://api.hubapi.com",
};

test("HubSpot connect authorize URL includes S256 PKCE", async () => {
  const states: unknown[] = [];
  const store = {
    putState: async (state: unknown) => {
      states.push(state);
    },
  };
  const service = new HubSpotService(
    store as ConstructorParameters<typeof HubSpotService>[0],
    hubspotSettings,
  );
  const result = await service.connect({
    teamId: TEAM,
    userId: USER,
    canManage: true,
  });
  const url = new URL(result.authorizationUrl);
  assert.equal(url.origin, "https://app.hubspot.com");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.ok(url.searchParams.get("code_challenge"));
  assert.equal(url.searchParams.get("client_id"), "hubspot-client");
  assert.equal(states.length, 1);
});

test("HubSpot token exchange sends the PKCE verifier", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init: init! });
    return Response.json({ access_token: "access", refresh_token: "refresh" });
  };
  const client = new HubSpotClient(hubspotSettings, fetcher as typeof fetch);
  await client.exchange("auth-code", "verifier-from-state");
  const body = new URLSearchParams(String(calls[0].init.body));
  assert.equal(body.get("grant_type"), "authorization_code");
  assert.equal(body.get("code"), "auth-code");
  assert.equal(body.get("code_verifier"), "verifier-from-state");
  assert.equal(body.get("client_secret"), "hubspot-secret");
});

test("HubSpot retains all contact channels and uses official web presence", () => {
  const longEmail = `${"a".repeat(60)}@${"b".repeat(30)}.com`;
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    emails: JSON.stringify([{ email: longEmail, contact_type: "business" }, { address: "owner@example.com", person: "Maria" }]),
    phone_numbers: [{ number: "(415) 555-1234", contact_type: "business" }, { number: "+1 510 555 1212", person_name: "Maria" }],
    instagram_handle: "@Cafe",
    evidence: { web_presence: {
      best_website_url: "https://cafe.example/menu",
      official_website: { url: "https://cafe.example/menu" },
      best_instagram_url: "https://instagram.com/cafe/?utm_source=search",
      instagram_candidates: [{ url: "https://instagram.com/unrelated" }],
    } },
  });
  assert.equal(payload.contact.email, longEmail);
  assert.equal(payload.contact.phone, "(415) 555-1234");
  assert.equal(payload.contact.website, "https://cafe.example/menu");
  assert.equal(payload.company.website, payload.contact.website);
  assert.match(payload.contact.openingsignal_emails, /owner@example.com \(Maria\).*Contact type unknown.*Source unknown/);
  assert.match(payload.contact.openingsignal_phone_numbers, /510 555 1212 \(Maria\)/);
  assert.equal(payload.contact.openingsignal_instagram_accounts, "https://www.instagram.com/cafe/");
  assert.equal(payload.contact.openingsignal_websites, "https://cafe.example/menu");
});

test("HubSpot omits blank channels and rejects invalid or unrelated links", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe", emails: [{ address: "unknown" }], phone_numbers: [{ number: "N/A" }],
    instagram_handle: "unknown", instagram_url: "https://instagram.com/p/post/",
    evidence: { web_presence: { best_website_url: "javascript:alert(1)", official_website: "https://yelp.com/biz/cafe", best_instagram_url: "https://evil.example/cafe" }, web_research: { results: [{ url: "https://news.example/cafe" }] } },
  });
  for (const field of ["email", "phone", "website", "openingsignal_emails", "openingsignal_instagram_accounts"]) assert.equal(payload.contact[field], undefined);
  assert.equal(payload.company.website, undefined);
});

import { encryptHubSpot } from "./core";
import { HUBSPOT_CONTACT_FIELDS } from "./fields";

for (const existing of [false, true]) {
  test(`export sends all mapped fields on ${existing ? "update" : "create"}`, async () => {
    const calls: { path: string; init: RequestInit }[] = [];
    const connection = {
      id: "connection", status: "connected", hubspot_portal_id: "123",
      access_token_encrypted: encryptHubSpot("access", hubspotSettings.encryptionKey, TEAM),
      refresh_token_encrypted: encryptHubSpot("refresh", hubspotSettings.encryptionKey, TEAM),
    };
    const finishes: unknown[] = [];
    const store = {
      providerConnection: async () => connection, exported: async () => null,
      lockProvider: async () => connection, reserve: async () => true,
      release: async () => {}, finish: async (_row: unknown, patch: unknown) => { finishes.push(patch); },
    };
    const client = { api: async (_session: unknown, path: string, init: RequestInit) => {
      calls.push({ path, init });
      if (path === "/crm/v3/properties/contacts") return Response.json({ results: HUBSPOT_CONTACT_FIELDS.map(f => ({ ...f, type: "string" })) });
      if (path.endsWith("/search")) return Response.json({ results: existing ? [{ id: path.includes("companies") ? "10" : "20" }] : [] });
      if (path.includes("associations")) return new Response(null, { status: 204 });
      return Response.json({ id: path.includes("companies") ? "10" : "20" });
    } };
    const service = new HubSpotService(store as never, hubspotSettings, client as never);
    const result = await service.export({ teamId: TEAM, userId: USER, canManage: true }, {
      id: "lead", restaurant_name: "Cafe", emails: [{ address: "hello@example.com", contact_type: "business" }],
      phone_numbers: [{ number: "4155551234", contact_type: "business" }], instagram_handle: "cafe",
      evidence: { web_presence: { best_website_url: "https://cafe.example" } },
    });
    assert.equal(result.status, "exported");
    const write = calls.find(c => c.path === `/crm/v3/objects/contacts${existing ? "/20" : ""}`)!;
    assert.equal(write.init.method, existing ? "PATCH" : "POST");
    const properties = JSON.parse(String(write.init.body)).properties;
    assert.equal(properties.email, "hello@example.com");
    assert.equal(properties.phone, "4155551234");
    assert.equal(properties.website, "https://cafe.example/");
    assert.equal(properties.openingsignal_instagram_accounts, "https://www.instagram.com/cafe/");
    assert.equal(finishes.length, 1);
  });
}

test("field setup failure releases lock without reserving or writing CRM records", async () => {
  let reserved = false, released = false;
  const connection = {
    id: "connection", status: "connected", hubspot_portal_id: "123",
    access_token_encrypted: encryptHubSpot("access", hubspotSettings.encryptionKey, TEAM),
    refresh_token_encrypted: encryptHubSpot("refresh", hubspotSettings.encryptionKey, TEAM),
  };
  const store = {
    providerConnection: async () => connection, exported: async () => null,
    lockProvider: async () => connection, reserve: async () => { reserved = true; return true; },
    release: async () => { released = true; },
  };
  const client = { api: async (_session: unknown, path: string) => {
    assert.equal(path, "/crm/v3/properties/contacts");
    return new Response(null, { status: 403 });
  } };
  await assert.rejects(new HubSpotService(store as never, hubspotSettings, client as never).export(
    { teamId: TEAM, userId: USER, canManage: true },
    { id: "lead", restaurant_name: "Cafe", instagram_handle: "cafe" },
  ), { code: "hubspot_properties" });
  assert.equal(reserved, false);
  assert.equal(released, true);
});

 test("HubSpot never presents contractor or unknown channels as business contacts", () => {
 const result = contactCompanyPayload({restaurant_name:"Cafe", phone_numbers:[{number:"4155551234",role:"contractor",person_name:"Maria Garcia", source_url:"https://city.gov/permit/1"}],emails:[{address:"unknown@example.com"}]});
 assert.equal(result.company.phone,undefined);
 assert.equal(result.contact.phone,undefined);
 assert.equal(result.contact.email,undefined);
 assert.match(result.contact.openingsignal_phone_numbers,/Maria Garcia.*contractor.*https:\/\/city.gov\/permit\/1/);
 assert.match(result.contact.openingsignal_emails,/Contact type unknown/);
 });

test("HubSpot preserves source-backed names even before direct contact is found", () => {
 const result=contactCompanyPayload({restaurant_name:"Cafe",people:[{name:"Maria Garcia",role:"owner",source:"business_license",source_url:"https://city.gov/license/1"}]});
 assert.match(result.contact.openingsignal_people,/Maria Garcia.*owner.*https:\/\/city.gov\/license\/1/);
 assert.equal(result.contact.phone,undefined);
});

test("other-location business channels stay attributed but never become local company primary", () => {
 const result=contactCompanyPayload({restaurant_name:"Miami Cafe",phone_numbers:[{number:"2165550123",contact_type:"business",location_scope:"other_location",source_url:"https://cafe.example/cleveland"}]});
 assert.equal(result.company.phone,undefined);assert.equal(result.contact.phone,undefined);
 assert.match(result.contact.openingsignal_phone_numbers,/Other location/);
});

test("explicit channel role is not replaced by the parent owner's role", () => {
 const result=contactCompanyPayload({restaurant_name:"Cafe",people:[{name:"Maria Garcia",role:"Owner",location_scope:"other_location",phone_numbers:[{number:"4155551234",role:"Contractor",source_url:"https://city.gov/permit/1"}]}]});
 assert.match(result.contact.openingsignal_phone_numbers,/Contractor/);
 assert.match(result.contact.openingsignal_phone_numbers,/Other location/);
 assert.doesNotMatch(result.contact.openingsignal_phone_numbers,/Owner/);
});

test("HubSpot preserves organization provenance without presenting it as a person", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    people: [
      { name: "Two Hands", role: "operator", entity_type: "organization", source_url: "https://city.example/permit/1" },
      { name: "Maya Chen", role: "owner", source_url: "https://city.example/license/2" },
    ],
  });
  assert.match(payload.contact.openingsignal_people, /Organization: Two Hands/);
  assert.match(payload.contact.openingsignal_people, /Maya Chen/);
});
