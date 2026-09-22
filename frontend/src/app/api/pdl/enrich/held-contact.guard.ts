import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

function routeClient(people: readonly unknown[]) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from(table: string) {
      if (table === "profiles") return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { tier: "pro", subscription_status: "active" } }) }) }) };
      if (table === "restaurants_prod") return { select: () => ({ eq: () => ({ eq: () => ({ single: async () => ({ data: { people }, error: null }) }) }) }) };
      throw new Error(`Unexpected table: ${table}`);
    },
  };
}

function request(personName: string) {
  return new NextRequest("http://localhost/api/pdl/enrich", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify({ restaurantId: "lead-1", personName }),
  });
}

function handlerFor(people: readonly unknown[], onQuota: () => Promise<number>) {
  return createEnrichmentPostHandler({
    createServerClient: (() => routeClient(people)) as never,
    getMonthlyEnrichmentCount: onQuota as never,
  });
}

describe("POST /api/pdl/enrich held contact guard", () => {
  it("blocks a stale exact held-name request before quota or provider work", async () => {
    let quotaReads = 0;
    const response = await handlerFor(
      [{ name: "Tsehay Muhe", is_outreach_contact: false }],
      async () => { quotaReads += 1; return 0; }
    )(request("  tsehay-muhe "));

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: "This contact is held from person enrichment",
      code: "CONTACT_ENRICHMENT_HELD_CONTACT",
    });
    assert.equal(quotaReads, 0);
  });

  it("blocks a held non-Latin name without losing its characters", async () => {
    let quotaReads = 0;
    const response = await handlerFor(
      [{ name: "李 小龍", is_outreach_contact: false }],
      async () => { quotaReads += 1; return 0; }
    )(request("李-小龍"));

    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "CONTACT_ENRICHMENT_HELD_CONTACT");
    assert.equal(quotaReads, 0);
  });

  for (const [label, people, personName] of [
    ["an unmatched legacy name", [{ name: "Held Contact", is_outreach_contact: false }], "Legacy Name"],
    ["a distinct unaccented name", [{ name: "José Álvarez", is_outreach_contact: false }], "Jose Alvarez"],
    ["an unheld named person", [{ name: "Maya Chen", role: "owner" }], "Maya Chen"],
  ] as const) {
    it(`leaves ${label} eligible`, async () => {
      let quotaReads = 0;
      const response = await handlerFor(people, async () => {
        quotaReads += 1;
        throw new Error("quota reached test sentinel");
      })(request(personName));

      assert.equal(response.status, 500);
      assert.equal((await response.json()).error, "quota reached test sentinel");
      assert.equal(quotaReads, 1);
    });
  }
});
