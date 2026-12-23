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
                maybeSingle: async () => ({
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
      createServiceRoleClient: (() => organizationRouteClient()) as never,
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

// Any query chain on tables the quota path doesn't care about resolves empty.
function emptyQuery(): unknown {
  const result = { data: null, error: null };

  return new Proxy(() => undefined, {
    get(_target, prop) {
      if (prop === "then") {
        return (resolve: (value: unknown) => unknown) => resolve(result);
      }

      return () => emptyQuery();
    },
  });
}

function quotaRouteClient(profile: Record<string, unknown>) {
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1" } } }),
    },
    from(table: string) {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: profile }) }),
          }),
        };
      }

      if (table === "restaurants_prod") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    restaurant_name: "Test Kitchen",
                    people: [{ name: "Jane Owner", role: "owner", entity_type: "person" }],
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }

      return emptyQuery();
    },
  };
}

async function postWithMonthlyCount(profile: Record<string, unknown>, monthlyCount: number) {
  const handler = createEnrichmentPostHandler({
    createServerClient: (() => quotaRouteClient(profile)) as never,
    createServiceRoleClient: (() => quotaRouteClient(profile)) as never,
    getMonthlyEnrichmentCount: (async () => monthlyCount) as never,
  });

  return handler(new NextRequest("http://localhost/api/pdl/enrich", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify({ restaurantId: "lead-1", personName: "Jane Owner" }),
  }));
}

describe("POST /api/pdl/enrich monthly quota", () => {
  const maxTrial = { tier: "max", subscription_status: "trialing" };

  it("blocks a max-tier user at 30 lookups before any provider call", async (t) => {
    let providerCalls = 0;
    t.mock.method(globalThis, "fetch", async () => {
      providerCalls += 1;
      throw new Error("provider must not be called over quota");
    });

    const response = await postWithMonthlyCount(maxTrial, 30);

    assert.equal(response.status, 429);
    const body = await response.json();
    assert.equal(body.code, "LOOKUP_LIMIT_REACHED");
    assert.equal(body.lookupLimit, 30);
    assert.equal(providerCalls, 0);
  });

  it("lets the unlimited enrichment tier past the cap on top of its billing tier", async () => {
    const response = await postWithMonthlyCount(
      { ...maxTrial, enrichment_tier: "unlimited" },
      500
    );

    // With no provider keys in tests, the first gate after the quota check
    // answers; reaching it proves the 500-lookup user was not capped.
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: "No enrichment providers are configured",
    });
  });
});
