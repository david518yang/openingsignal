import assert from "node:assert/strict";
import test from "node:test";

import { isEmptyNegativeProbePayload } from "@/lib/evidence-probe";

/**
 * Payloads below are real `restaurant_evidence_prod` shapes, read 2026-08-17
 * from STARS FLEME RESTAURANT (El Cajon), which showed 16 evidence rows and
 * rendered three.
 */

test("an empty probe is dropped", () => {
  // yelp_listing, bio_link — ran, found nothing, said so.
  assert.equal(
    isEmptyNegativeProbePayload({
      found: false,
      reason: "no_listing",
      checked_at: "2026-08-11T00:00:00Z",
      web_presence_checked: true,
    }),
    true
  );
  // tiktok_profile / delivery_menu shape.
  assert.equal(
    isEmptyNegativeProbePayload({ found: false, reason: "not_found", checked_at: "x" }),
    true
  );
  // abc_licenses with an explicit zero count and an empty list.
  assert.equal(
    isEmptyNegativeProbePayload({
      count: 0,
      found: false,
      agency: "CA ABC",
      status: "checked",
      message: "no licences",
      licenses: [],
      processing_time: 0.4,
    }),
    true
  );
});

test("a researched fact is kept even when found is false", () => {
  // web_research came back found:false but still carries results a rep can open.
  assert.equal(
    isEmptyNegativeProbePayload({
      found: false,
      query: "STARS FLEME RESTAURANT 916 Broadway El Cajon",
      results: [{ url: "https://example.com", title: "Something real" }],
    }),
    false
  );
  // A licence record attached to a "not found" verdict is still a record.
  assert.equal(
    isEmptyNegativeProbePayload({
      found: false,
      licenses: [{ number: "677423", status: "ACTIVE" }],
    }),
    false
  );
  // An address the probe did resolve.
  assert.equal(
    isEmptyNegativeProbePayload({ found: false, address: "916 Broadway" }),
    false
  );
});

test("positive and non-probe payloads are never dropped", () => {
  assert.equal(isEmptyNegativeProbePayload({ found: true, reason: "ok" }), false);
  // A filing payload carries no `found` key at all.
  assert.equal(
    isEmptyNegativeProbePayload({
      agency: "San Diego County Department of Environmental Health",
      record_id: "DEH2009-FFPP-434289",
      status: "Pending Inspection",
    }),
    false
  );
  assert.equal(isEmptyNegativeProbePayload(null), false);
  assert.equal(isEmptyNegativeProbePayload("nope"), false);
  assert.equal(isEmptyNegativeProbePayload([{ found: false }]), false);
});
