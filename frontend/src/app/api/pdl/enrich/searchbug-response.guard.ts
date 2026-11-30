import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

type Call = { table: string; method: string; args: unknown[] };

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

// The clicked owner's filing address is the lead's own address, so a SearchBug
// person at that address is a verified match.
const lead = {
  id: "lead-1",
  restaurant_name: "Lava Coffee",
  address: "107 S Kenwood St, Glendale, CA 91205",
  city: "Glendale",
  state: "CA",
  zip_code: "91205",
  phone_numbers: [],
  emails: [],
  people: [{ name: "Rene Megertechians", role: "Owner", source: "ca_sos" }],
};

// Shapes copied from stored prod SearchBug responses (Oct 2026).
const atLeadAddress = {
  names: { name: { firstName: "RENE", lastName: "MEGERTECHIANS" } },
  deceased: "No",
  addresses: {
    address: { fullStreet: "107 S KENWOOD ST", city: "GLENDALE", state: "CA", zip: "91205", lastDate: "10/01/2026" },
  },
  phones: {
    phone: [
      // SearchBug lists an old landline first; the recent mobile is the live one.
      { phoneNumber: "8182420000", phoneType: "Residential", carrier: "PACIFIC BELL", lastDate: { year: "2019", month: "06", day: "01" } },
      { phoneNumber: "8187474206", phoneType: "Mobile", carrier: "T-MOBILE USA INC.", lastDate: { year: "2026", month: "09", day: "15" } },
    ],
  },
  emailRecords: { emailRecord: [{ email: { emailAddress: "RENE.MEGER@GMAIL.COM" } }] },
};

type Route = (url: URL) => Response;

