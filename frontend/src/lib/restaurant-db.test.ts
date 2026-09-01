import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  RESTAURANT_DETAIL_COLUMNS,
  RESTAURANT_DETAIL_SELECT,
  RESTAURANT_LIST_COLUMNS,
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
