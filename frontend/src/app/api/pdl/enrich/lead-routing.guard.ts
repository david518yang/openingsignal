import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

type Call = { client: "user" | "service"; table: string; method: string; args: unknown[] };

// A few prod ids sit in both restaurants_prod and retail_leads_prod
// (e.g. 4S RANCH MARKET, 2026-11-17) with different people lists.
const foodLead = {
  restaurant_name: "Corner Market (food row)",
  address: "1 Main St",
  city: "Pasadena",
  state: "CA",
  zip_code: "91107",
  phone_numbers: [],
  emails: [],
  people: [{ name: "Food Owner", role: "Owner", source: "ca_sos" }],
};

const retailLead = {
  restaurant_name: "The Reserve Market",
  address: "3744 E Colorado Blvd",
  city: "Pasadena",
  state: "CA",
  zip_code: "91107",
  phone_numbers: [],
  emails: [],
  people: [{ name: "Lenore Jiao", role: "Director", source: "abc_licenses" }],
};

function fakeClient(
  kind: "user" | "service",
  calls: Call[],
  tables: Record<string, unknown>,
  profile: Record<string, unknown> | null
) {
  function chain(table: string): unknown {
    return new Proxy(() => undefined, {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown) => unknown) => resolve({ data: null, error: null });
        }

        return (...args: unknown[]) => {
          calls.push({ client: kind, table, method: String(prop), args });

          if (prop === "maybeSingle" || prop === "single") {
            if (table === "profiles") return Promise.resolve({ data: profile, error: null });

            return Promise.resolve({ data: tables[table] ?? null, error: null });
          }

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

async function enrich(opts: {
  leadKind?: "food" | "retail";
  personName: string;
  userTables?: Record<string, unknown>;
  serviceTables?: Record<string, unknown>;
  profile?: Record<string, unknown> | null;
  /** What the database answers to `can_read_leads()`. */
  databaseOpens?: boolean;
}) {
  const calls: Call[] = [];
  const profile = opts.profile === undefined ? { tier: "pro", subscription_status: "active" } : opts.profile;
  const tables = fakeClient("user", calls, opts.userTables ?? {}, profile);
  const user = { ...tables, rpc: async () => ({ data: opts.databaseOpens === true, error: null }) };
  const service = fakeClient("service", calls, opts.serviceTables ?? {}, profile);

  const handler = createEnrichmentPostHandler({
    createServerClient: (() => user) as never,
    createServiceRoleClient: (() => service) as never,
    getMonthlyEnrichmentCount: (async () => 0) as never,
  });

  const response = await handler(new NextRequest("http://localhost/api/pdl/enrich", {
    method: "POST",
    headers: { authorization: "Bearer t", "content-type": "application/json" },
    body: JSON.stringify({ restaurantId: "lead-1", personName: opts.personName, leadKind: opts.leadKind }),
  }));

  const reads = calls.filter((c) => c.method === "select" && /restaurants_prod|retail_leads_prod/.test(c.table));
  const stored = calls.find((c) => c.table === "contact_enrichment_results" && c.method === "upsert");

  const usage = calls
    .filter((c) => c.table === "contact_enrichment_api_calls" && c.method === "insert")
    .flatMap((c) => c.args[0] as Array<Record<string, unknown>>);

  return { response, body: await response.json(), reads, stored, usage, calls };
}

const searchbugHit = {
  rows: "1",
  people: {
    person: {
      names: { name: { firstName: "LENORE", lastName: "JIAO" } },
      deceased: "No",
      addresses: { address: { fullStreet: "3744 E COLORADO BLVD", city: "PASADENA", state: "CA", zip: "91107" } },
      phones: { phone: { phoneNumber: "6265550100", phoneType: "Mobile" } },
    },
  },
};

describe("POST /api/pdl/enrich lead routing (food vs retail)", () => {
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

  it("looks up a retail lead in retail_leads_prod and stores the result under that lead", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(searchbugHit)));

    const { response, body, reads, stored, usage } = await enrich({
      leadKind: "retail",
      personName: "Lenore Jiao",
      serviceTables: { retail_leads_prod: retailLead },
    });

    assert.equal(response.status, 200);
    assert.equal(body.phone, "+16265550100");
    // Retail is read once, with the service role, and food is never read.
    assert.deepEqual(reads.map((r) => `${r.client}:${r.table}`), ["service:retail_leads_prod"]);
    const row = stored?.args[0] as { restaurant_id: string; person_patch: Record<string, unknown> };
    assert.equal(row.restaurant_id, "lead-1");
    assert.equal(row.person_patch.lead_kind, "retail");
    assert.equal((usage[0].response_summary as { lead_kind: string }).lead_kind, "retail");
  });

  it("uses the table the client names when an id exists in both tables", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(searchbugHit)));
    const both = { userTables: { restaurants_prod: foodLead }, serviceTables: { retail_leads_prod: retailLead } };

    const retail = await enrich({ ...both, leadKind: "retail", personName: "Lenore Jiao" });
    assert.equal(retail.response.status, 200);
    assert.deepEqual(retail.reads.map((r) => r.table), ["retail_leads_prod"]);

    const retailRow = retail.stored?.args[0] as { person_patch: { lead_kind: string } };
    assert.equal(retailRow.person_patch.lead_kind, "retail");

    // Same id, food view: only the food row is read and the result says food.
    const food = await enrich({ ...both, leadKind: "food", personName: "Food Owner" });
    assert.deepEqual(food.reads.map((r) => r.table), ["restaurants_prod"]);
    const foodRow = food.stored?.args[0] as { person_patch: { lead_kind: string } } | undefined;

    if (foodRow) assert.equal(foodRow.person_patch.lead_kind, "food");
  });

  it("never falls back to retail when the client says food", async () => {
    const { response, reads } = await enrich({
      leadKind: "food",
      personName: "Lenore Jiao",
      serviceTables: { retail_leads_prod: retailLead },
    });

    assert.equal(response.status, 404);
    assert.deepEqual(reads.map((r) => r.table), ["restaurants_prod"]);
  });

  it("finds a retail lead for an old client that sends no kind", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(searchbugHit)));

    const { response, reads, stored } = await enrich({
      personName: "Lenore Jiao",
      serviceTables: { retail_leads_prod: retailLead },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(reads.map((r) => `${r.client}:${r.table}`), ["user:restaurants_prod", "service:retail_leads_prod"]);
    assert.equal((stored?.args[0] as { person_patch: { lead_kind: string } }).person_patch.lead_kind, "retail");
  });
});

