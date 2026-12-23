import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createStoredEnrichmentGetHandler } from "./handler";

type Op = { method: string; args: unknown[] };

type Row = Record<string, unknown>;

/**
 * In-memory Supabase shaped like prod (FM-OS-241-B): user_contact_enrichments
 * holds only the unlock log; contact_enrichment_results is service-role only.
 */
function fakeDb() {
  const db = {
    userId: "user-a" as string | null,
    unlocks: [] as Row[],
    results: [] as Row[],
    profile: { user_id: "user-a", tier: "pro", subscription_status: "active", subscription_cancel_at: null } as Row,
    resultsError: null as { message: string } | null,
    serviceCalls: 0,
    /** What the database answers to `can_read_leads()`. */
    opens: false,
    selects: [] as string[],
  };

  function run(table: string, ops: Op[]) {
    if (table === "profiles") return { data: db.profile, error: null };

    const rows = table === "user_contact_enrichments" ? db.unlocks : db.results;

    if (table === "contact_enrichment_results" && db.resultsError) {
      return { data: null, error: db.resultsError };
    }

    const select = String(ops.find((op) => op.method === "select")?.args[0] ?? "*");
    db.selects.push(`${table}:${select}`);

    const filtered = rows.filter((row) =>
      ops.every((op) => {
        if (op.method === "eq") return row[String(op.args[0])] === op.args[1];

        if (op.method === "in") return (op.args[1] as unknown[]).includes(row[String(op.args[0])]);

        return true;
      })
    );

    const columns = select.split(",").map((c) => c.trim());

    const data = filtered.map((row) =>
      Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))
    );

    return { data, error: null };
  }

  function chain(table: string, ops: Op[]): unknown {
    return new Proxy(() => undefined, {
      get(_target, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
            Promise.resolve(run(table, ops)).then(resolve, reject);
        }

        return (...args: unknown[]) => chain(table, [...ops, { method: String(prop), args }]);
      },
    });
  }

  const userClient = {
    rpc: async () => ({ data: db.opens, error: null }),
    auth: { getUser: async () => ({ data: { user: db.userId ? { id: db.userId } : null } }) },
    from: (table: string) => {
      assert.notEqual(table, "contact_enrichment_results", "user client must not read results");

      return chain(table, []);
    },
  };

  const serviceClient = {
    from: (table: string) => {
      db.serviceCalls += 1;

      return chain(table, []);
    },
  };

  const handler = createStoredEnrichmentGetHandler({
    createServerClient: (() => userClient) as never,
    createServiceRoleClient: (() => serviceClient) as never,
  });

  const get = async (opts: { token?: string; restaurantId?: string } = {}) => {
    const url = `http://localhost/api/pdl/enrich/stored?restaurantId=${opts.restaurantId ?? "lead-1"}`;

    const headers: Record<string, string> =
      opts.token === "" ? {} : { authorization: `Bearer ${opts.token ?? "t"}` };

    const response = await handler(new NextRequest(url, { headers }));

    return { status: response.status, body: await response.json() };
  };

  return { db, get };
}

const verifiedRow = {
  restaurant_id: "lead-1",
  person_key: "sadie newman",
  person_name: "Sadie Newman",
  user_id: "user-payer",
  lookup_id: "lookup-1",
  phone: "+13105550100",
  provider_response: { people: [{ secret: "raw" }] },
  person_patch: {
    retrieved_at: "2026-10-24T00:00:00.000Z",
    phone: "+13105550100",
    email: "sadie@example.com",
    phone_type: "Mobile",
    carrier: "Carrier",
    carrier_type: "wireless",
    sources: ["searchbug"],
    confidence: 0.9,
    verification_grade: "B",
    provider_agreement: "single_source",
    contact_sources: ["searchbug", "provider_lookup"],
    contact_match: { status: "verified", provider: "searchbug", basis: ["address"], reasons: [] },
    phones: [
      { number: "+13105550100", type: "Mobile", carrier: "Carrier", carrier_type: "wireless", last_seen: "2026-09-01", stale: false },
      { number: "+13105550199", type: "Residential", carrier: null, carrier_type: null, last_seen: "2018-01-01", stale: true },
    ],
    emails: ["sadie@example.com", "s.newman@example.com"],
  },
};

