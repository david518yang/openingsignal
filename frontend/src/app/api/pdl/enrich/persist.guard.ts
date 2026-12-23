import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

type Op = { method: string; args: unknown[] };

type Result = { data: unknown; error: { code?: string; message: string } | null };

/**
 * In-memory Supabase that behaves like prod on 2026-10-24 (FM-OS-241):
 * - restaurants_prod is read-only to users: an update matches 0 rows, no error.
 * - user_contact_enrichments has only its key columns. Users cannot write it
 *   (20261223220000_team_rights); only the service role records an unlock.
 * - contact_enrichment_results is the service-role results table.
 */
function prodLikeDb(lead: Record<string, unknown>) {
  const db = {
    userId: "user-a",
    results: new Map<string, Record<string, unknown>>(),
    unlocks: new Set<string>(),
    leadUpdates: 0,
  };

  function run(table: string, ops: Op[], role: "user" | "service"): Result {
    const eqs = Object.fromEntries(
      ops.flatMap((op) => (op.method === "eq" ? [[String(op.args[0]), op.args[1]]] : []))
    );

    const write = ops.find((op) => ["upsert", "update", "insert"].includes(op.method));
    const selected = String(ops.find((op) => op.method === "select")?.args[0] ?? "");

    if (table === "profiles" && !write) {
      return { data: { tier: "pro", subscription_status: "active" }, error: null };
    }

    if (table === "restaurants_prod") {
      if (write) db.leadUpdates += 1;

      return { data: write ? null : lead, error: null };
    }

    if (table === "contact_enrichment_results") {
      if (write?.method === "upsert") {
        const row = write.args[0] as Record<string, unknown>;
        db.results.set(`${row.restaurant_id}|${row.person_key}`, row);

        return { data: null, error: null };
      }

      return { data: db.results.get(`${eqs.restaurant_id}|${eqs.person_key}`) ?? null, error: null };
    }

    if (table === "user_contact_enrichments") {
      if (write?.method === "upsert") {
        const row = write.args[0] as Record<string, unknown>;

        if (role === "user") {
          return { data: null, error: { code: "42501", message: "permission denied for table user_contact_enrichments" } };
        }

        if ("phone" in row) {
          return { data: null, error: { code: "PGRST204", message: "Could not find the 'carrier' column of 'user_contact_enrichments' in the schema cache" } };
        }

        const key = `${row.user_id}|${row.restaurant_id}|${row.person_name}`;
        const options = (write.args[1] ?? {}) as { ignoreDuplicates?: boolean };

        if (db.unlocks.has(key) && !options.ignoreDuplicates) {
          return { data: null, error: { code: "42501", message: 'new row violates row-level security policy (USING expression) for table "user_contact_enrichments"' } };
        }

        db.unlocks.add(key);

        return { data: null, error: null };
      }

      if (selected.includes("phone")) {
        return { data: null, error: { code: "42703", message: "column user_contact_enrichments.has_direct_contact does not exist" } };
      }

      const key = `${eqs.user_id}|${eqs.restaurant_id}|${eqs.person_name}`;

      return { data: db.unlocks.has(key) ? { user_id: eqs.user_id } : null, error: null };
    }

    return { data: null, error: null };
  }

  function chain(table: string, ops: Op[], role: "user" | "service"): unknown {
    return new Proxy(() => undefined, {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
            Promise.resolve(run(table, ops, role)).then(resolve, reject);
        }

        return (...args: unknown[]) => {
          const next = [...ops, { method: String(prop), args }];

          if (prop === "maybeSingle" || prop === "single") return Promise.resolve(run(table, next, role));

          return chain(table, next, role);
        };
      },
    });
  }

  const client = (role: "user" | "service") => ({
    auth: { getUser: async () => ({ data: { user: { id: db.userId } } }) },
    from: (table: string) => chain(table, [], role),
  });

  return { db, user: client("user"), service: client("service") };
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
  people: [
    {
      name: "Sadie Newman",
      role: "Manager, Member",
      source: "ca_sos",
      address: "3130 WILSHIRE BLVD., SUITE 600, SANTA MONICA, CA 90403",
      source_url: "https://bizfileonline.sos.ca.gov/",
    },
  ],
};

function searchbugPerson(street: string, city: string, zip: string, phone: string) {
  return {
    names: { name: { firstName: "Sadie", lastName: "Newman" } },
    addresses: { address: { fullStreet: street, city, state: "CA", zip } },
    phones: { phone: { phoneNumber: phone, phoneType: "Mobile" } },
  };
}