describe("POST /api/pdl/enrich plan access", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.SEARCHBUG_API_KEY = "test";
    process.env.SEARCHBUG_CO_CODE = "test";
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  const allowed: Array<[string, Record<string, unknown>]> = [
    ["pro, active", { tier: "pro", subscription_status: "active" }],
    ["max, active", { tier: "max", subscription_status: "active" }],
    ["max, trialing", { tier: "max", subscription_status: "trialing" }],
    ["admin, any status", { tier: "admin", subscription_status: "inactive" }],
    ["national, active", { tier: "national", subscription_status: "active" }],
    ["team, active", { tier: "team", subscription_status: "active", team_id: "team-1" }],
    ["member of an Enterprise team", { tier: "free", subscription_status: "inactive", team_id: "team-1" }],
  ];

  for (const [label, profile] of allowed) {
    it(`allows ${label}`, async (t) => {
      t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ Status: "NORESULTS" })));

      const { response, body } = await enrich({
        leadKind: "food",
        personName: "Food Owner",
        userTables: { restaurants_prod: foodLead },
        profile,
        databaseOpens: true,
      });

      assert.notEqual(response.status, 403, `${label}: ${JSON.stringify(body)}`);
    });
  }

  const refused: Array<[string, Record<string, unknown> | null]> = [
    ["free", { tier: "free", subscription_status: "inactive" }],
    ["pro, canceled", { tier: "pro", subscription_status: "canceled" }],
    ["max, canceled", { tier: "max", subscription_status: "canceled" }],
    ["max, past its cancel date", { tier: "max", subscription_status: "active", subscription_cancel_at: "2026-01-01T00:00:00Z" }],
    ["team member, when the database says no", { tier: "free", subscription_status: "inactive", team_id: "team-1" }],
    ["basic, active", { tier: "basic", subscription_status: "active" }],
    ["no profile", null],
  ];

  for (const [label, profile] of refused) {
    it(`refuses ${label}`, async () => {
      const { response, body } = await enrich({
        leadKind: "food",
        personName: "Food Owner",
        userTables: { restaurants_prod: foodLead },
        profile,
      });

      assert.equal(response.status, 403);
      assert.equal(body.code, "CONTACT_ENRICHMENT_REQUIRES_PRO");
    });
  }
});
