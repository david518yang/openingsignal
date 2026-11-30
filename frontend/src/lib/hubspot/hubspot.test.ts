import assert from "node:assert/strict";
import test from "node:test";
import { contactCompanyPayload, hubspotRecordUrl } from "./core";
import type { HubSpotConfig } from "./core";
import { HubSpotClient } from "./client";
import { HubSpotService } from "./service";

test("Asado export keeps each citation's role separate", () => {
  const dia = "https://dia.jacksonville.gov/news/asado-life";
  const blog = "https://www.asadolife.com/blog/jacksonville";

  const payload = contactCompanyPayload({restaurant_name: "Asado Life", people: [{
    name: "Nick Carrera", role: "Owner", roles: ["Owner", "Co-founder"], is_outreach_contact: true,
    source: "press_coverage", source_url: dia,
    attribution_sources: [{url: dia, label: "DIA"}, {url: blog, label: "Official announcement", role: "Co-founder"}],
  }]});

  const proof = payload.contacts[0].openingsignal_contact_sources;
  assert.match(proof, /Name · Owner role: [^;]+dia\.jacksonville\.gov/);
  assert.match(proof, /Name · Co-founder role: [^;]+asadolife\.com/);
  assert.doesNotMatch(proof, /Owner, Co-founder role|Owner · Co-founder role/);
});

test("Asado's culinary director retains the recorded title alongside literal filing director titles", () => {
  const official = "https://www.asadolife.com/blog/asado-life-jax-our-next-chapter-on-the-st-johns-river";

  const payload = contactCompanyPayload({restaurant_name: "Asado Life", people: [
    {name: "Waylon Rivers", role: "Culinary Director", roles: ["Culinary Director"],
      source_type: "official_website", source_url: official, is_outreach_contact: true,
      attribution_sources: [{url: official, label: "Official Asado Life Jacksonville announcement", role: "Culinary Director"}]},
    {name: "Ann Director", role: "DIRECTOR", source: "ca_sos", source_url: "https://example.com/filing"},
  ]});

  const waylon = payload.contacts.find(person => person.firstname === "Waylon")!;
  assert.equal(waylon.jobtitle, "Culinary Director");
  assert.match(waylon.openingsignal_contact_sources, /^Culinary Director · Waylon Rivers · Source: Name · Culinary Director role:/);
  assert.doesNotMatch(waylon.openingsignal_contact_sources, /Officer/);
  assert.equal(payload.contacts.find(person => person.firstname === "Ann")?.jobtitle, "Director");
});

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
  const [contact] = payload.contacts;
  assert.equal(contact.company, "Test LLC");
  assert.equal(contact.firstname, "Maria");
  assert.equal(contact.lastname, "Garcia");
  assert.equal(contact.jobtitle, "Owner");
  // The business inbox is not Maria's address; it stays labeled in the list.
  assert.equal(contact.email, undefined);
  assert.match(contact.openingsignal_emails, /^Business · hello@example.com · Source: not recorded$/);
  assert.match(payload.company.description || "", /Maria Garcia/);
  // Maria has no email, so the business inbox gets its own labeled contact.
  assert.equal(payload.contacts.length, 2);
  assert.equal(payload.contacts[1].jobtitle, "Business contact");
  assert.equal(payload.contacts[1].email, "hello@example.com");
});

test("HubSpot record links are portal-scoped contact URLs", () => {
  assert.equal(
    hubspotRecordUrl("123", "456"),
    "https://app.hubspot.com/contacts/123/contact/456",
  );
});

test("HubSpot preserves founder roles without asserting ownership", () => {
  for (const [role, expected] of [["Founder", "Founder"], ["Co-founder", "Co-founder"], ["owner", "Owner"]]) {
    const payload = contactCompanyPayload({
      restaurant_name: "Brand's new location",
      people: [{ name: "Named Person", role, source_url: "https://example.com/founder-interview" }],
    });

    assert.equal(payload.contacts[0].jobtitle, expected);
    assert.match(payload.contacts[0].openingsignal_contact_sources, new RegExp(`^${expected} ·`));
    assert.equal(payload.contacts[0].phone, undefined);
    assert.equal(payload.contacts[0].email, undefined);
  }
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

  const [contact] = payload.contacts;
  assert.equal(payload.contacts.length, 1);
  assert.equal(contact.email, longEmail);
  assert.equal(contact.phone, "(415) 555-1234");
  assert.equal(contact.website, "https://cafe.example/menu");
  assert.equal(payload.company.website, contact.website);
  assert.match(contact.openingsignal_emails, /Contact type unknown \(Maria\) · owner@example.com · Source: not recorded/);
  assert.match(contact.openingsignal_phone_numbers, /Contact type unknown \(Maria\) · \+1 510 555 1212 · Source: not recorded/);
  assert.equal(contact.openingsignal_instagram_accounts, "Instagram (unverified) · https://www.instagram.com/cafe/ · Source: Lead profile; Web search");
  assert.equal(contact.openingsignal_websites, "Website · https://cafe.example/menu · Source: Web search");
});

