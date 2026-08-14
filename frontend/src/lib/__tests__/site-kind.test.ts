import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Restaurant } from "@/lib/api";
import { isResidentialSite, leadSiteKind } from "@/lib/site-kind";

/**
 * The "exclude residential" filter read `address_details.zoning` while the
 * detail panel read `address_details.land_use`. A lead whose only land-use data
 * was v2 therefore showed "Residential address — venue TBD" and survived the
 * filter at the same time.
 *
 * David found it on FWBAK, 4601 Chalet St, Bakersfield — zoned R-1 Single-Unit
 * Dwelling, a single family dwelling by footprint, still on the map with the
 * filter on. Measured the same day over 6,650 customer-visible prod leads: 436
 * leaked the same way, 431 of them at high confidence.
 *
 * Shapes below are copied from real prod rows.
 */

const lead = (address_details: unknown): Restaurant =>
  ({ address_details }) as unknown as Restaurant;

// ── the reported case ──────────────────────────────────────────────────────

const FWBAK = {
  land_use: {
    version: "land_use_v2",
    signals: {
      assessor: null,
      structure: {
        source: "usa_structures",
        occ_cls: "Residential",
        prim_occ: "Single Family Dwelling",
        classification: "residential",
        is_residential: true,
      },
      general_plan: { found: false, classification: "unknown", is_residential: false },
      parcel_zoning: {
        source: "bakersfield_landuse_zoning",
        zone_code: "R-1",
        zone_kind: "residential",
        zone_description: "R-1  Single-Unit Dwelling",
      },
    },
    verdict: {
      basis: ["structure", "parcel_zoning"],
      site_kind: "residential",
      confidence: "high",
      residential_conflict: true,
    },
  },
};

describe("the lead that leaked", () => {
  it("reads FWBAK as residential from land_use alone", () => {
    assert.equal(leadSiteKind(lead(FWBAK)), "residential");
    assert.equal(isResidentialSite(lead(FWBAK)), true);
  });

  it("has no legacy zoning block at all — the old filter saw nothing", () => {
    assert.equal((FWBAK as Record<string, unknown>).zoning, undefined);
  });
});

// ── land_use wins over legacy zoning ───────────────────────────────────────

describe("shape precedence", () => {
  it("prefers land_use when both shapes disagree", () => {
    const r = lead({
      zoning: { is_residential: false, classification: "commercial", source: "ca_gplu" },
      land_use: { verdict: { site_kind: "residential", residential_conflict: true } },
    });
    assert.equal(isResidentialSite(r), true);
  });

  it("falls back to legacy zoning when land_use is absent", () => {
    const r = lead({
      zoning: { is_residential: true, classification: "residential", source: "ca_gplu" },
    });
    assert.equal(isResidentialSite(r), true);
  });

  it("falls back to legacy zoning when the land_use verdict is unknown", () => {
    const r = lead({
      zoning: { is_residential: true, classification: "residential", source: "ca_gplu" },
      land_use: { verdict: { site_kind: "unknown", residential_conflict: false } },
    });
    assert.equal(isResidentialSite(r), true);
  });

  it("reads a namespaced legacy classification", () => {
    const r = lead({ zoning: { is_residential: false, classification: "residential:r1" } });
    assert.equal(leadSiteKind(r), "residential");
  });
});

// ── what must NOT be hidden ────────────────────────────────────────────────

describe("leads the filter must keep", () => {
  it("keeps mixed-use — a restaurant under apartments is still a restaurant", () => {
    const r = lead({
      land_use: {
        verdict: { site_kind: "mixed", confidence: "medium", residential_conflict: false },
      },
    });
    assert.equal(leadSiteKind(r), "mixed");
    assert.equal(isResidentialSite(r), false);
  });

  it("keeps commercial", () => {
    assert.equal(
      isResidentialSite(lead({ land_use: { verdict: { site_kind: "commercial" } } })),
      false
    );
  });

  it("keeps industrial and other — this filter is residential only", () => {
    for (const kind of ["industrial", "other"]) {
      assert.equal(isResidentialSite(lead({ land_use: { verdict: { site_kind: kind } } })), false);
    }
  });

  it("keeps leads with no land-use data at all", () => {
    assert.equal(leadSiteKind(lead(undefined)), "unknown");
    assert.equal(leadSiteKind(lead({})), "unknown");
    assert.equal(isResidentialSite(lead({})), false);
    assert.equal(isResidentialSite(lead(undefined)), false);
  });

  it("keeps a lead whose legacy zoning lookup errored", () => {
    const r = lead({
      zoning: { is_residential: false, classification: "unknown", source: "none", error: "timeout" },
    });
    assert.equal(isResidentialSite(r), false);
  });
});

// ── legacy classification mapping ──────────────────────────────────────────

describe("legacy classifications map onto site kinds", () => {
  const cases: Array<[string, string]> = [
    ["commercial", "commercial"],
    ["mixed_use", "mixed"],
    ["industrial", "industrial"],
    ["manufacturing", "industrial"],
    ["agriculture", "other"],
    ["non_commercial", "other"],
    ["nonsense", "unknown"],
  ];
  for (const [classification, expected] of cases) {
    it(`${classification} -> ${expected}`, () => {
      assert.equal(leadSiteKind(lead({ zoning: { classification } })), expected);
    });
  }
});
