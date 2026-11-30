import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  filterRowsByCategory,
  filterRowsByZip,
  sortNewestFirst,
  withCategoryKeys,
  type PinRow,
} from "@/lib/restaurant-pins-filters";
import {
  CUISINE_FILTER_OPTIONS,
  OPERATOR_FILTER_OPTIONS,
  TYPE_FILTER_OPTIONS,
  categoryKeys,
  matchesCategoryFilters,
  matchesCategoryKeys,
  type LeadForCategory,
} from "@/lib/lead-category-filters";
import { computeRecentlyAdded } from "@/lib/recently-added";
import {
  PIN_CACHE_PAGE_SIZE,
  filterRowsByLeadKind,
  isLastPinPage,
  isRetailDisplay,
  isRetailFormatRow,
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

  // C2 (2026-11-20): pins matched `restaurant_type` exactly, so leads the
  // list shows under a pill had no pin.
  const listOnly: PinRow[] = [
    { id: "null-type", zip_code: null, restaurant_type: null, tags: [],
      lead_analysis_json: { establishment_type: "restaurant", establishment_type_label: "Fast casual taqueria" } },
    { id: "free-text", zip_code: null, restaurant_type: "Upscale Casual", tags: [] },
    { id: "caps-bar", zip_code: null, restaurant_type: "Bar", tags: [] },
    { id: "chain", zip_code: null, restaurant_type: "restaurant", tags: ["scale:national_chain"] },
  ];

  test("pins follow the list predicate for null, free-text and capitalised types", () => {
    assert.deepEqual(filterRowsByCategory(listOnly, ["restaurant"], []).map((r) => r.id), ["null-type", "free-text", "chain"]);
    assert.deepEqual(filterRowsByCategory(listOnly, ["qsr"], []).map((r) => r.id), ["null-type"]);
    assert.deepEqual(filterRowsByCategory(listOnly, ["fsr"], []).map((r) => r.id), ["free-text"]);
    assert.deepEqual(filterRowsByCategory(listOnly, ["bar"], []).map((r) => r.id), ["caps-bar"]);
    assert.deepEqual(filterRowsByCategory(listOnly, [], [], ["chain"]).map((r) => r.id), ["chain"]);
  });

  test("precomputed category_keys answer the same as classifying on the spot", () => {
    const keyed = [...rows, ...listOnly].map((r) => withCategoryKeys(r, true));

    for (const pill of TYPE_FILTER_OPTIONS.map((o) => o.value)) {
      assert.deepEqual(
        filterRowsByCategory(keyed, [pill], []).map((r) => r.id),
        filterRowsByCategory([...rows, ...listOnly], [pill], []).map((r) => r.id),
        pill
      );
    }
  });
});

describe("withCategoryKeys", () => {
  const analysed: PinRow = {
    id: "x", zip_code: null, restaurant_type: null, tags: ["cuisine:thai"],
    lead_analysis_json: { establishment_type: "cafe" },
  };

  test("food rows keep keys and drop analysis; retail rows keep both", () => {
    const food = withCategoryKeys(analysed, false);
    assert.deepEqual(food.category_keys, ["type:cafe", "cuisine:thai"]);
    assert.equal(food.lead_analysis_json, null);
    assert.deepEqual(withCategoryKeys(analysed, true).lead_analysis_json, { establishment_type: "cafe" });
  });
});

