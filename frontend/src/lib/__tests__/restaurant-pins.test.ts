import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { filterRowsByCategory, filterRowsByZip, sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";
import { computeRecentlyAdded } from "@/lib/recently-added";
import {
  PIN_CACHE_PAGE_SIZE,
  canAccessRetailLeads,
  filterRowsByLeadKind,
  isLastPinPage,
  isRetailLead,
  mergeNewestLeadRows,
  resolveVisibleLeadKind,
  tagLeadSource,
  visibleLeadRowsForAccess,
} from "@/lib/lead-kind";
import { RESTAURANT_DETAIL_SELECT, RESTAURANT_LIST_SELECT, RESTAURANT_PIN_SELECT } from "@/lib/restaurant-db";

function row(id: string, zip: string | null, created_at: string | null = null): PinRow {
  return { id, zip_code: zip, created_at };
}

describe("filterRowsByZip", () => {
  test("no zips returns every row", () => {
    const rows = [row("a", "92646"), row("b", null)];
    assert.deepEqual(filterRowsByZip(rows, []), rows);
    assert.deepEqual(filterRowsByZip(rows, [" ", ""]), rows);
  });

  test("matches exact zips and comma-separated home-based zips", () => {
    const rows = [
      row("exact", "92646"),
      row("home", "92646,92647,92648"),
      row("other", "90210"),
      row("none", null),
    ];
    const ids = filterRowsByZip(rows, ["92647"]).map((r) => r.id);
    assert.deepEqual(ids, ["home"]);
    const both = filterRowsByZip(rows, ["92646"]).map((r) => r.id);
    assert.deepEqual(both, ["exact", "home"]);
  });

  test("applies the contains rule for large territories too", () => {
    const zips = Array.from({ length: 30 }, (_, i) => String(90000 + i));
    const rows = [row("home", "90001,90029"), row("miss", "91000")];
    assert.deepEqual(filterRowsByZip(rows, zips).map((r) => r.id), ["home"]);
  });
});

describe("sortNewestFirst", () => {
  test("orders by created_at desc, nulls last, id desc as tie-break", () => {
    const rows = [
      row("b-null", null),
      row("old", "1", "2026-01-01T00:00:00Z"),
      row("new-a", "1", "2026-09-01T00:00:00Z"),
      row("new-b", "1", "2026-09-01T00:00:00Z"),
      row("a-null", null),
    ];
    assert.deepEqual(
      sortNewestFirst(rows).map((r) => r.id),
      ["new-b", "new-a", "old", "b-null", "a-null"]
    );
  });

  test("does not mutate its input", () => {
    const rows = [row("x", null, "2026-01-02T00:00:00Z"), row("y", null, "2026-01-03T00:00:00Z")];
    const copy = [...rows];
    sortNewestFirst(rows);
    assert.deepEqual(rows, copy);
  });
});

describe("filterRowsByCategory", () => {
  const rows: PinRow[] = [
    { id: "fsr", zip_code: null, restaurant_type: "full_service", tags: ["cuisine:italian"] },
    { id: "cafe", zip_code: null, restaurant_type: "other", tags: ["concept:coffee"] },
    { id: "taco", zip_code: null, restaurant_type: "limited_service", tags: ["mexican"] },
    { id: "vino", zip_code: null, restaurant_type: "bar", tags: ["concept:wine_bar"] },
  ];

  test("no filters returns every row", () => {
    assert.deepEqual(filterRowsByCategory(rows, [], []), rows);
  });

  test("concept pills with restaurant_type tokens filter on restaurant_type", () => {
    assert.deepEqual(filterRowsByCategory(rows, ["fsr"], []).map((r) => r.id), ["fsr"]);
    assert.deepEqual(filterRowsByCategory(rows, ["qsr"], []).map((r) => r.id), ["taco"]);
  });

  test("concept pills without type tokens fall back to tag overlap", () => {
    assert.deepEqual(filterRowsByCategory(rows, ["wine_bar"], []).map((r) => r.id), ["vino"]);
    assert.deepEqual(filterRowsByCategory(rows, ["club"], []).map((r) => r.id), []);
  });

  test("cuisine matches namespaced and bare legacy tags", () => {
    assert.deepEqual(filterRowsByCategory(rows, [], ["italian"]).map((r) => r.id), ["fsr"]);
    assert.deepEqual(filterRowsByCategory(rows, [], ["mexican"]).map((r) => r.id), ["taco"]);
  });
});

describe("computeRecentlyAdded", () => {
  test("empty or undated input yields zero", () => {
    assert.deepEqual(computeRecentlyAdded([]), { count: 0, restaurant_ids: [], most_recent_date: null });
    assert.deepEqual(computeRecentlyAdded([row("x", null)]).count, 0);
  });

  test("keeps rows within 7 days of the newest, newest first", () => {
    const out = computeRecentlyAdded([
      row("old", null, "2026-08-01T00:00:00Z"),
      row("edge", null, "2026-09-03T00:00:00Z"),
      row("new", null, "2026-09-10T00:00:00Z"),
      row("mid", null, "2026-09-05T00:00:00Z"),
    ]);
    assert.deepEqual(out, {
      count: 3,
      restaurant_ids: ["new", "mid", "edge"],
      most_recent_date: "2026-09-10T00:00:00Z",
    });
  });
});

describe("food + retail pin union", () => {
  test("PAGE_SIZE stays at PostgREST max_rows so a full page is not EOF", () => {
    assert.equal(PIN_CACHE_PAGE_SIZE, 1000);
    assert.equal(isLastPinPage(1000), false);
    assert.equal(isLastPinPage(999), true);
    assert.equal(isLastPinPage(0), true);
  });

  test("tags source tables and drops the retail copy of a shared UUID", () => {
    const food: PinRow[] = [
      { id: "shared", zip_code: "90001", created_at: "2026-09-10T00:00:00Z" },
      { id: "food-only", zip_code: "90002", created_at: "2026-09-09T00:00:00Z" },
    ];
    const retail: PinRow[] = [
      { id: "shared", zip_code: "90001", created_at: "2026-09-11T00:00:00Z" },
      { id: "retail-only", zip_code: "90003", created_at: "2026-09-08T00:00:00Z" },
    ];
    const merged = mergeNewestLeadRows(food, retail, sortNewestFirst);
    assert.deepEqual(
      merged.map((r) => ({ id: r.id, kind: r.lead_kind, table: r.source_table })),
      [
        { id: "shared", kind: "food", table: "restaurants_prod" },
        { id: "food-only", kind: "food", table: "restaurants_prod" },
        { id: "retail-only", kind: "retail", table: "retail_leads_prod" },
      ]
    );
    assert.equal(isRetailLead(tagLeadSource({ id: "x" }, "retail")), true);
    assert.equal(isRetailLead(tagLeadSource({ id: "x" }, "food")), false);
  });

  test("lead_kind filter leaves the union alone when unset", () => {
    const rows = [
      tagLeadSource({ id: "f", zip_code: null }, "food"),
      tagLeadSource({ id: "r", zip_code: null }, "retail"),
    ];
    assert.equal(filterRowsByLeadKind(rows, null).length, 2);
    assert.deepEqual(filterRowsByLeadKind(rows, "retail").map((r) => r.id), ["r"]);
  });

  test("non-admin default path cannot return retail_leads_prod", () => {
    assert.equal(canAccessRetailLeads("admin"), true);
    assert.equal(canAccessRetailLeads("pro"), false);
    assert.equal(canAccessRetailLeads("trial"), false);
    assert.equal(canAccessRetailLeads("max"), false);
    assert.equal(canAccessRetailLeads(null), false);
    assert.equal(resolveVisibleLeadKind(null, false), "food");
    assert.equal(resolveVisibleLeadKind("retail", true), "retail");
    assert.equal(resolveVisibleLeadKind("retail", false), "food");

    const union = mergeNewestLeadRows<PinRow>(
      [{ id: "food-only", zip_code: "90001", created_at: "2026-09-10T00:00:00Z" }],
      [{ id: "retail-only", zip_code: "90003", created_at: "2026-09-08T00:00:00Z" }],
      sortNewestFirst
    );
    const customer = visibleLeadRowsForAccess(union, { isAdmin: false });
    assert.equal(customer.some((row) => row.lead_kind === "retail"), false);
    assert.equal(customer.some((row) => row.source_table === "retail_leads_prod"), false);
    assert.deepEqual(customer.map((row) => row.id), ["food-only"]);

  });

  test("retail only shows when retail is selected, admin included", () => {
    // FM-OS-220: the admin default used to be the food+retail union (null),
    // which leaked retail into every non-retail view.
    for (const vertical of [null, undefined, "", "food", "all", "RETAIL"]) {
      assert.equal(resolveVisibleLeadKind(vertical, true), "food");
      assert.equal(resolveVisibleLeadKind(vertical, false), "food");
    }
    assert.equal(resolveVisibleLeadKind("retail", true), "retail");

    const union = mergeNewestLeadRows<PinRow>(
      [{ id: "food-only", zip_code: "90001", created_at: "2026-09-10T00:00:00Z" }],
      [{ id: "retail-only", zip_code: "90003", created_at: "2026-09-08T00:00:00Z" }],
      sortNewestFirst
    );

    const adminDefault = visibleLeadRowsForAccess(union, { isAdmin: true });
    assert.deepEqual(adminDefault.map((row) => row.id), ["food-only"]);
    assert.equal(adminDefault.some((row) => row.source_table === "retail_leads_prod"), false);

    const adminRetail = visibleLeadRowsForAccess(union, { vertical: "retail", isAdmin: true });
    assert.deepEqual(adminRetail.map((row) => row.id), ["retail-only"]);
    assert.equal(adminRetail.some((row) => row.lead_kind === "food"), false);

    const customerRetail = visibleLeadRowsForAccess(union, { vertical: "retail", isAdmin: false });
    assert.deepEqual(customerRetail.map((row) => row.id), ["food-only"]);
  });

  test("concept-type pills never widen lead_kind", () => {
    // The pins/list routes narrow by lead_kind first, then by category. An
    // empty category filter means "all concept types" within that lead_kind.
    const union = mergeNewestLeadRows<PinRow>(
      [{ id: "food-only", zip_code: "90001", created_at: "2026-09-10T00:00:00Z" }],
      [{ id: "retail-only", zip_code: "90001", created_at: "2026-09-08T00:00:00Z" }],
      sortNewestFirst
    );
    const pipeline = (vertical: string | null, conceptType: string[]) =>
      filterRowsByZip(
        filterRowsByCategory(
          filterRowsByLeadKind(union, resolveVisibleLeadKind(vertical, true)),
          conceptType,
          []
        ),
        ["90001"]
      ).map((row) => row.id);

    assert.deepEqual(pipeline(null, []), ["food-only"]);
    assert.deepEqual(pipeline("retail", []), ["retail-only"]);
    assert.equal(pipeline(null, ["Retail"]).includes("retail-only"), false);
  });

  test("shared adapter selects only columns that exist on retail_leads_prod", () => {
    // Prod 2026-09-14: 707 rows / 635 DE. No lat/lng column, no filing date.
    const retailColumns = new Set([
      "id", "restaurant_name", "business_entity_name", "address", "zip_code",
      "city", "state", "phone_numbers", "people", "created_at", "updated_at",
      "location_start_date", "restaurant_type", "latitude", "longitude",
      "business_description", "business_type", "ownership_type", "business_model",
      "operational_status", "opening_detected_at", "address_details", "tags",
      "opening_estimate_json", "lead_analysis_json", "industry_opportunities_json",
      "analysis_pipeline_version", "analysis_generated_at", "signal_sos",
      "signal_business_license", "signal_health_inspection", "signal_abc_license",
      "signal_building_permit", "signal_grand_opening", "signal_web_presence",
      "signals_updated_at", "emails", "signal_instagram", "signal_facebook",
      "signal_yelp", "signal_website", "display_tier", "display_badges",
      "display_priority", "display_metadata_at", "instagram_handle",
      "instagram_url", "instagram_handle_source", "instagram_handle_verified_at",
      "instagram_handle_confidence", "display_eligible", "display_eligible_reason",
      "display_eligibility_computed_at", "vertical",
    ]);
    const selected = [
      ...RESTAURANT_PIN_SELECT.split(","),
      ...RESTAURANT_LIST_SELECT.split(","),
      ...RESTAURANT_DETAIL_SELECT.split(","),
    ].map((col) => col.trim());
    for (const col of selected) {
      assert.equal(retailColumns.has(col), true, `invented retail column: ${col}`);
    }
    assert.equal(selected.includes("latest_official_filing_date"), false);
    assert.equal(selected.includes("lat"), false);
    assert.equal(selected.includes("lng"), false);
  });
});