test("HubSpot omits blank channels and rejects invalid or unrelated links", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe", emails: [{ address: "unknown" }], phone_numbers: [{ number: "N/A" }],
    instagram_handle: "unknown", instagram_url: "https://instagram.com/p/post/",
    evidence: { web_presence: { best_website_url: "javascript:alert(1)", official_website: "https://yelp.com/biz/cafe", best_instagram_url: "https://evil.example/cafe" }, web_research: { results: [{ url: "https://news.example/cafe" }] } },
  });

  for (const field of ["email", "phone", "website", "openingsignal_emails", "openingsignal_instagram_accounts"]) assert.equal(payload.contacts[0][field], undefined);
  assert.equal(payload.company.website, undefined);
});

test("HubSpot preserves an explicitly reviewed Instagram column contract", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe", instagram_handle: "cafe", instagram_handle_source: "manual_instagram_review",
  });

  assert.equal(payload.contacts[0].openingsignal_instagram_accounts,
    "Instagram · https://www.instagram.com/cafe/ · Source: Lead profile");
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
    assert.equal(properties.openingsignal_instagram_accounts, "Instagram (unverified) · https://www.instagram.com/cafe/ · Source: Lead profile");
    assert.equal(properties.jobtitle, "Business contact");
    assert.equal(properties.lastname, "Cafe");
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
    lockProvider: async () => connection, reserve: async () => { reserved = true;

 return true; },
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
 assert.equal(result.contacts.length,1);
 assert.equal(result.contacts[0].jobtitle,"Business contact");
 assert.equal(result.contacts[0].phone,undefined);
 assert.equal(result.contacts[0].email,undefined);
 assert.match(result.contacts[0].openingsignal_phone_numbers,/^Contractor \(Maria Garcia\) · 4155551234 · Source: .*https:\/\/city.gov\/permit\/1$/);
 assert.match(result.contacts[0].openingsignal_emails,/^Contact type unknown · unknown@example.com · Source: not recorded$/);
 });

test("HubSpot preserves source-backed names even before direct contact is found", () => {
 const result=contactCompanyPayload({restaurant_name:"Cafe",people:[{name:"Maria Garcia",role:"owner",source:"business_license",source_url:"https://city.gov/license/1"}]});
 assert.match(result.contacts[0].openingsignal_people,/^Owner · Maria Garcia · Source: .*https:\/\/city.gov\/license\/1$/);
 assert.equal(result.contacts[0].phone,undefined);
});

test("other-location business channels stay attributed but never become local company primary", () => {
 const result=contactCompanyPayload({restaurant_name:"Miami Cafe",phone_numbers:[{number:"2165550123",contact_type:"business",location_scope:"other_location",source_url:"https://cafe.example/cleveland"}]});
 assert.equal(result.company.phone,undefined);assert.equal(result.contacts[0].phone,undefined);
 assert.match(result.contacts[0].openingsignal_phone_numbers,/Other location/);
});

test("explicit channel role is not replaced by the parent owner's role", () => {
 const result=contactCompanyPayload({restaurant_name:"Cafe",people:[{name:"Maria Garcia",role:"Owner",location_scope:"other_location",phone_numbers:[{number:"4155551234",role:"Contractor",source_url:"https://city.gov/permit/1"}]}]});
 assert.match(result.contacts[0].openingsignal_phone_numbers,/Contractor/);
 assert.match(result.contacts[0].openingsignal_phone_numbers,/Other location/);
 assert.doesNotMatch(result.contacts[0].openingsignal_phone_numbers,/Owner/);
});

