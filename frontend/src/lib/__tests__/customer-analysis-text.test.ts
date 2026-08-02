import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  containsInternalJargon,
  isNegativeAnalysisText,
  sanitizeCustomerAnalysisText,
  stripLinkTargets,
} from "@/lib/customer-analysis-text";

/**
 * Verbatim strings pulled from prod on 2026-07-28. Each of these was rendering
 * to a customer in the Santa Clara territory.
 */
const PROD_NEGATIVE_SAMPLES = [
  "No positive evidence confirms Joe & The Juice at this address. All evidence sections (SOS, business license, permits, health, web, job postings) return No data.",
  "No official filings, web presence, or any other evidence connect Iniburger to 2200 Eastridge Lp Fc2. Without a single positive signal, existence cannot be established.",
  "No concrete evidence of any kind was found for this lead.",
  "This could be a phantom concept or incorrect name/address.",
  "Given the above, this lead is assessed as non-viable.",
  "Unverified source record on record for Chicha San Chen at 1701 Lundy Avenue Ste 170, San Jose.",
];

/**
 * Copy that reads as negative but is ordinary, accurate description. These must
 * survive — suppressing them would strip good briefs for no reason.
 */
const LEGITIMATE_POSITIVE_SAMPLES = [
  "The operator has no franchise affiliation, which makes this an independent decision-maker and a faster sales cycle.",
  "There is no alcohol program planned, so the buildout is limited to kitchen equipment and front-of-house fixtures.",
  "The floor plan shows no drive-thru, so expect a counter-service layout with a compact back-of-house.",
  "No seating plan has been filed yet, but the tenant improvement permit covers a full commercial kitchen.",
  "A pending ABC application dated Mar 3, 2026 is the strongest near-term opening signal on this lead.",
  "Construction valuation of $450,000 and an issued tenant improvement permit put this squarely in buildout.",
];

describe("isNegativeAnalysisText", () => {
  for (const sample of PROD_NEGATIVE_SAMPLES) {
    test(`flags prod sample: ${sample.slice(0, 48)}…`, () => {
      assert.equal(isNegativeAnalysisText(sample), true);
    });
  }

  for (const sample of LEGITIMATE_POSITIVE_SAMPLES) {
    test(`allows legitimate copy: ${sample.slice(0, 48)}…`, () => {
      assert.equal(isNegativeAnalysisText(sample), false);
    });
  }

  test("retains the original detector patterns", () => {
    const legacy = [
      "Search failed to return results for this address.",
      "Search results returned no matching business.",
      "Insufficient data to make a determination.",
      "Unable to verify the operator at this location.",
      "Could not locate a matching permit.",
      "No evidence was found for this lead.",
      "Status remains unclear at this time.",
      "Missing critical details for this record.",
    ];
    for (const text of legacy) {
      assert.equal(isNegativeAnalysisText(text), true, text);
    }
  });

  test("catches every shape named in the incident report", () => {
    const shapes = [
      "There is no evidence of a food business at this suite.",
      "We found no web presence for this brand.",
      "Zero positive signals were returned by the sweep.",
      "The business does not exist at the stated address.",
      "All sources return no records for this operator.",
      "Existence cannot be verified from the available sources.",
      "The claim is unsubstantiated.",
    ];
    for (const text of shapes) {
      assert.equal(isNegativeAnalysisText(text), true, text);
    }
  });
});

describe("containsInternalJargon", () => {
  test("flags workflow ids, rule codes and kill-guard language", () => {
    const jargon = [
      "Restored by wf_a62c43fa during the nightly pass.",
      "FALSE KILL REVERSED after operator review.",
      "Caught by the absence-of-evidence sweep.",
      "Cleared the deterministic kill guards.",
      "Coexistence applies here (R22).",
      "Multiple guards fired (D1, D2).",
      "Upheld under rule R14 for turnover signals.",
      "See Section 8 for the leading-signal model.",
      "quality_bucket_reason was set during triage.",
      "manual_lead_audit_status_repair_reason recorded the change.",
      "manual_review_source points at the admin queue.",
      "notable_flags carried the override.",
      "Row was tombstoned last week.",
      "Kill tags were stripped from the record.",
      "The lead is hard-locked pending review.",
      "Not yet display-eligible in prod mirror.",
    ];
    for (const text of jargon) {
      assert.equal(containsInternalJargon(text), true, text);
    }
  });

  test("allows ordinary customer copy", () => {
    for (const text of LEGITIMATE_POSITIVE_SAMPLES) {
      assert.equal(containsInternalJargon(text), false, text);
    }
    assert.equal(
      containsInternalJargon(
        "Cafe Lola is a coffee shop lead in Santa Clara backed by an issued building permit."
      ),
      false
    );
  });

  test("does not trip on underscores inside citation URLs", () => {
    const withCitation =
      "A tenant improvement permit was issued in March, see [the permit record](https://example.gov/permits/b_2026_00412?ref=a_b_c).";
    assert.equal(containsInternalJargon(withCitation), false);
  });
});

describe("stripLinkTargets", () => {
  test("keeps anchor text and drops hrefs", () => {
    assert.equal(
      stripLinkTargets("See [the permit](https://example.gov/a_b_c) for detail."),
      "See the permit for detail."
    );
  });

  test("removes bare urls", () => {
    assert.equal(
      stripLinkTargets("Source: https://example.gov/a_b_c here.").replace(/\s+/g, " "),
      "Source: here."
    );
  });
});

describe("sanitizeCustomerAnalysisText", () => {
  test("returns null for non-strings and blanks", () => {
    assert.equal(sanitizeCustomerAnalysisText(null), null);
    assert.equal(sanitizeCustomerAnalysisText(undefined), null);
    assert.equal(sanitizeCustomerAnalysisText(42), null);
    assert.equal(sanitizeCustomerAnalysisText("   "), null);
  });

  test("returns null for every prod negative sample", () => {
    for (const sample of PROD_NEGATIVE_SAMPLES) {
      assert.equal(sanitizeCustomerAnalysisText(sample), null, sample);
    }
  });

  test("returns null when internal jargon is present", () => {
    assert.equal(
      sanitizeCustomerAnalysisText("Strong pre-open lead. FALSE KILL REVERSED on review."),
      null
    );
  });

  test("passes clean copy through with whitespace collapsed", () => {
    assert.equal(
      sanitizeCustomerAnalysisText("  A pending ABC   application is on file.  "),
      "A pending ABC application is on file."
    );
  });
});
