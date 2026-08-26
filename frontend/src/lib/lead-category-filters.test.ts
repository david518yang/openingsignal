import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyCategoryFilters,
  cuisineTagValues,
  matchesCategoryFilters,
  sanitizeConceptTypes,
  sanitizeCuisines,
  toggleCategoryValue,
} from "@/lib/lead-category-filters";

describe("sanitizeConceptTypes", () => {
  it("keeps allowlisted concept buckets", () => {
    assert.deepEqual(
      sanitizeConceptTypes(["cafe", "bar_nightlife", "DROP TABLE"]),
      ["cafe", "bar_nightlife"]
    );
  });
});

describe("sanitizeCuisines", () => {
  it("keeps cuisine buckets and drops coffee", () => {
    assert.deepEqual(
      sanitizeCuisines(["Mexican", "cuisine:japanese", "coffee", "soul-food"]),
      ["mexican", "japanese"]
    );
  });
});

describe("cuisineTagValues", () => {
  it("expands a bucket to stored tags", () => {
    assert.deepEqual(cuisineTagValues(["mexican", "bogus"]), ["cuisine:mexican"]);
    assert.deepEqual(cuisineTagValues(["japanese"]), [
      "cuisine:japanese",
      "cuisine:sushi",
      "cuisine:ramen",
    ]);
  });
});

describe("toggleCategoryValue", () => {
  it("adds and removes", () => {
    assert.deepEqual(toggleCategoryValue([], "cafe"), ["cafe"]);
    assert.deepEqual(toggleCategoryValue(["cafe", "bar_nightlife"], "cafe"), [
      "bar_nightlife",
    ]);
  });
});

describe("matchesCategoryFilters", () => {
  it("treats coffee shops as Cafe, not a cuisine", () => {
    const cafe = {
      restaurant_type: "cafe",
      tags: ["cuisine:coffee"],
    };
    assert.equal(matchesCategoryFilters(cafe, ["cafe"], []), true);
    assert.equal(matchesCategoryFilters(cafe, ["restaurant_foodservice"], []), false);
    assert.equal(matchesCategoryFilters(cafe, [], ["mexican"]), false);
    assert.equal(matchesCategoryFilters({ restaurant_type: "restaurant", tags: ["cuisine:coffee"] }, ["cafe"], []), true);
  });

  it("ORs concept types and ORs cuisines, ANDs the two axes", () => {
    const lead = {
      restaurant_type: "restaurant",
      tags: ["cuisine:japanese"],
    };
    assert.equal(matchesCategoryFilters(lead, ["restaurant_foodservice", "bar_nightlife"], []), true);
    assert.equal(matchesCategoryFilters(lead, ["bar_nightlife"], []), false);
    assert.equal(matchesCategoryFilters(lead, ["restaurant_foodservice"], ["japanese", "mexican"]), true);
    assert.equal(matchesCategoryFilters(lead, ["restaurant_foodservice"], ["mexican"]), false);
    assert.equal(matchesCategoryFilters(lead, [], []), true);
  });
});

describe("applyCategoryFilters", () => {
  it("expands buckets for server queries", () => {
    const calls: Array<[string, string, string[]]> = [];
    const query = {
      in(column: string, values: string[]) {
        calls.push(["in", column, values]);
        return this;
      },
      overlaps(column: string, values: string[]) {
        calls.push(["overlaps", column, values]);
        return this;
      },
    };

    applyCategoryFilters(query, ["cafe", "bar_nightlife"], ["mexican", "korean"]);
    assert.deepEqual(calls, [
      ["in", "restaurant_type", ["cafe", "beverage", "bar"]],
      ["overlaps", "tags", ["cuisine:mexican", "cuisine:korean"]],
    ]);

    calls.length = 0;
    applyCategoryFilters(query, [], []);
    assert.deepEqual(calls, []);
  });
});