test("HubSpot preserves organization provenance without presenting it as a person", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    people: [
      { name: "Two Hands", role: "operator", entity_type: "organization", source_url: "https://city.example/permit/1" },
      { name: "Maya Chen", role: "owner", source_url: "https://city.example/license/2" },
    ],
  });

  assert.match(payload.contacts[0].openingsignal_people, /Organization \(Operator\) · Two Hands · Source: /);
  assert.match(payload.contacts[0].openingsignal_people, /Owner · Maya Chen · Source: /);
  // The organization never becomes a person contact.
  assert.deepEqual(payload.contacts.map(c => c.lastname), ["Chen"]);
});

const OWNER_LEAD = {
  id: "lead", restaurant_name: "Cafe",
  phone_numbers: [
    { number: "4155550000", source: "google_maps", source_type: "google_maps" },
    { number: "4155551111", person_name: "Maria Garcia", source: "business_license", source_url: "https://city.gov/license/1" },
  ],
  emails: [{ address: "maria@cafe.example", person_name: "Maria Garcia", source_url: "https://cafe.example/about" }],
  people: [{ name: "Maria Garcia", role: "owner", source: "business_license", source_url: "https://city.gov/license/1" }],
};

test("an owner with email and phone becomes one attributed person contact", () => {
  const payload = contactCompanyPayload(OWNER_LEAD);
  assert.equal(payload.contacts.length, 1);
  const [contact] = payload.contacts;
  assert.equal(contact.firstname, "Maria");
  assert.equal(contact.lastname, "Garcia");
  assert.equal(contact.jobtitle, "Owner");
  assert.equal(contact.email, "maria@cafe.example");
  assert.equal(contact.phone, "4155551111");
  assert.equal(contact.company, "Cafe");
  assert.match(contact.openingsignal_contact_sources, /^Owner · Maria Garcia · Source: Name · Owner role: Government record: https:\/\/city.gov\/license\/1(;|$)/m);
  assert.match(contact.openingsignal_contact_sources, /^Owner email · maria@cafe.example · Source: .*https:\/\/cafe.example\/about$/m);
  assert.match(contact.openingsignal_contact_sources, /^Owner phone · 4155551111 · Source: .*https:\/\/city.gov\/license\/1$/m);
  // The company line is the listed business phone, never the owner's own line.
  assert.equal(payload.company.phone, "4155550000");
  const ownerOnly = contactCompanyPayload({ ...OWNER_LEAD, phone_numbers: OWNER_LEAD.phone_numbers.slice(1) });
  assert.equal(ownerOnly.company.phone, undefined);
});

test("without a known person one business contact says the owner is not identified", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe Luna",
    phone_numbers: [{ number: "4155550000", source: "web_research:official_website" }],
    emails: [{ address: "hello@cafeluna.example", source_type: "official_website", source_url: "https://cafeluna.example/contact" }],
  });

  assert.equal(payload.contacts.length, 1);
  const [contact] = payload.contacts;
  assert.equal(contact.lastname, "Cafe Luna");
  assert.equal(contact.firstname, undefined);
  assert.equal(contact.jobtitle, "Business contact");
  assert.equal(contact.email, "hello@cafeluna.example");
  assert.equal(contact.phone, "4155550000");
  assert.equal(payload.company.phone, "4155550000");
  assert.match(contact.openingsignal_contact_sources, /^Business email · hello@cafeluna.example · Source: .*https:\/\/cafeluna.example\/contact$/m);
  assert.match(contact.openingsignal_contact_sources, /^Business phone · 4155550000 · Source: /m);
});

test("people are capped at three, owners first, and agents are never contacts", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    people: [
      { name: "Ann Director", role: "DIRECTOR" },
      { name: "Bob Agent", role: "Agent for Service of Process", is_outreach_contact: true },
      { name: "Cy Morgan", role: "MANAGING MEMBER" },
      { name: "Dee Operator", role: "operator" },
      { name: "Eve Owner", role: "chef/owner" },
      { name: "Flo Press", role: "Named in article" },
      { name: "Gus Plans", role: "Plan-review contact (operator role unverified)" },
    ],
  });

  assert.deepEqual(payload.contacts.map(c => `${c.firstname} ${c.lastname}: ${c.jobtitle}`), [
    "Eve Owner: Owner", "Dee Operator: Operator", "Ann Director: Director",
  ]);
  // Every person stays in the labeled list even when not a contact.
  assert.match(payload.contacts[0].openingsignal_people, /^Agent for Service of Process · Bob Agent · Source: /m);

  const flagged = contactCompanyPayload({ restaurant_name: "Cafe", people: [
    { name: "Pat Kim", role: "Permit contact (email pat@permits.example)", is_outreach_contact: true },
  ] });

  assert.equal(flagged.contacts[0].jobtitle, "Permit contact");
});

