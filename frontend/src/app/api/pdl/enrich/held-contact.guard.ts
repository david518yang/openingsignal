import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

import { readFileSync } from "node:fs";

import { createEnrichmentPostHandler } from "./handler";

// Real labelled people (backend contact_roles dry run on prod rows, 2026-10-04, pseudonymized).
const REAL_LEADS: { key: string; labelled: { people: Record<string, unknown>[] } }[] = JSON.parse(readFileSync(
  new URL("../../../../components/detail-panel/__tests__/contactRolesRealLeads.fixture.json", import.meta.url), "utf8")).leads;

const realPeople = (key: string) => REAL_LEADS.find(lead => lead.key === key)!.labelled.people;

function routeClient(people: readonly unknown[]) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from(table: string) {
      if (table === "profiles") return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { tier: "pro", subscription_status: "active" } }) }) }) };

      if (table === "restaurants_prod") return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { people }, error: null }) }) }) }) };

      if (table === "contact_enrichment_results") {
        const noRow = { eq: () => noRow, maybeSingle: async () => ({ data: null, error: null }) };

        return { select: () => noRow };
      }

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
    createServiceRoleClient: (() => routeClient(people)) as never,
    getMonthlyEnrichmentCount: onQuota as never,
  });
}

describe("POST /api/pdl/enrich held contact guard", () => {
  it("blocks a stale exact held-name request before quota or provider work", async () => {
    let quotaReads = 0;

    const response = await handlerFor(
      [{ name: "Tsehay Muhe", is_outreach_contact: false }],
      async () => { quotaReads += 1;

 return 0; }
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
      async () => { quotaReads += 1;

 return 0; }
    )(request("李-小龍"));

    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "CONTACT_ENRICHMENT_HELD_CONTACT");
    assert.equal(quotaReads, 0);
  });

  it("refuses a labelled clear non-owner before quota, even when its hold flag is missing", async () => {
    // Magnolia Bakery's permit applicant (an architecture firm's address on the email),
    // as a stale copy without `is_outreach_contact: false`.
    const applicant = realPeople("magnolia_bakery").find(person => person.role_class === "applicant")!;
    const { is_outreach_contact: _held, ...unheld } = applicant;
    void _held;
    let quotaReads = 0;

    const response = await handlerFor([unheld], async () => { quotaReads += 1;

 return 0; })(request(String(applicant.name)));

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.code, "CONTACT_ENRICHMENT_NON_OWNER_ROLE");
    assert.match(body.error, /^Permit applicant is not the owner/);
    assert.equal(quotaReads, 0);
  });

  it("leaves a labelled owner eligible", async () => {
    const owner = realPeople("ironwood_la").find(person => person.role_class === "owner")!;
    let quotaReads = 0;

    const response = await handlerFor([owner], async () => {
      quotaReads += 1;
      throw new Error("quota reached test sentinel");
    })(request(String(owner.name)));

    assert.equal(response.status, 500);
    assert.equal(quotaReads, 1);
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
