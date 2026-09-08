import assert from "node:assert/strict";
import { test } from "node:test";
import { restaurantHasHydratedEvidence } from "@/lib/restaurant-hydration";

test("list cards without evidence are not treated as hydrated", () => {
  assert.equal(restaurantHasHydratedEvidence({}), false);
  assert.equal(restaurantHasHydratedEvidence({ evidence: null }), false);
  assert.equal(restaurantHasHydratedEvidence({ evidence: {} }), false);
});

test("merged evidence payloads count as hydrated for the detail panel", () => {
  assert.equal(
    restaurantHasHydratedEvidence({
      evidence: { building_permits: [{ permit_number: "B-1" }] },
    }),
    true
  );
});

test("successful hydrate responses are ready even with empty evidence", () => {
  assert.equal(
    restaurantHasHydratedEvidence({
      evidence_hydrated: true,
      evidence: {},
      photos: [],
    }),
    true
  );
});
