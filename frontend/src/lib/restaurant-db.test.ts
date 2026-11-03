import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { OPENING_ESTIMATE_READ_KEYS } from "@/lib/opening-estimate";
import {
  RESTAURANT_DETAIL_COLUMNS,
  RESTAURANT_DETAIL_SELECT,
  RESTAURANT_LIST_COLUMNS,
  LIST_OPENING_ESTIMATE_KEYS,
  RESTAURANT_LIST_SELECT,
  projectedJsonSelect,
  reassembleProjectedJson,
  withoutInternalAnalysisKeys,
} from "@/lib/restaurant-db";

function selectColumns(select: string): string[] {
  return select.split(",").map((column) => column.trim()).filter(Boolean);
}

describe("RESTAURANT_DETAIL_SELECT", () => {
  it("includes instagram_handle so DetailPanelInstagram can render stored accounts", () => {
    const columns = selectColumns(RESTAURANT_DETAIL_SELECT);
    assert.ok(columns.includes("instagram_handle"));
    assert.ok(columns.includes("instagram_url"));
    assert.ok(RESTAURANT_DETAIL_COLUMNS.includes("instagram_handle"));
  });

  it("includes people and emails so official contacts reach the public card", () => {
    const columns = selectColumns(RESTAURANT_DETAIL_SELECT);
    assert.ok(columns.includes("people"));
    assert.ok(columns.includes("emails"));
    assert.ok(columns.includes("phone_numbers"));
    assert.ok(RESTAURANT_LIST_COLUMNS.includes("people"));
    assert.ok(RESTAURANT_LIST_COLUMNS.includes("emails"));
  });

  it("does not drop official contact columns from the list select either", () => {
    assert.ok(RESTAURANT_LIST_COLUMNS.includes("people"));
    assert.ok(RESTAURANT_LIST_COLUMNS.includes("emails"));
    assert.ok(RESTAURANT_LIST_COLUMNS.includes("phone_numbers"));
  });
});

describe("JSON projections", () => {
  const projection = {
    column: "address_details",
    paths: [["land_use", "verdict", "site_kind"], ["zoning", "is_residential"]],
  };

  it("selects each path under an alias", () => {
    assert.equal(
      projectedJsonSelect(projection),
      "address_details__land_use__verdict__site_kind:address_details->land_use->verdict->site_kind, " +
        "address_details__zoning__is_residential:address_details->zoning->is_residential"
    );
  });

  it("reads from `source` but keeps the column alias", () => {
    assert.equal(
      projectedJsonSelect({ column: "opening_estimate_json", source: "pin_estimate", paths: [["lead_status"]] }),
      "opening_estimate_json__lead_status:pin_estimate->lead_status"
    );
  });

  it("rebuilds the nested object and drops the alias columns", () => {
    const row = reassembleProjectedJson(
      {
        id: "1",
        address_details__land_use__verdict__site_kind: "residential",
        address_details__zoning__is_residential: false,
      },
      [projection]
    );
    assert.deepEqual(row, {
      id: "1",
      address_details: { land_use: { verdict: { site_kind: "residential" } }, zoning: { is_residential: false } },
    });
  });

  it("returns null when no path has a value", () => {
    const row = reassembleProjectedJson({ id: "1", address_details__zoning__is_residential: null }, [projection]);
    assert.deepEqual(row, { id: "1", address_details: null });
  });

  it("projects only opening estimate keys the date helpers read", () => {
    for (const key of LIST_OPENING_ESTIMATE_KEYS) {
      assert.ok(OPENING_ESTIMATE_READ_KEYS.includes(key), key);
    }
    assert.ok(RESTAURANT_LIST_SELECT.includes("opening_estimate_json__lead_status:opening_estimate_json->lead_status"));
    assert.ok(!RESTAURANT_LIST_SELECT.split(", ").includes("lead_analysis_json"));
  });

  it("strips backend-only analysis keys and keeps the rest", () => {
    assert.deepEqual(
      withoutInternalAnalysisKeys({ brief: "x", _internal_notes: { analysis_input: "y" }, business_license_web_admission: {} }),
      { brief: "x" }
    );
    assert.equal(withoutInternalAnalysisKeys(null), null);
  });
});
