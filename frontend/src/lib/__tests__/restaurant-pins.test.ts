import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { filterRowsByCategory, filterRowsByZip, sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";
import { computeRecentlyAdded } from "@/lib/recently-added";
import {
  PIN_CACHE_PAGE_SIZE,
  filterRowsByLeadKind,
  isLastPinPage,
  isRetailLead,
  mergeNewestLeadRows,
  tagLeadSource,
} from "@/lib/lead-kind";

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
});