function setup(
  t: { mock: { method: typeof import("node:test").mock.method } },
  person: Record<string, unknown>,
  rawBody?: Record<string, unknown>
) {
  const { db, user, service } = prodLikeDb(lead);
  const providerUrls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: unknown) => {
    providerUrls.push(String(url));

    return new Response(JSON.stringify(rawBody ?? { rows: "1", people: { person } }), { status: 200 });
  });

  const handler = createEnrichmentPostHandler({
    createServerClient: (() => user) as never,
    createServiceRoleClient: (() => service) as never,
    getMonthlyEnrichmentCount: (async () => 0) as never,
  });

  const enrich = async (userId: string) => {
    db.userId = userId;

    const response = await handler(new NextRequest("http://localhost/api/pdl/enrich", {
      method: "POST",
      headers: { authorization: "Bearer test-token", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId: "lead-1", personName: "Sadie Newman" }),
    }));

    return { status: response.status, body: await response.json() };
  };

  return { db, providerUrls, enrich };
}

describe("POST /api/pdl/enrich paid result persistence (FM-OS-241)", () => {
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

  it("serves repeat lookups by the same and another user from the stored result", async (t) => {
    const { db, providerUrls, enrich } = setup(
      t as never,
      searchbugPerson("3130 Wilshire Blvd Ste 600", "Santa Monica", "90403", "3105550100")
    );

    const first = await enrich("user-a");
    assert.equal(first.status, 200);
    assert.equal(first.body.cached, false);
    assert.equal(first.body.phone, "+13105550100");
    assert.equal(providerUrls.length, 1);
    assert.equal(db.results.get("lead-1|sadie newman")?.phone, "+13105550100");
    assert.equal(db.leadUpdates, 0);

    // Same user again: before FM-OS-241 this paid SearchBug again, then 500'd
    // on the user_contact_enrichments RLS error.
    const again = await enrich("user-a");
    assert.equal(again.status, 200);
    assert.equal(again.body.cached, true);
    assert.equal(again.body.phone, "+13105550100");
    assert.equal(again.body.lookupCount, 0); // already unlocked: not charged twice

    // Another user reveals the same stored contact and is charged one lookup.
    const other = await enrich("user-b");
    assert.equal(other.status, 200);
    assert.equal(other.body.cached, true);
    assert.equal(other.body.phone, "+13105550100");
    assert.equal(other.body.lookupCount, 1);

    assert.equal(providerUrls.length, 1);
  });

  it("serves a repeat on an unverified possible match from the stored result", async (t) => {
    const { providerUrls, enrich } = setup(
      t as never,
      searchbugPerson("1200 N Vermont Ave", "Los Angeles", "90029", "3235550100")
    );

    const first = await enrich("user-a");
    assert.equal(first.body.match_status, "unverified_possible_match");
    const again = await enrich("user-a");
    assert.equal(again.status, 200);
    assert.equal(again.body.cached, true);
    assert.equal(again.body.match_status, "unverified_possible_match");
    assert.equal(again.body.phone, "+13235550100");
    assert.equal(providerUrls.length, 1);
  });

  it("serves a repeat 'no contact found' from the stored result without a provider call or quota", async (t) => {
    const { db, providerUrls, enrich } = setup(t as never, {}, { Status: "NORESULTS" });

    const first = await enrich("user-a");
    assert.equal(first.status, 200);
    assert.equal(first.body.cached, false);
    assert.equal(first.body.matched, false);
    assert.equal(providerUrls.length, 1);
    const stored = db.results.get("lead-1|sadie newman");
    assert.ok(stored, "a completed not-found lookup is stored");
    assert.equal(stored.phone, null);
    assert.equal(stored.email, null);

    for (const user of ["user-a", "user-b"]) {
      const again = await enrich(user);
      assert.equal(again.status, 200);
      assert.equal(again.body.cached, true);
      assert.equal(again.body.matched, false);
      assert.equal(again.body.has_direct_contact, false);
      assert.equal(again.body.phone, null);
      assert.equal(again.body.lookupCount, 0);
    }

    assert.equal(providerUrls.length, 1);
    assert.equal(db.unlocks.size, 0);
  });

  it("searches again when the stored 'no contact found' is older than the recheck window", async (t) => {
    const { db, providerUrls, enrich } = setup(t as never, {}, { Status: "NORESULTS" });
    await enrich("user-a");
    const stored = db.results.get("lead-1|sadie newman") as { person_patch: Record<string, unknown> };
    stored.person_patch.retrieved_at = new Date(Date.now() - 91 * 24 * 60 * 60 * 1000).toISOString();

    const again = await enrich("user-a");
    assert.equal(again.body.cached, false);
    assert.equal(providerUrls.length, 2);
  });

  it("does not store a failed provider call as 'no contact found'", async (t) => {
    const { db, providerUrls, enrich } = setup(t as never, {}, { Status: "Error", Error: "Account is suspended" });
    const first = await enrich("user-a");
    assert.equal(first.status, 503);
    assert.equal(db.results.size, 0);
    await enrich("user-a");
    assert.equal(providerUrls.length, 2);
  });
});