describe("matchesCategoryKeys", () => {
  const leads: LeadForCategory[] = [
    { restaurant_type: "full_service", tags: ["cuisine:italian", "scale:independent"] },
    { restaurant_type: null, tags: ["concept:coffee", "mexican"] },
    { restaurant_type: "Bar", tags: ["scale:national_chain"] },
    { restaurant_type: "SERV - RESTAURANT", tags: [], lead_analysis_json: { establishment_type_label: "wine bar" } },
    { restaurant_type: null, tags: [], lead_analysis_json: {
      establishment_type: "restaurant", establishment_type_label: "Sushi restaurant",
      operator_profile: { operator_scale: "second_location", basis: "web_research" } } },
    { restaurant_type: "food truck", tags: ["cuisine:korean"], lead_analysis_json: { scale_scope: "single_location" } },
  ];

  const types = TYPE_FILTER_OPTIONS.map((o) => o.value);
  const cuisines = CUISINE_FILTER_OPTIONS.map((o) => o.value);
  const operators = OPERATOR_FILTER_OPTIONS.map((o) => o.value);

  test("equals matchesCategoryFilters for every single pill and mixed selections", () => {
    const selections: [string[], string[], string[]][] = [
      ...types.map((t): [string[], string[], string[]] => [[t], [], []]),
      ...cuisines.map((c): [string[], string[], string[]] => [[], [c], []]),
      ...operators.map((o): [string[], string[], string[]] => [[], [], [o]]),
      [["restaurant", "cafe"], ["italian", "mexican"], []],
      [["bar"], [], ["chain"]],
      [["fsr"], ["japanese"], ["local_expansion", "independent"]],
      [["not-a-pill"], [], []],
    ];

    for (const lead of leads) {
      const keys = categoryKeys(lead);

      for (const [t, c, o] of selections) {
        assert.equal(
          matchesCategoryKeys(keys, t, c, o),
          matchesCategoryFilters(lead, t, c, o),
          `${JSON.stringify(lead)} ${JSON.stringify([t, c, o])}`
        );
      }
    }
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

  test("retail is opt-in for every verified map user and retains ZIP scope", () => {
    for (const vertical of [null, undefined, "", "food", "unknown"]) {
      assert.equal(resolveVisibleLeadKind(vertical), "food");
    }

    assert.equal(resolveVisibleLeadKind("all"), null);
    assert.equal(resolveVisibleLeadKind("retail"), "retail");

    const union = mergeNewestLeadRows<PinRow>(
      [{ id: "food", zip_code: "90001", created_at: "2026-09-10" }],
      [
        { id: "retail-in", zip_code: "90001", created_at: "2026-09-09" },
        { id: "retail-out", zip_code: "90003", created_at: "2026-09-08" },
      ],
      sortNewestFirst
    );

    const scoped = (vertical?: string) => filterRowsByZip(
      visibleLeadRowsForAccess(union, { vertical }), ["90001"]
    ).map((row) => row.id);

    assert.deepEqual(scoped(), ["food"]);
    assert.deepEqual(scoped("all"), ["food", "retail-in"]);
    assert.deepEqual(scoped("food"), ["food"]);
    assert.deepEqual(scoped("retail"), ["retail-in"]);
    assert.deepEqual(filterRowsByZip(visibleLeadRowsForAccess(union, { vertical: "all" }), ["99999"]), []);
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
          filterRowsByLeadKind(union, resolveVisibleLeadKind(vertical)),
          conceptType,
          []
        ),
        ["90001"]
      ).map((row) => row.id);

    assert.deepEqual(pipeline(null, []), ["food-only"]);
    assert.deepEqual(pipeline("retail", []), ["retail-only"]);
    assert.equal(pipeline(null, ["Retail"]).includes("retail-only"), false);
  });

  describe("retail-format food rows", () => {
    // Prod 2026-09-29: 160 display_eligible restaurants_prod rows are
    // food_market (HEB, Publix, Grocery Outlet) and a few carry retail tags.
    const union = mergeNewestLeadRows<PinRow>(
      [
        { id: "plain-food", zip_code: "90001", created_at: "2026-09-10", restaurant_type: "restaurant", tags: ["cafe-inside-retail"] },
        { id: "grocery", zip_code: "90001", created_at: "2026-09-09", restaurant_type: "food_market" },
        { id: "vertical-tag", zip_code: "90001", created_at: "2026-09-08", tags: ["vertical:retail"] },
        { id: "hybrid-tag", zip_code: "90001", created_at: "2026-09-07", tags: ["hybrid_retail"] },
        { id: "retail-source", zip_code: "90001", created_at: "2026-09-06", tags: ["pipeline:retail_ca_sos"] },
        { id: "transferred", zip_code: "90001", created_at: "2026-09-05", tags: ["transferred_to_retail:booth_hygiene_20260821"] },
      ],
      [{ id: "retail-lead", zip_code: "90001", created_at: "2026-09-04" }],
      sortNewestFirst
    );

    const retailFormatIds = ["grocery", "vertical-tag", "hybrid-tag", "retail-source", "transferred"];

    const pinIds = (vertical: string | null) =>
      filterRowsByZip(
        filterRowsByCategory(filterRowsByLeadKind(union, resolveVisibleLeadKind(vertical)), [], []),
        ["90001"]
      ).map((r) => r.id);

    const listIds = (vertical: string | null) =>
      filterRowsByZip(visibleLeadRowsForAccess(union, { vertical }), ["90001"]).map((r) => r.id);

    test("isRetailFormatRow matches store types and retail tags only", () => {
      for (const id of retailFormatIds) {
        assert.equal(isRetailFormatRow(union.find((r) => r.id === id)), true, id);
      }

      assert.equal(isRetailFormatRow(union.find((r) => r.id === "plain-food")), false);
      assert.equal(isRetailFormatRow({ restaurant_type: " Food_Market " }), true);
      assert.equal(isRetailFormatRow({ restaurant_type: null, tags: null }), false);
    });

    test("vertical unset shows only the plain food row", () => {
      assert.deepEqual(pinIds(null), ["plain-food"]);
      assert.deepEqual(listIds(null), ["plain-food"]);
    });

    test("vertical=all shows every row", () => {
      assert.deepEqual(pinIds("all"), union.map((r) => r.id));
    });

    test("vertical=retail shows retail leads plus retail-format food rows", () => {
      assert.deepEqual(pinIds("retail"), [...retailFormatIds, "retail-lead"]);

      // Still food rows for source-table lookups; only the toggle moves them.
      for (const id of retailFormatIds) {
        assert.equal(union.find((r) => r.id === id)?.source_table, "restaurants_prod");
      }
    });

    test("isRetailDisplay marks store rows retail but isRetailLead keeps the food table", () => {
      for (const id of [...retailFormatIds, "retail-lead"]) {
        assert.equal(isRetailDisplay(union.find((r) => r.id === id)), true, id);
      }

      assert.equal(isRetailDisplay(union.find((r) => r.id === "plain-food")), false);

      for (const id of retailFormatIds) {
        assert.equal(isRetailLead(union.find((r) => r.id === id)), false, id);
      }

      // Pins drop tags; the pins route sends the precomputed flag instead.
      assert.equal(isRetailDisplay({ lead_kind: "food", restaurant_type: null, retail_format: true }), true);
      assert.equal(isRetailDisplay({ lead_kind: "food", restaurant_type: "restaurant", retail_format: false }), false);
      assert.equal(isRetailDisplay(null), false);
    });

    test("concept tags do not make a row retail-format", () => {
      // Prod 2026-09-29: concept:convenience also tags real food rows
      // (Laredo Taco Company, Red 7 bar), and concept:grocery tags Eataly.
      assert.equal(isRetailFormatRow({ restaurant_type: "restaurant", tags: ["concept:convenience"] }), false);
      assert.equal(isRetailFormatRow({ restaurant_type: "restaurant", tags: ["concept:grocery"] }), false);
    });

    test("pin, list, and recently-added totals agree", () => {
      for (const vertical of [null, "all", "retail"]) {
        assert.equal(pinIds(vertical).length, listIds(vertical).length, String(vertical));
        assert.equal(
          computeRecentlyAdded(visibleLeadRowsForAccess(union, { vertical })).count,
          listIds(vertical).length,
          String(vertical)
        );
      }

      assert.equal(pinIds(null).length + pinIds("retail").length, pinIds("all").length);
    });
  });

  test("shared adapter selects only columns that exist on retail_leads_prod", () => {
    // Prod 2026-09-14: 707 rows / 635 DE. No lat/lng column, no filing date.
    const retailColumns = new Set([
      "id", "restaurant_name", "business_entity_name", "address", "zip_code",
      "city", "state", "phone_numbers", "people", "created_at", "updated_at",
      "location_start_date", "restaurant_type", "latitude", "longitude",
      "business_description", "business_type", "ownership_type", "business_model",
      "operational_status", "opening_detected_at", "address_details", "tags",
      "opening_estimate_json", "pin_estimate", "lead_analysis_json", "industry_opportunities_json",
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
    ]
      // "alias:column->path" selects one JSON path; check its base column.
      .map((col) => col.trim().replace(/^[^:]+:/, "").split("->")[0]);

    for (const col of selected) {
      assert.equal(retailColumns.has(col), true, `invented retail column: ${col}`);
    }

    assert.equal(selected.includes("latest_official_filing_date"), false);
    assert.equal(selected.includes("lat"), false);
    assert.equal(selected.includes("lng"), false);
  });
});
