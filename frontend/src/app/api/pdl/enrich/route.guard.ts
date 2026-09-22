import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

import { createEnrichmentPostHandler } from "./handler";

function organizationRouteClient() {
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1" } } }),
    },
    from(table: string) {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { tier: "pro", subscription_status: "active" } }),
            }),
          }),
        };
      }
      if (table === "restaurants_prod") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: async () => ({
                  data: {
                    people: [{
                      name: "Two Hands",
                      role: "operator",
                      entity_type: "organization",
                      source_url: "https://city.example/permits/123",
                    }],
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  };
}

describe("POST /api/pdl/enrich organization guard", () => {
  it("returns organization 400 before the quota callback or provider network work", async (t) => {
    let quotaReads = 0;
    let providerCalls = 0;
    t.mock.method(globalThis, "fetch", async () => {
      providerCalls += 1;
      throw new Error("provider must not be called for organizations");
    });
    const handler = createEnrichmentPostHandler({
      createServerClient: (() => organizationRouteClient()) as never,
      getMonthlyEnrichmentCount: (async () => {
        quotaReads += 1;
        return 0;
      }) as never,
    });

    const response = await handler(new NextRequest("http://localhost/api/pdl/enrich", {
      method: "POST",
      headers: { authorization: "Bearer test-token", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId: "lead-1", personName: "Two Hands" }),
    }));

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: "Organization contacts cannot be enriched as people",
      code: "CONTACT_ENRICHMENT_ORGANIZATION",
    });
    assert.equal(quotaReads, 0);
    assert.equal(providerCalls, 0);
  });
});