async function enrich(route: Route, t: { mock: { method: typeof import("node:test").mock.method } }) {
  const calls: Call[] = [];
  const urls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (input: unknown) => {
    const url = new URL(String(input));
    urls.push(url);

    return route(url);
  });
  const client = recordingClient(lead, calls);

  const handler = createEnrichmentPostHandler({
    createServerClient: (() => client) as never,
    createServiceRoleClient: (() => client) as never,
    getMonthlyEnrichmentCount: (async () => 0) as never,
  });

  const response = await handler(new NextRequest("http://localhost/api/pdl/enrich", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify({ restaurantId: "lead-1", personName: "Rene Megertechians" }),
  }));

  const usage = calls
    .filter((c) => c.table === "contact_enrichment_api_calls" && c.method === "insert")
    .flatMap((c) => c.args[0] as Array<Record<string, unknown>>);

  const stored = calls.find((c) => c.table === "contact_enrichment_results" && c.method === "upsert");

  return { response, body: await response.json(), usage, stored, urls };
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe("POST /api/pdl/enrich SearchBug responses", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.SEARCHBUG_API_KEY = "test";
    process.env.SEARCHBUG_CO_CODE = "test";
    delete process.env.CONTACT_ENRICHMENT_PDL_ENABLED;
    delete process.env.TRESTLE_API_KEY;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("reports a suspended SearchBug account as unavailable, not as no contact found", async (t) => {
    // Live SearchBug answer on 2026-11-17: HTTP 200 with an error body.
    const { response, body, usage, stored } = await enrich(
      () => json({ Status: "Error", Data: null, Error: "Account is suspended. Please contact support." }),
      t as never,
    );

    assert.equal(response.status, 503);
    assert.equal(body.code, "CONTACT_PROVIDER_UNAVAILABLE");
    assert.equal(stored, undefined); // nothing paid, nothing cached
    const row = usage.find((r) => r.provider === "searchbug");
    assert.equal(row?.provider_status, "provider_error");
    assert.equal(row?.error, "Account is suspended. Please contact support.");
    assert.equal(row?.matched, false);
  });

  it("picks the recent mobile over an old landline listed first", async (t) => {
    const { response, body } = await enrich(() => json({ rows: "1", people: { person: atLeadAddress } }), t as never);

    assert.equal(response.status, 200);
    assert.equal(body.match_status, "verified");
    assert.equal(body.phone, "+18187474206");
    assert.equal(body.phone_type, "Mobile");
    assert.equal(body.email, "RENE.MEGER@GMAIL.COM");
  });

  it("saves and returns every phone and email SearchBug returned, not just the best", async (t) => {
    const { body, stored } = await enrich(() => json({ rows: "1", people: { person: atLeadAddress } }), t as never);

    assert.deepEqual(body.phones.map((p: { number: string }) => p.number), ["+18187474206", "+18182420000"]);
    assert.deepEqual(body.phones.map((p: { stale: boolean }) => p.stale), [false, true]);
    assert.equal(body.phones[0].last_seen, "2026-09-15");
    assert.equal(body.phones[1].carrier, "PACIFIC BELL");
    assert.deepEqual(body.emails, ["RENE.MEGER@GMAIL.COM"]);
    const patch = (stored?.args[0] as { person_patch: Record<string, unknown> }).person_patch;
    assert.equal((patch.phones as unknown[]).length, 2);
    const all = patch.searchbug_contacts as { status: string; phones: unknown[] };
    assert.equal(all.status, "verified");
    assert.equal(all.phones.length, 2);
  });

  it("never offers a deceased person's phone, even as a possible match", async (t) => {
    const { body, stored } = await enrich(
      () => json({ rows: "1", people: { person: { ...atLeadAddress, deceased: "Yes" } } }),
      t as never,
    );

    assert.equal(body.phone, null);
    assert.equal(body.has_direct_contact, false);
    const patch = ((stored?.args[0] ?? {}) as { person_patch?: Record<string, unknown> }).person_patch ?? {};
    assert.equal(patch.unverified_possible_match, undefined);
    assert.deepEqual((patch.contact_match as { reasons: string[] }).reasons, ["candidate_deceased"]);
  });

  it("grades the SearchBug phone with Trestle Real Contact v1.1 and logs the call", async (t) => {
    process.env.TRESTLE_API_KEY = "test";

    const { body, usage, urls } = await enrich((url) => {
      if (url.host === "data.searchbug.com") return json({ rows: "1", people: { person: atLeadAddress } });

      if (url.pathname === "/3.0/phone_intel") {
        return json({ is_valid: true, activity_score: 100, line_type: "Mobile", carrier: "T-Mobile USA" });
      }

      // Real v1.1 answer shape for a SearchBug owner phone (2026-11-17).
      return json({
        "phone.is_valid": true,
        "phone.activity_score": 100,
        "phone.linetype": "Mobile",
        "phone.name_match": true,
        "phone.contact_grade": "A",
        errors: null,
        warnings: [],
      });
    }, t as never);

    const realContact = urls.find((u) => u.pathname.endsWith("/real_contact"));
    assert.equal(realContact?.pathname, "/1.1/real_contact");
    assert.equal(realContact?.searchParams.get("name"), "Rene Megertechians");
    assert.equal(body.verification_grade, "A");
    assert.equal(body.verified, true);
    assert.equal(body.phone, "+18187474206");
    const trestle = usage.find((r) => r.provider === "trestle");
    assert.equal(trestle?.provider_status, "matched");
    assert.equal((trestle?.response_summary as { phone_name_match: boolean }).phone_name_match, true);
  });

  it("logs a failed Trestle call instead of dropping it", async (t) => {
    process.env.TRESTLE_API_KEY = "test";

    const { body, usage } = await enrich((url) => {
      if (url.host === "data.searchbug.com") return json({ rows: "1", people: { person: atLeadAddress } });

      if (url.pathname === "/3.0/phone_intel") return json({ is_valid: true, activity_score: 100 });

      return new Response(JSON.stringify({ message: "Forbidden" }), { status: 403 });
    }, t as never);

    assert.equal(body.phone, "+18187474206"); // the SearchBug answer still stands
    const trestle = usage.find((r) => r.provider === "trestle");
    assert.equal(trestle?.provider_status, "error");
    assert.match(String(trestle?.error), /HTTP 403/);
  });
});