test("every exported list line is labeled with type, value and source", () => {
  const payload = contactCompanyPayload({
    ...OWNER_LEAD,
    instagram_handle: "cafe",
    evidence: { web_presence: { best_website_url: "https://cafe.example" } },
    people: [...OWNER_LEAD.people, { name: "Two Hands", role: "operator", entity_type: "organization" }],
  });

  const fields = HUBSPOT_CONTACT_FIELDS.map(field => field.name);

  for (const contact of payload.contacts)
    for (const field of fields) {
      assert.ok(contact[field], field);

      for (const row of contact[field].split("\n"))
        assert.match(row, /^[^·]+ · [^·]+ · Source: \S/, `${field}: ${row}`);
    }

  assert.match(payload.contacts[0].openingsignal_phone_numbers, /^Owner \(Maria Garcia\) · 4155551111 · Source: /m);
});

test("re-pushing a lead updates the same HubSpot contacts instead of duplicating them", async () => {
  type Stored = { id: string; properties: Record<string, string>; companies: Set<string> };

  const contacts: Stored[] = [];
  let companies = 0;

  const connection = {
    id: "connection", status: "connected", hubspot_portal_id: "123",
    access_token_encrypted: encryptHubSpot("access", hubspotSettings.encryptionKey, TEAM),
    refresh_token_encrypted: encryptHubSpot("refresh", hubspotSettings.encryptionKey, TEAM),
  };

  // A failed first export leaves no ledger row, so the retry reaches HubSpot again.
  const store = {
    providerConnection: async () => connection, exported: async () => null,
    lockProvider: async () => connection, reserve: async () => true,
    release: async () => {}, finish: async () => {},
  };

  const client = { api: async (_session: unknown, path: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : {};

    if (path === "/crm/v3/properties/contacts") return Response.json({ results: HUBSPOT_CONTACT_FIELDS.map(f => ({ ...f, type: "string" })) });

    if (path === "/crm/v3/objects/companies/search") return Response.json({ results: companies ? [{ id: "10" }] : [] });

    if (path === "/crm/v3/objects/companies") { companies++;

 return Response.json({ id: "10" }); }

    if (path === "/crm/v3/objects/companies/10") return Response.json({ id: "10" });

    if (path === "/crm/v3/objects/contacts/search") {
      const filters: { propertyName: string; operator: string; value?: string }[] = body.filterGroups[0].filters;

      const match = contacts.find(c => filters.every(f =>
        f.propertyName === "associations.company" ? c.companies.has(f.value!)
          : f.operator === "NOT_HAS_PROPERTY" ? !c.properties[f.propertyName]
            : c.properties[f.propertyName]?.toLowerCase() === f.value?.toLowerCase()));

      return Response.json({ results: match ? [{ id: match.id }] : [] });
    }

    if (path === "/crm/v3/objects/contacts") {
      contacts.push({ id: String(20 + contacts.length), properties: body.properties, companies: new Set() });

      return Response.json({ id: contacts[contacts.length - 1].id });
    }

    const patched = path.match(/^\/crm\/v3\/objects\/contacts\/(\d+)$/);

    if (patched) {
      const contact = contacts.find(c => c.id === patched[1])!;
      Object.assign(contact.properties, body.properties);

      return Response.json({ id: contact.id });
    }

    const association = path.match(/^\/crm\/v4\/objects\/contacts\/(\d+)\/associations\/default\/companies\/(\d+)$/);

    if (association) {
      contacts.find(c => c.id === association[1])!.companies.add(association[2]);

      return new Response(null, { status: 204 });
    }

    throw new Error(`unexpected ${init.method} ${path}`);
  } };

  const service = new HubSpotService(store as never, hubspotSettings, client as never);
  const context = { teamId: TEAM, userId: USER, canManage: true };
  const lead = { ...OWNER_LEAD, people: [...OWNER_LEAD.people, { name: "Sam Lee", role: "operator" }] };
  const first = await service.export(context, lead);
  assert.equal(first.status, "exported");
  assert.equal(contacts.length, 2);
  const second = await service.export(context, lead);
  assert.equal(second.status, "exported");
  // Sam has no email, so the retry matches him by name and company.
  assert.equal(contacts.length, 2);
  assert.equal(companies, 1);
  assert.deepEqual(contacts.map(c => `${c.properties.firstname} ${c.properties.lastname}`), ["Maria Garcia", "Sam Lee"]);
  assert.ok(contacts.every(c => c.companies.has("10")));
  // A business contact from a lead without people is also matched on retry.
  const business = { id: "lead-2", restaurant_name: "Cafe" };
  await service.export(context, business);
  await service.export(context, business);
  assert.equal(contacts.filter(c => c.properties.jobtitle === "Business contact").length, 1);
});

