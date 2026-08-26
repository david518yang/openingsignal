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
  it("keeps allowlisted types and drops junk", () => {
    assert.deepEqual(
      sanitizeConceptTypes(["Cafe", "wine_bar", "bar", "DROP TABLE"]),
      ["cafe", "bar"]
    );
  });
});

describe("sanitizeCuisines", () => {
  it("accepts bare tokens or cuisine: prefixes", () => {
    assert.deepEqual(
      sanitizeCuisines(["Mexican", "cuisine:japanese", "soul-food"]),
      ["mexican", "japanese"]
    );
  });
});

describe("cuisineTagValues", () => {
  it("prefixes allowlisted cuisines", () => {
    assert.deepEqual(cuisineTagValues(["pizza", "bogus"]), ["cuisine:pizza"]);
  });
});

describe("toggleCategoryValue", () => {
  it("adds and removes", () => {
    assert.deepEqual(toggleCategoryValue([], "cafe"), ["cafe"]);
    assert.deepEqual(toggleCategoryValue(["cafe", "bar"], "cafe"), ["bar"]);
  });
});

describe("matchesCategoryFilters", () => {
  it("ORs types and ORs cuisine tags, ANDs the two axes", () => {
    const lead = {
      restaurant_type: "cafe",
      tags: ["cuisine:coffee", "cuisine:japanese"],
    };
    assert.equal(matchesCategoryFilters(lead, ["cafe", "bar"], []), true);
    assert.equal(matchesCategoryFilters(lead, ["bar"], []), false);
    assert.equal(matchesCategoryFilters(lead, ["cafe"], ["coffee", "mexican"]), true);
    assert.equal(matchesCategoryFilters(lead, ["cafe"], ["mexican"]), false);
    assert.equal(matchesCategoryFilters(lead, [], []), true);
  });
});

describe("applyCategoryFilters", () => {
  it("ORs types and ORs cuisine tags, leaving empty axes alone", () => {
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

    applyCategoryFilters(query, ["cafe", "bar"], ["mexican", "korean"]);
    assert.deepEqual(calls, [
      ["in", "restaurant_type", ["cafe", "bar"]],
      ["overlaps", "tags", ["cuisine:mexican", "cuisine:korean"]],
    ]);

    calls.length = 0;
    applyCategoryFilters(query, [], []);
    assert.deepEqual(calls, []);
  });
});
