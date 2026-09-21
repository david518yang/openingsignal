import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getContactEnrichmentEligibility,
} from "@/lib/contact-enrichment-eligibility";

describe("contact enrichment eligibility", () => {
  it("blocks an explicitly classified organization", () => {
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
  });

  it("allows a named human contact", () => {
    assert.deepEqual(
      getContactEnrichmentEligibility({ contact_name_quality: "person" }),
      { allowed: true }
    );
  });
});