test("source labels are plain words, never pipeline keys, empty labels or repeated links", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    people: [
      { name: "Ethan Park", role: "owner", source: "web_research_owner_v1" },
      { name: "Julian Scharman", role: "FBN registered owner", source: "analysis_contact_v1:fbn_filing" },
      {
        name: "Steve Rawlings", role: "operator",
        attribution_sources: [{ url: "https://planning.lacity.gov/case/1", label: "" }, { url: "https://planning.lacity.gov/case/1", label: "planning:la_city_planning_case" }],
      },
    ],
    phone_numbers: [
      { number: "4155550000", attribution_sources: [{ url: null, label: "quality_gate:brea_hdl" }] },
      { number: "4155550001", source: "web_research:official_website", source_title: "Menu\n      1523 S Bundy - Hours" },
    ],
    emails: [{ address: "hi@cafe.example", source: "sd deh permit; sd_deh_permit" }],
  });

  const text = HUBSPOT_CONTACT_FIELDS.map(field => payload.contacts[0][field.name] || "").join("\n");

  for (const row of text.split("\n").filter(Boolean)) {
    const source = row.split(" · Source: ")[1].replace(/https?:\/\/\S+/g, "");
    assert.doesNotMatch(source, /_|\bv\d\b|^: |; : /, row);
  }

  assert.match(text, /^Owner · Ethan Park · Source: Name: Web research$/m);
  assert.match(text, /^FBN registered owner · Julian Scharman · Source: Name: FBN filing$/m);
  // One link is listed once, under a readable label.
  assert.match(text, /^Operator · Steve Rawlings · Source: Name: Government record: https:\/\/planning.lacity.gov\/case\/1$/m);
  assert.match(text, /· 4155550000 · Source: OpeningSignal review$/m);
  // A multi-line title stays on its own labeled line.
  assert.match(text, /· 4155550001 · Source: Menu 1523 S Bundy Hours; Official website$/m);
  assert.match(text, /· hi@cafe.example · Source: Health permit$/m);
});

test("filing names, role text in names, landlords and managers get the right contact treatment", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Cafe",
    people: [
      { name: "KIM, EUNJI", role: "owner" },
      { name: "Architect David Wick", role: "facility owner" },
      { name: "Doc Tran", roles: ["permit owner", "property_owner"], is_outreach_contact: true },
      { name: "Lee Chan", role: "Manager" },
      { name: "Ana Ruiz", role: "SVP GLOBAL EXPERIENCES, Director" },
    ],
  });

  assert.deepEqual(payload.contacts.map(c => `${c.firstname} ${c.lastname}: ${c.jobtitle}`), [
    "Eunji Kim: Owner", "Lee Chan: Manager", "Ana Ruiz: SVP global experiences, Director",
  ]);
  const people = payload.contacts[0].openingsignal_people;
  assert.match(people, /^SVP global experiences, Director · Ana Ruiz · /m);
  assert.match(people, /^Facility owner · Architect David Wick · /m);
  const suffixed = contactCompanyPayload({ restaurant_name: "Cafe", people: [{ name: "John Smith, Jr.", role: "owner" }] }).contacts[0];
  assert.deepEqual([suffixed.firstname, suffixed.lastname], ["John", "Smith"]);

  const flagged = contactCompanyPayload({ restaurant_name: "Cafe", people: [
    { name: "Pat Kim", role: "Plan check contact, Kenny Brothers Inc", is_outreach_contact: true },
  ] });

  assert.equal(flagged.contacts[0].jobtitle, "Plan check contact");
});