describe("GET /api/pdl/enrich/stored (FM-OS-241-B)", () => {
  it("401s without a token or a user", async () => {
    const { db, get } = fakeDb();
    assert.equal((await get({ token: "" })).status, 401);
    db.userId = null;
    assert.equal((await get()).status, 401);
    assert.equal(db.serviceCalls, 0);
  });

  it("returns the stored contact to the user who unlocked it, display fields only", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "Sadie Newman" });
    db.results.push(verifiedRow);

    const { status, body } = await get();
    assert.equal(status, 200);
    assert.equal(body.enrichments.length, 1);
    const [row] = body.enrichments;
    assert.equal(row.person_name, "Sadie Newman");
    assert.equal(row.has_direct_contact, true);
    assert.equal(row.phone, "+13105550100");
    assert.equal(row.email, "sadie@example.com");
    assert.equal(row.verification_grade, "B");
    assert.equal(row.match_status, "verified");
    // Every number the paid lookup returned is revealed, not just the best one.
    assert.deepEqual(row.phones.map((p: { number: string }) => p.number), ["+13105550100", "+13105550199"]);
    assert.equal(row.phones[1].stale, true);
    assert.deepEqual(row.emails, ["sadie@example.com", "s.newman@example.com"]);

    for (const field of ["provider_response", "user_id", "lookup_id", "contact_sources", "contact_match"]) {
      assert.equal(field in row, false, `${field} must not be returned`);
    }

    assert.ok(!JSON.stringify(body).includes("raw"));
    assert.deepEqual(db.selects.filter((s) => s.startsWith("contact_enrichment_results")), [
      "contact_enrichment_results:person_key, person_patch",
    ]);
  });

  it("matches a stored 'First Last' key from a 'Last, First' unlock name", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "NEWMAN, SADIE" });
    db.results.push(verifiedRow);
    const { body } = await get();
    assert.equal(body.enrichments[0].phone, "+13105550100");
  });

  it("matches a stored 'First Middle Last' key from a double-spaced ABC 'LAST  FIRST MIDDLE' unlock name", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "FAHEL  TAMER EMAD" });
    db.results.push({ ...verifiedRow, person_key: "tamer emad fahel", person_name: "Tamer Emad Fahel" });
    const { body } = await get();
    assert.equal(body.enrichments[0].phone, "+13105550100");
  });

  it("gives nothing to a user without an unlock and never queries the service client", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-b", restaurant_id: "lead-1", person_name: "Sadie Newman" });
    db.results.push(verifiedRow);

    const { status, body } = await get();
    assert.equal(status, 200);
    assert.deepEqual(body, { enrichments: [] });
    assert.equal(db.serviceCalls, 0);
  });

  it("does not reveal a similar-named stored person the user did not unlock", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "Sam Newman" });
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-2", person_name: "Sadie Newman" });
    db.results.push(verifiedRow);

    const { body } = await get();
    assert.deepEqual(body.enrichments, [{ person_name: "Sam Newman", has_direct_contact: true }]);
  });

  it("returns an unverified possible match labelled, not as a verified phone", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "Sadie Newman" });
    db.results.push({
      ...verifiedRow,
      person_patch: {
        retrieved_at: "2026-10-24T00:00:00.000Z",
        unverified_possible_match: {
          phone: "+13235550100",
          email: null,
          phone_type: "Mobile",
          carrier: null,
          carrier_type: null,
          provider: "searchbug",
          basis: [],
          reasons: ["city mismatch"],
          candidate_count: 1,
          retrieved_at: "2026-10-24T00:00:00.000Z",
        },
      },
    });

    const [row] = (await get()).body.enrichments;
    assert.equal(row.match_status, "unverified_possible_match");
    assert.equal(row.phone, undefined);
    assert.equal(row.unverified_possible_match.phone, "+13235550100");
  });

  it("degrades to unlock names when the results read fails", async () => {
    const { db, get } = fakeDb();
    db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "Sadie Newman" });
    db.results.push(verifiedRow);
    db.resultsError = { message: "permission denied" };

    const { status, body } = await get();
    assert.equal(status, 200);
    assert.deepEqual(body.enrichments, [{ person_name: "Sadie Newman", has_direct_contact: true }]);
  });

  it("opens for a member of an Enterprise team", async () => {
    const { db, get } = fakeDb();
    db.profile = { tier: "free", team_id: "team-1", subscription_status: "inactive" };
    db.opens = true;

    assert.equal((await get()).status, 200);
  });

  it("403s without a current plan, also when the user unlocked the contact before", async () => {
    const denied: Row[] = [
      { tier: "free", subscription_status: "inactive" },
      { tier: "pro", subscription_status: "canceled" },
      { tier: "pro", subscription_status: "active", subscription_cancel_at: "2020-01-01T00:00:00Z" },
      { tier: "free", team_id: "team-1", subscription_status: "inactive" },
    ];

    for (const profile of denied) {
      const { db, get } = fakeDb();
      db.profile = profile;
      db.unlocks.push({ user_id: "user-a", restaurant_id: "lead-1", person_name: "Sadie Newman" });
      db.results.push(verifiedRow);

      const { status, body } = await get();
      assert.equal(status, 403, JSON.stringify(profile));
      assert.equal(body.enrichments, undefined);
      assert.equal(db.serviceCalls, 0);
    }
  });
});
