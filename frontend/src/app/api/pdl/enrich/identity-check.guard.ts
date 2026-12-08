import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

type Call = { table: string; method: string; args: unknown[] };

/**
 * Supabase stand-in that records every write. Reads return the given profile
 * and lead row; everything else resolves empty.
 */
function recordingClient(lead: Record<string, unknown>, calls: Call[]) {
  function chain(table: string): unknown {
    const result = { data: null, error: null };

    return new Proxy(() => undefined, {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown) => unknown) => resolve(result);
        }

        return (...args: unknown[]) => {
          calls.push({ table, method: String(prop), args });

          if (table === "profiles" && prop === "maybeSingle") {
            return Promise.resolve({ data: { tier: "pro", subscription_status: "active" }, error: null });
          }

          if (table === "restaurants_prod" && (prop === "single" || prop === "maybeSingle")) {
            return Promise.resolve({ data: lead, error: null });
          }

          if (prop === "maybeSingle" || prop === "single") return Promise.resolve(result);

          return chain(table);
        };
      },
    });
  }

  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from: (table: string) => chain(table),
  };
}

// Captured from a prod Los Angeles lead enriched on 2026-09-23 (Ben's Bagels):
// the clicked member's only address is their CA SOS Statement of Information
// address in Santa Monica; a held filer sits on the same record.
const lead = {
  id: "lead-1",
  restaurant_name: "Ben's Bagels",
  address: "3175 Glendale Blvd, Los Angeles, CA 90039",
  city: "Los Angeles",
  state: "CA",
  zip_code: "90039",
  phone_numbers: [],
  emails: [],
  people: [
    {
      name: "Sadie Newman",
      role: "Manager, Member",
      roles: ["Manager, Member", "Member/Manager"],
      source: "ca_sos",
      address: "3130 WILSHIRE BLVD., SUITE 600, SANTA MONICA, CA 90403",
      source_url: "https://bizfileonline.sos.ca.gov/",
    },
    { name: "Filing Agent Person", role: "filer", source: "ca_sos", is_outreach_contact: false },
  ],
};

function searchbugBody(person: Record<string, unknown>) {
  return JSON.stringify({ rows: "1", people: { person } });
}

const namesakeInLosAngeles = {
  names: { name: { firstName: "Sadie", lastName: "Newman" } },
  addresses: { address: { fullStreet: "1200 N Vermont Ave", city: "Los Angeles", state: "CA", zip: "90029" } },
  phones: { phone: { phoneNumber: "3235550100", phoneType: "Mobile" } },
};

const atFilingAddress = {
  ...namesakeInLosAngeles,
  addresses: { address: { fullStreet: "3130 Wilshire Blvd Ste 600", city: "Santa Monica", state: "CA", zip: "90403" } },
  phones: { phone: { phoneNumber: "3105550100", phoneType: "Mobile" } },
};

async function enrich(
  searchbugPerson: Record<string, unknown>,
  t: { mock: { method: typeof import("node:test").mock.method } },
  opts: { leadRecord?: Record<string, unknown>; personName?: string } = {}
) {
  const calls: Call[] = [];
  const providerUrls: string[] = [];
  const providerBodies: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: unknown, init?: RequestInit) => {
    providerUrls.push(String(url));
    providerBodies.push(typeof init?.body === "string" ? init.body : "");

    return new Response(searchbugBody(searchbugPerson), { status: 200 });
  });
  const targetLead = opts.leadRecord ?? lead;
  const client = recordingClient(targetLead, calls);

  const handler = createEnrichmentPostHandler({
    createServerClient: (() => client) as never,
    createServiceRoleClient: (() => client) as never,
    getMonthlyEnrichmentCount: (async () => 0) as never,
  });

  const response = await handler(new NextRequest("http://localhost/api/pdl/enrich", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify({
      restaurantId: String(targetLead.id || "lead-1"),
      personName: opts.personName ?? "Sadie Newman",
    }),
  }));

  // restaurants_prod is read-only to users; the paid result goes to the
  // service-role results table instead.
  assert.ok(!calls.some((c) => c.table === "restaurants_prod" && c.method === "update"));
  const store = calls.find((c) => c.table === "contact_enrichment_results" && c.method === "upsert");
  const stored = (store?.args[0] ?? {}) as Record<string, unknown>;

  return { response, body: await response.json(), stored, providerUrls, providerBodies };
}

