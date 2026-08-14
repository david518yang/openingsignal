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
