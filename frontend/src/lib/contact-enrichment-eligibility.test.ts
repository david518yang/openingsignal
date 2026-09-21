import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getContactEnrichmentEligibility,
  runEligibleContactEnrichment,
} from "@/lib/contact-enrichment-eligibility";

describe("contact enrichment eligibility", () => {
  it("keeps an explicitly classified organization out of quota and provider work", async () => {
    let quotaReads = 0;
    let providerCalls = 0;
    const organization = {
      name: "Picchi Boka Restaurant Group",
      contact_name_quality: "organization" as const,
      entity_type: "organization" as const,
      normalization_warnings: ["entity_name" as const],
    };

    assert.deepEqual(getContactEnrichmentEligibility(organization), {
      allowed: false,
      code: "CONTACT_ENRICHMENT_ORGANIZATION",
    });
    const result = await runEligibleContactEnrichment(organization, async () => {
      quotaReads += 1;
      providerCalls += 1;
      return "should not run";
    });

    assert.equal(result.eligibility.allowed, false);
    assert.equal(quotaReads, 0);
    assert.equal(providerCalls, 0);
  });

  it("allows a named human contact", async () => {
    let providerCalls = 0;
    const person = { name: "Maya Chen", contact_name_quality: "person" as const };
    const result = await runEligibleContactEnrichment(person, async () => {
      providerCalls += 1;
      return "enriched";
    });

    assert.deepEqual(result, { eligibility: { allowed: true }, value: "enriched" });
    assert.equal(providerCalls, 1);
  });
});