type SearchReply = (object: string, attempt: number, body: string) => Response;

test("a published hiring email keeps its purpose when attached to a named owner", () => {
  const result = contactCompanyPayload({ restaurant_name: "Tilted Trophy", people: [
    { name: "Michelle Blick", role: "Owner", source: "press_coverage" },
  ], emails: [{ address: "michelle@luckysgroup.com", role: "Hiring contact", contact_type: "hiring_contact", person_name: "Michelle Blick", source: "press_coverage", source_url: "https://siouxfalls.business/tilted-trophy-opens-first-sioux-falls-location/" }] });

  assert.equal(result.contacts[0].jobtitle, "Owner");
  assert.equal(result.contacts[0].email, "michelle@luckysgroup.com");
  assert.match(result.contacts[0].openingsignal_contact_sources, /^Hiring contact email · michelle@luckysgroup.com/m);
  assert.doesNotMatch(result.contacts[0].openingsignal_contact_sources, /^Owner email/m);
});

test("reachable owners survive the three-person cap and explicit holds never become contacts", () => {
  const result = contactCompanyPayload({ restaurant_name: "Cafe", people: [
    { name: "Amy Baker", role: "Owner" },
    { name: "Beth Clark", role: "Owner" },
    { name: "Cara Davis", role: "Owner" },
    { name: "Dina Evans", role: "Owner", email: "dina@example.com" },
    { name: "Held Owner", role: "Owner", email: "held@example.com", is_outreach_contact: false },
    { name: "Permit Contractor", roles: ["Owner", "Contractor"], is_outreach_contact: true },
  ] });

  assert.deepEqual(result.contacts.map(c => c.firstname), ["Dina", "Amy", "Beth"]);
  assert.equal(result.contacts[0].email, "dina@example.com");

  const excluded = contactCompanyPayload({ restaurant_name: "Cafe", people: [
    { name: "Helen Price", role: "Founder", is_outreach_contact: false },
    { name: "Peter James", roles: ["Owner", "Contractor"], is_outreach_contact: true },
  ], phone_numbers: [{ number: "4155551234", person_name: "Helen Price", role: "Founder" }] });

  assert.ok(excluded.contacts.every(c => c.firstname !== "Helen" && c.firstname !== "Peter"));

  const personal = contactCompanyPayload({ restaurant_name: "Cafe", people: [
    { name: "Maria Garcia", role: "Owner", phone: "4155551234" },
  ] });

  assert.equal(personal.contacts[0].phone, "4155551234");
  assert.equal(personal.company.phone, undefined);
});

function searchHarness(reply: SearchReply) {
  const calls: string[] = [];
  const created: string[] = [];
  const waits: number[] = [];
  const attempts = new Map<string, number>();

  const connection = {
    id: "connection", status: "connected", hubspot_portal_id: "123",
    access_token_encrypted: encryptHubSpot("access", hubspotSettings.encryptionKey, TEAM),
    refresh_token_encrypted: encryptHubSpot("refresh", hubspotSettings.encryptionKey, TEAM),
  };

  const finishes: Array<Record<string, unknown>> = [];

  const store = {
    providerConnection: async () => connection, exported: async () => null,
    lockProvider: async () => connection, reserve: async () => true,
    release: async () => {}, finish: async (_row: unknown, patch: Record<string, unknown>) => { finishes.push(patch); },
  };

  const client = { api: async (_session: unknown, path: string, init: RequestInit) => {
    calls.push(`${init.method} ${path}`);

    if (path === "/crm/v3/properties/contacts") return Response.json({ results: HUBSPOT_CONTACT_FIELDS.map(f => ({ ...f, type: "string" })) });
    const search = path.match(/^\/crm\/v3\/objects\/(\w+)\/search$/);

    if (search) {
      const key = `${search[1]}:${String(init.body)}`;
      const attempt = (attempts.get(key) || 0) + 1;
      attempts.set(key, attempt);

      return reply(search[1], attempt, String(init.body));
    }

    if (path.includes("associations")) return new Response(null, { status: 204 });

    if (init.method === "POST") {
      const body = JSON.parse(String(init.body));
      created.push(path.includes("companies") ? "company" : `${body.properties.firstname ?? ""} ${body.properties.lastname}`.trim());
    }

    return Response.json({ id: path.includes("companies") ? "10" : String(20 + created.length) });
  } };

  const service = new HubSpotService(store as never, hubspotSettings, client as never, async (ms: number) => { waits.push(ms); });

  return { service, calls, created, waits, finishes };
}

