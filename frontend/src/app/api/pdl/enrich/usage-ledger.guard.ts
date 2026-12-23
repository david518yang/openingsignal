import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

type Op = { method: string; args: unknown[] };

type Result = { data: unknown; error: { code?: string; message: string } | null };

type Insert = { table: string; rows: Array<Record<string, unknown>> };

/**
 * Two clients shaped like prod on 2026-10-27 (FM-OS-241-B):
 * - the user's JWT client has no grant on api_calls (42501 permission denied);
 * - the service-role client can write api_calls (the backend's cost ledger).
 */
function clients(lead: Record<string, unknown>) {
  const userInserts: Insert[] = [];
  const serviceInserts: Insert[] = [];

  function make(role: "user" | "service") {
    const inserts = role === "user" ? userInserts : serviceInserts;

    function run(table: string, ops: Op[]): Result {
      const write = ops.find((op) => ["upsert", "update", "insert"].includes(op.method));

      if (write?.method === "insert") {
        const rows = (Array.isArray(write.args[0]) ? write.args[0] : [write.args[0]]) as Array<
          Record<string, unknown>
        >;

        inserts.push({ table, rows });

        if (table === "api_calls" && role === "user") {
          return {
            data: null,
            error: { code: "42501", message: "permission denied for table api_calls" },
          };
        }

        return { data: null, error: null };
      }

      if (table === "profiles" && !write) {
        return { data: { tier: "pro", subscription_status: "active" }, error: null };
      }

      if (table === "restaurants_prod") return { data: write ? null : lead, error: null };

      return { data: null, error: null };
    }

    function chain(table: string, ops: Op[]): unknown {
      return new Proxy(() => undefined, {
        get(_target, prop) {
          if (prop === "then") {
            return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
              Promise.resolve(run(table, ops)).then(resolve, reject);
          }

          return (...args: unknown[]) => {
            const next = [...ops, { method: String(prop), args }];

            if (prop === "maybeSingle" || prop === "single") return Promise.resolve(run(table, next));

            return chain(table, next);
          };
        },
      });
    }

    return {
      auth: { getUser: async () => ({ data: { user: { id: "user-a" } } }) },
      from: (table: string) => chain(table, []),
    };
  }

  return { user: make("user"), service: make("service"), userInserts, serviceInserts };
}

const lead = {
  id: "lead-1",
  restaurant_name: "Ben's Bagels",
  address: "3175 Glendale Blvd, Los Angeles, CA 90039",
  city: "Los Angeles",
  state: "CA",
  zip_code: "90039",
  phone_numbers: [],
  emails: [],
  people: [{ name: "Sadie Newman", role: "Manager, Member", source: "ca_sos" }],
};

const person = {
  names: { name: { firstName: "Sadie", lastName: "Newman" } },
  addresses: {
    address: { fullStreet: "3175 Glendale Blvd", city: "Los Angeles", state: "CA", zip: "90039" },
  },
  phones: { phone: { phoneNumber: "3235550199", phoneType: "Mobile" } },
};

async function enrich(handler: ReturnType<typeof createEnrichmentPostHandler>) {
  const response = await handler(
    new NextRequest("http://localhost/api/pdl/enrich", {
      method: "POST",
      headers: { authorization: "Bearer test-token", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId: "lead-1", personName: "Sadie Newman" }),
    })
  );

  return response.status;
}

function mockSearchbug(t: { mock: { method: typeof import("node:test").mock.method } }) {
  t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ rows: "1", people: { person } }), { status: 200 })
  );
}

describe("POST /api/pdl/enrich usage ledger (FM-OS-241-B)", () => {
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

  it("writes api_calls with the service role, not the user JWT", async (t) => {
    const c = clients(lead);
    mockSearchbug(t as never);

    const handler = createEnrichmentPostHandler({
      createServerClient: (() => c.user) as never,
      createServiceRoleClient: (() => c.service) as never,
      getMonthlyEnrichmentCount: (async () => 0) as never,
    });

    assert.equal(await enrich(handler), 200);

    assert.deepEqual(
      c.userInserts.filter((i) => i.table === "api_calls"),
      [],
      "the user client must not touch api_calls"
    );
    const ledger = c.serviceInserts.filter((i) => i.table === "api_calls");
    assert.equal(ledger.length, 1, "one agent-ledger insert, no feature-shape retry");
    const row = ledger[0].rows.find((r) => r.provider === "searchbug");
    assert.ok(row, "searchbug spend reaches the ledger");
    assert.equal(row.agent_name, "user_contact_enrichment");
    assert.equal(row.unit_type, "requests");
    assert.equal(row.restaurant_id, "lead-1");
    assert.equal(typeof row.usd_cost, "number");
    // The backend spend rollup (spend_accounting.classify_cost) reads this;
    // without it every lookup shows as "unclassified" cost.
    assert.equal((row.meta as Record<string, unknown>).cost_basis, "rate_card_estimate");

    // The per-user enrichment log keeps using the user client (it has an
    // INSERT policy for the user), so nothing changes there.
    assert.equal(
      c.userInserts.filter((i) => i.table === "contact_enrichment_api_calls").length,
      1
    );
  });

  it("skips the ledger, without failing the lookup, when the service client fails after the lead read", async (t) => {
    const c = clients(lead);
    let created = 0;
    mockSearchbug(t as never);

    const handler = createEnrichmentPostHandler({
      createServerClient: (() => c.user) as never,
      createServiceRoleClient: (() => {
        created += 1;

        if (created > 1) throw new Error("service client unavailable in test");

        return c.service;
      }) as never,
      getMonthlyEnrichmentCount: (async () => 0) as never,
    });

    assert.equal(await enrich(handler), 200);
    assert.equal(c.userInserts.filter((i) => i.table === "api_calls").length, 0);
    assert.equal(c.serviceInserts.length, 0);
  });
});
