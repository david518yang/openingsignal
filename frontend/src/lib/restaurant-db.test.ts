import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { OPENING_ESTIMATE_READ_KEYS } from "@/lib/opening-estimate";
import {
  RESTAURANT_DETAIL_COLUMNS,
  RESTAURANT_DETAIL_SELECT,
  RESTAURANT_LIST_COLUMNS,
  LIST_OPENING_ESTIMATE_KEYS,
  RESTAURANT_LIST_SELECT,
  RESTAURANT_PIN_SELECT,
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

    const source = process.env.PIN_ESTIMATE_COLUMN === "0" ? "opening_estimate_json" : "pin_estimate";
    const select = source === "pin_estimate" ? "opening_estimate_json:pin_estimate" : `opening_estimate_json__lead_status:${source}->lead_status`;
    assert.ok(RESTAURANT_LIST_SELECT.includes(select));
    assert.ok(RESTAURANT_PIN_SELECT.includes(select));
    assert.ok(!RESTAURANT_LIST_SELECT.split(", ").includes("lead_analysis_json"));
  });

  it("reads compact JSON once and preserves the path projection's null semantics", () => {
    const paths = [["lead_status"], ["already_open"], ["opening_date"]];
    const compact = { column: "opening_estimate_json", source: "pin_estimate", paths, readWhole: true };
    assert.equal(projectedJsonSelect(compact), "opening_estimate_json:pin_estimate");
    assert.deepEqual(
      reassembleProjectedJson({ id: "1", opening_estimate_json: { lead_status: "pre_open", already_open: false, opening_date: null, secret: "discard" } }, [compact]),
      reassembleProjectedJson({ id: "1", opening_estimate_json__lead_status: "pre_open", opening_estimate_json__already_open: false, opening_estimate_json__opening_date: null }, [{ column: "opening_estimate_json", paths }]),
    );
    assert.deepEqual(reassembleProjectedJson({ opening_estimate_json: { lead_status: null } }, [compact]), { opening_estimate_json: null });
    assert.deepEqual(reassembleProjectedJson({ opening_estimate_json: null }, [compact]), { opening_estimate_json: null });
  });

  it("keeps ranking fields and contacts while reserving full detail JSON for hydration", () => {
    const columns = selectColumns(RESTAURANT_LIST_SELECT);

    for (const key of ["display_priority", "display_tier", "people", "phone_numbers", "emails", "operational_status", "created_at"]) {
      assert.ok(columns.includes(key), key);
    }

    assert.ok(!columns.includes("address_details"));
    assert.ok(!columns.includes("industry_opportunities_json"));
    assert.ok(RESTAURANT_LIST_SELECT.includes("address_details__land_use__verdict__site_kind:"));
    assert.ok(selectColumns(RESTAURANT_DETAIL_SELECT).includes("address_details"));
    assert.ok(selectColumns(RESTAURANT_DETAIL_SELECT).includes("industry_opportunities_json"));
  });

  it("strips backend-only analysis keys and keeps the rest", () => {
    assert.deepEqual(
      withoutInternalAnalysisKeys({ brief: "x", _internal_notes: { analysis_input: "y" }, business_license_web_admission: {} }),
      { brief: "x" }
    );
    assert.equal(withoutInternalAnalysisKeys(null), null);
  });
});