describe("POST /api/pdl/enrich people-search identity check", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.SEARCHBUG_API_KEY = "test";
    process.env.SEARCHBUG_CO_CODE = "test";
    process.env.PEOPLEDATALABS_API_KEY = "test";
    delete process.env.CONTACT_ENRICHMENT_PDL_ENABLED;
    delete process.env.TRESTLE_API_KEY;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("stores a namesake in the lead city as an unverified possible match, not as the owner's phone", async (t) => {
    const { response, body, stored, providerUrls } = await enrich(namesakeInLosAngeles, t as never);

    assert.equal(response.status, 200);
    assert.equal(body.match_status, "unverified_possible_match");
    assert.equal(body.has_direct_contact, false);
    assert.equal(body.phone, "+13235550100"); // shown to the paying user, labelled
    assert.deepEqual(body.match_reasons, ["person_address_on_lead_not_matched"]);

    assert.equal(stored.person_key, "sadie newman");
    assert.equal(stored.match_status, "unverified_possible_match");
    const sadie = stored.person_patch as Record<string, unknown>;
    assert.equal(sadie.phone, undefined);
    assert.equal((sadie.unverified_possible_match as { phone: string }).phone, "+13235550100");
    assert.equal((sadie.contact_match as { status: string }).status, "unverified_possible_match");
    // A namesake's numbers are kept for audit but never listed as the owner's.
    assert.equal(sadie.phones, undefined);
    assert.deepEqual(body.phones, []);
    const all = sadie.searchbug_contacts as { status: string; phones: Array<{ number: string }> };
    assert.equal(all.status, "unverified_possible_match");
    assert.equal(all.phones[0].number, "+13235550100");
    // The raw SearchBug answer is kept for accuracy audits.
    const raw = stored.provider_response as { people: unknown[]; request: { FNAME: string } };
    assert.equal(raw.people.length, 1);
    assert.equal(raw.request.FNAME, "Sadie");
    // PDL is skipped by default (0 contacts in 154 prod lookups).
    assert.deepEqual(providerUrls.map((u) => new URL(u).host), ["data.searchbug.com"]);
  });

  it("accepts a hit at the person's filing address and records the match basis", async (t) => {
    const { body, stored } = await enrich(atFilingAddress, t as never);

    assert.equal(body.match_status, "verified");
    assert.equal(body.has_direct_contact, true);
    assert.ok(body.match_basis.includes("person_address_match"));

    assert.equal(stored.phone, "+13105550100");
    assert.equal(stored.match_status, "verified");
    const sadie = stored.person_patch as Record<string, unknown>;
    assert.equal(sadie.phone, "+13105550100");
    assert.equal(sadie.unverified_possible_match, undefined);
    const match = sadie.contact_match as { status: string; provider: string; basis: string[] };
    assert.equal(match.status, "verified");
    assert.equal(match.provider, "searchbug");
    assert.ok(match.basis.includes("person_address_match"));
  });

  // Zim's Cafe (Bakersfield, 2026-12-07): CA ABC primary_owner uses
  // "FAHEL  TAMER EMAD" while people[] collapsed spaces to "FAHEL TAMER EMAD"
  // and the UI sent "Fahel Tamer Emad".
  it("queries SearchBug with First/Middle/Last from raw ABC double-spaced primary_owner and rejects mismatched first-name relative", async (t) => {
    const zimsCafe = {
      id: "lead-zims",
      restaurant_name: "Zim's Cafe",
      address: "123 Main St, Bakersfield, CA 93309",
      city: "Bakersfield",
      state: "CA",
      zip_code: "93309",
      phone_numbers: [],
      emails: [],
      people: [
        { name: "FAHEL TAMER EMAD", role: "ABC primary owner", source: "abc_licenses" },
      ],
      evidence: {
        abc_licenses: [{ primary_owner: "FAHEL  TAMER EMAD", business_name: "ZIM'S CAFE" }],
      },
    };

    const relativeHit = {
      names: { name: { firstName: "EMAD", middleName: "TAMER", lastName: "FAHEL" } },
      addresses: { address: { city: "Bakersfield", state: "CA", zip: "93309" } },
      phones: { phone: { phoneNumber: "6615550199", phoneType: "Mobile" } },
    };

    const { body, stored, providerBodies } = await enrich(relativeHit, t as never, {
      leadRecord: zimsCafe,
      personName: "Fahel Tamer Emad",
    });

    const sbParams = new URLSearchParams(providerBodies[0]);
    assert.equal(sbParams.get("FNAME"), "TAMER");
    assert.equal(sbParams.get("MNAME"), "EMAD");
    assert.equal(sbParams.get("LNAME"), "FAHEL");
    assert.equal(body.match_status, "unverified_possible_match");
    assert.equal(body.has_direct_contact, false);
    assert.deepEqual(body.match_reasons, ["candidate_name_mismatch"]);
    assert.equal(stored.match_status, "unverified_possible_match");
  });

  it("verifies an exact first/last SearchBug hit for an ABC primary owner without flipping corporate officers", async (t) => {
    const zimsCafe = {
      id: "lead-zims",
      restaurant_name: "Zim's Cafe",
      address: "123 Main St, Bakersfield, CA 93309",
      city: "Bakersfield",
      state: "CA",
      zip_code: "93309",
      phone_numbers: [],
      emails: [],
      people: [
        { name: "FAHEL TAMER EMAD", role: "ABC primary owner", source: "abc_licenses" },
      ],
    };

    const exactHit = {
      names: { name: { firstName: "TAMER", middleName: "E", lastName: "FAHEL" } },
      addresses: { address: { city: "Bakersfield", state: "CA", zip: "93309" } },
      phones: { phone: { phoneNumber: "6615550142", phoneType: "Mobile" } },
    };

    const { body, providerBodies } = await enrich(exactHit, t as never, {
      leadRecord: zimsCafe,
      personName: "Fahel Tamer Emad",
    });

    const sbParams = new URLSearchParams(providerBodies[0]);
    assert.equal(sbParams.get("FNAME"), "TAMER");
    assert.equal(sbParams.get("LNAME"), "FAHEL");
    assert.equal(body.match_status, "verified");
    assert.equal(body.has_direct_contact, true);

    const corpLead = {
      id: "lead-corp",
      restaurant_name: "Chipotle",
      address: "100 Broadway, Los Angeles, CA 90012",
      city: "Los Angeles",
      state: "CA",
      zip_code: "90012",
      phone_numbers: [],
      emails: [],
      people: [
        { name: "ADAM TAYLER RYMER", role: "CHIEF FINANCIAL OFFICER", source: "abc_licenses" },
      ],
    };

    const corpResult = await enrich(
      {
        names: { name: { firstName: "ADAM", middleName: "TAYLER", lastName: "RYMER" } },
        addresses: { address: { city: "Los Angeles", state: "CA", zip: "90012" } },
        phones: { phone: { phoneNumber: "2135550142", phoneType: "Mobile" } },
      },
      t as never,
      { leadRecord: corpLead, personName: "Adam Tayler Rymer" }
    );

    const corpSbParams = new URLSearchParams(corpResult.providerBodies[0]);
    assert.equal(corpSbParams.get("FNAME"), "Adam");
    assert.equal(corpSbParams.get("LNAME"), "Rymer");
    assert.equal(corpResult.body.match_status, "verified");
  });
});