const TWO_PEOPLE = { ...OWNER_LEAD, people: [...OWNER_LEAD.people, { name: "Sam Lee", role: "operator" }] };
const CONTEXT = { teamId: TEAM, userId: USER, canManage: true };

test("a rate-limited search is retried with backoff before deciding to create", async () => {
  const h = searchHarness((object, attempt) => attempt === 1
    ? new Response(null, { status: 429, headers: { "Retry-After": "2" } })
    : Response.json({ results: [{ id: object === "companies" ? "10" : "20" }] }));

  const result = await h.service.export(CONTEXT, TWO_PEOPLE);
  assert.equal(result.status, "exported");
  // Every search found the existing record after one retry, so nothing was created.
  assert.deepEqual(h.created, []);
  assert.ok(h.waits.length >= 3 && h.waits.every(ms => ms === 2000), String(h.waits));
});

test("a contact whose search keeps failing is skipped and reported, never created blindly", async () => {
  // Contact search down for everyone: nothing that could duplicate a person is created, and the export can be retried.
  const failing = searchHarness(object => object === "contacts" ? new Response(null, { status: 503 }) : Response.json({ results: [] }));
  await assert.rejects(failing.service.export(CONTEXT, TWO_PEOPLE), { code: "hubspot_search_unavailable" });
  assert.deepEqual(failing.created, ["company"]);
  assert.equal(failing.finishes[0].status, "failed");
  assert.deepEqual(failing.waits, [1000, 2000, 1000, 2000]);

  // Only Sam's search fails: Maria is created and Sam is reported.
  const partial = searchHarness((_object, _attempt, body) =>
    body.includes("Sam") ? new Response(null, { status: 429 }) : Response.json({ results: [] }));

  const result = await partial.service.export(CONTEXT, TWO_PEOPLE);
  assert.equal(result.status, "exported");
  assert.deepEqual(partial.created, ["company", "Maria Garcia"]);
  assert.deepEqual("skipped_contacts" in result ? result.skipped_contacts : null, [{ name: "Sam Lee", reason: "search_unavailable" }]);
  assert.equal(partial.finishes[0].error_code, "hubspot_contacts_skipped");
});

test("a failed company search stops the export before anything is created", async () => {
  for (const status of [400, 429, 500]) {
    const h = searchHarness(() => new Response(null, { status }));
    await assert.rejects(h.service.export(CONTEXT, TWO_PEOPLE), { code: "hubspot_search_unavailable" });
    assert.deepEqual(h.created, []);
    assert.equal(h.calls.filter(c => c.endsWith("/search")).length, status === 400 ? 1 : 3);
  }
});


test("Made Wright and Tacos preserve precise titles without borrowing business channels", () => {
  for (const [name, role, source] of [
    ["Jake Wright", "Co-owner", "https://whatnow.com/san-diego/restaurants/made-wright-beer-co-to-debut-in-escondido/"],
    ["ANGEL ENRIQUE CABRERA VARGAS", "President", "https://comptroller.texas.gov/taxes/franchise/account-status/search/32076115263"],
  ]) {
    const result = contactCompanyPayload({restaurant_name: "Restaurant", people: [{
      name, role, roles: [role], source_url: source, is_outreach_contact: true,
      attribution_sources: [{url: source, role}],
    }], emails: [{address: "contact@restaurant.example", role: "Business email"}]});

    assert.equal(result.contacts[0].jobtitle, role);
    assert.equal(result.contacts[0].email, undefined);
    assert.equal(result.contacts[0].phone, undefined);
    assert.ok(result.contacts[0].openingsignal_contact_sources.includes(source));
    assert.equal(result.contacts[1].jobtitle, "Business contact");
    assert.equal(result.contacts[1].email, "contact@restaurant.example");
  }
});

