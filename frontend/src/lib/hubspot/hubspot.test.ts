import assert from "node:assert/strict";
import test from "node:test";
import { contactCompanyPayload, hubspotRecordUrl } from "./core";
import type { HubSpotConfig } from "./core";
import { HubSpotClient } from "./client";
import { HubSpotService } from "./service";
import { HubSpotClient } from "./client";
import { HubSpotService } from "./service";
import type { HubSpotConfig } from "./core";

test("HubSpot export maps restaurant fields onto Company and Contact", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Test Restaurant",
    business_entity_name: "Test LLC",
    address: "1 Main Street",
    city: "Oakland",
    state: "CA",
    zip_code: "94612",
    phone_numbers: [{ number: "5551234567" }],
    emails: [{ address: "hello@example.com" }],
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
