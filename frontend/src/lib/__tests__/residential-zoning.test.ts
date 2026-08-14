import assert from "node:assert/strict";
import { test } from "node:test";

import { isResidentialLead } from "@/lib/residential-zoning";

test("a lead zoned residential is hidden", () => {
  // Yahweh's Cafe (b03e913b) — the case David reported. Correct in both
  // tables, correctly hidden from the list, and still pinned on the map.
  assert.equal(
    isResidentialLead({
      address_details: {
        zoning: { is_residential: true, classification: "residential" },
      },
    }),
    true
  );
});

test("is_residential alone is enough", () => {
  assert.equal(
    isResidentialLead({ address_details: { zoning: { is_residential: true } } }),
    true
  );
});

test("a qualified residential classification is hidden", () => {
  assert.equal(
    isResidentialLead({
      address_details: { zoning: { classification: "residential:single_family" } },
    }),
    true
  );
});

test("classification is matched case-insensitively", () => {
  assert.equal(
    isResidentialLead({ address_details: { zoning: { classification: "Residential" } } }),
    true
  );
});

for (const classification of [
  "commercial",
  "mixed_use",
  "industrial",
  "manufacturing",
  "agriculture",
  "non_commercial",
  "unknown",
]) {
  test(`${classification} passes through`, () => {
    assert.equal(
      isResidentialLead({ address_details: { zoning: { classification } } }),
      false
    );
  });
}

test("a lead with no zoning lookup passes through", () => {
  // Absence is not evidence. 477 prod rows still have a null address_details
  // (CORTADO COFFEE COMPANY among them); hiding them would drop real leads.
  assert.equal(isResidentialLead({ address_details: null }), false);
  assert.equal(isResidentialLead({ address_details: { zoning: null } }), false);
  assert.equal(isResidentialLead({}), false);
  assert.equal(isResidentialLead(null), false);
  assert.equal(isResidentialLead(undefined), false);
});

test("is_residential false with a residential classification still hides", () => {
  // The two fields disagree in some older rows; the classification wins,
  // because that is what the list filter did before this refactor.
  assert.equal(
    isResidentialLead({
      address_details: {
        zoning: { is_residential: false, classification: "residential" },
      },
    }),
    true
  );
});

// ── land_use v2: the shape the predicate could not see ─────────────────────
//
// `address_details` carries two land-use shapes. The detail panel reads
// `land_use` — it is what renders "Residential address — venue TBD". This
// predicate read only the legacy `zoning` block, so a lead whose only data was
// v2 showed that badge and survived the filter at the same time.
//
// David found it on FWBAK, 4601 Chalet St Bakersfield. Prod 2026-08-14 over
// 6,651 visible leads: the filter excluded 299, it should have excluded 735.
// All 436 missed carry residential_conflict, 431 at high confidence.

// The real FWBAK row: no `zoning` block at all.
const FWBAK = {
  address_details: {
    land_use: {
      version: "land_use_v2",
      signals: {
        structure: { occ_cls: "Residential", prim_occ: "Single Family Dwelling" },
        parcel_zoning: { zone_code: "R-1", zone_description: "R-1  Single-Unit Dwelling" },
      },
      verdict: {
        basis: ["structure", "parcel_zoning"],
        site_kind: "residential",
        confidence: "high",
        residential_conflict: true,
      },
    },
  },
};

test("FWBAK is hidden on land_use alone, with no zoning block", () => {
  assert.equal(isResidentialLead(FWBAK), true);
  // The point of the case: the legacy shape the old predicate read is absent.
  assert.equal("zoning" in FWBAK.address_details, false);
});

test("land_use wins when the two shapes disagree", () => {
  assert.equal(
    isResidentialLead({
      address_details: {
        zoning: { is_residential: false, classification: "commercial" },
        land_use: { verdict: { site_kind: "residential" } },
      },
    }),
    true
  );
  // ...and in the other direction: a stale legacy residential reading must not
  // outvote a v2 verdict that had the parcel and the assessor to work with.
  assert.equal(
    isResidentialLead({
      address_details: {
        zoning: { is_residential: true, classification: "residential" },
        land_use: { verdict: { site_kind: "commercial" } },
      },
    }),
    false
  );
});

test("an unknown land_use verdict falls back to legacy zoning", () => {
  assert.equal(
    isResidentialLead({
      address_details: {
        zoning: { is_residential: true, classification: "residential" },
        land_use: { verdict: { site_kind: "unknown" } },
      },
    }),
    true
  );
});

test("mixed-use stays visible — a restaurant under apartments is a real venue", () => {
  // land_use v2 already tempers a residential footprint on a commercial parcel
  // down to "mixed". 920 visible leads read this way today.
  assert.equal(isResidentialLead({ address_details: { land_use: { verdict: { site_kind: "mixed" } } } }), false);
});

test("commercial, industrial and other stay visible", () => {
  for (const site_kind of ["commercial", "industrial", "other"]) {
    assert.equal(isResidentialLead({ address_details: { land_use: { verdict: { site_kind } } } }), false);
  }
});

test("a lead with no land-use data at all stays visible", () => {
  assert.equal(isResidentialLead({ address_details: { land_use: null, zoning: null } }), false);
  assert.equal(isResidentialLead({ address_details: {} }), false);
});