test("official general inquiries export separately from founders, with exclusions intact", () => {
  const source = "https://www.comfortfoodieshtx.com/contact";

  const inquiry = {address: "info@comfortfoodieshtx.com", role: "General inquiries", contact_type: "business",
    source_type: "official_website", source_url: source, is_outreach_contact: true};

  const people = [{name: "Jeff", role: "Co-founder", source_type: "official_website",
    source_url: "https://www.comfortfoodieshtx.com/aboutus", is_outreach_contact: true}];

  for (const knownPeople of [people, []]) {
    const result = contactCompanyPayload({restaurant_name: "Comfort Foodies", people: knownPeople, emails: [inquiry]});
    const business = result.contacts.find(person => person.jobtitle === "Business contact")!;
    assert.equal(business.email, inquiry.address);
    assert.ok(business.openingsignal_contact_sources.includes(source));

    for (const person of result.contacts.filter(person => person.firstname)) assert.equal(person.email, undefined);
  }

  for (const exclusion of [{location_scope: "other_location"}, {is_outreach_contact: false}, {person_name: "Jeff"},
    {role: "Hiring contact"}, {contact_type: undefined}, {source_url: undefined},
    {verification_status: "held"}, {verification_status: "rejected"}]) {
    const result = contactCompanyPayload({restaurant_name: "Comfort Foodies", people, emails: [{...inquiry, ...exclusion}]});
    assert.ok(result.contacts.filter(person => person.jobtitle === "Business contact").every(person => person.email === undefined), JSON.stringify(exclusion));
  }
});


test("a held duplicate general-inquiries observation overrides a positive one", () => {
  const channel = {address: "info@comfortfoodieshtx.com", role: "General inquiries", contact_type: "business",
    source_type: "official_website", source_url: "https://www.comfortfoodieshtx.com/contact", is_outreach_contact: true};

  for (const verification_status of ["held", "rejected", "unverified", "conflict", "superseded"]) {
    for (const emails of [[channel, {...channel, verification_status}], [{...channel, verification_status}, channel]]) {
      const result = contactCompanyPayload({restaurant_name: "Comfort Foodies", emails});
      assert.ok(result.contacts.every(person => person.email === undefined), verification_status);

      if (verification_status === "unverified") {
        // Ordinary uncertainty remains recorded; it is not a channel rejection.
        assert.match(result.contacts[0].openingsignal_emails, /info@comfortfoodieshtx.com/);
      } else {
        assert.doesNotMatch(JSON.stringify(result), /info@comfortfoodieshtx.com/);
      }
    }
  }
});


test("Chipotle's stock-exchange disclosure never displaces a named filing officer", () => {
  const result = contactCompanyPayload({restaurant_name: "Chipotle Mexican Grill Store #5256", people: [
    {name: "ADAM TAYLER RYMER", role: "CHIEF FINANCIAL OFFICER", roles: ["CHIEF FINANCIAL OFFICER", "TREASURER", "VICE PRESIDENT"], source: "abc_licenses"},
    {name: "JOHN ROBERT HARTUNG", role: "PRESIDENT", source: "abc_licenses"},
    {name: "HELEN NICOLE KAMINSKI", role: "SECRETARY/ASST SEC", source: "abc_licenses"},
    {name: "PUBLICLY TRADED ON NYSE", role: "STOCKHOLDER", source: "abc_licenses"},
  ]});

  assert.deepEqual(result.contacts.map(person => [person.lastname, person.jobtitle]), [
    ["Rymer", "Chief financial officer, Treasurer, Vice president"],
    ["Hartung", "President"], ["Kaminski", "Secretary/asst sec"],
  ]);
  assert.match(result.contacts[0].openingsignal_people, /Filing disclosure · Publicly Traded On Nyse/);

  for (const person of result.contacts) {
    assert.equal(person.email, undefined);
    assert.equal(person.phone, undefined);
  }
});

test("members keep their filed titles without becoming owners or generic officers", () => {
  for (const role of ["Manager, Member", "Managing Member", "Secretary", "Treasurer"]) {
    const result = contactCompanyPayload({restaurant_name: "Filing example", people: [
      {name: "Giovani D Vidal Valle", role, source: "ca_sos", source_url: "https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/121035025103029001109157027212117015057054125013"},
    ]});

    assert.equal(result.contacts[0].jobtitle, role);
    assert.equal(result.contacts[0].email, undefined);
    assert.equal(result.contacts[0].phone, undefined);
  }
});
