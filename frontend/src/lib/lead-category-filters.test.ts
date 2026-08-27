import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyCategoryFilters,
  classifyRestaurantService,
  cuisineTagValues,
  matchesCategoryFilters,
  sanitizeConceptTypes,
  sanitizeCuisines,
  toggleCategoryValue,
} from "@/lib/lead-category-filters";

describe("sanitizeConceptTypes", () => {
  it("keeps the concept pills and drops retail", () => {
    assert.deepEqual(
      sanitizeConceptTypes(["cafe", "bar", "retail", "DROP TABLE"]),
      ["cafe", "bar"]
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
    assert.deepEqual(toggleCategoryValue(["cafe", "bar"], "cafe"), ["bar"]);
  });
});

describe("matchesCategoryFilters", () => {
  it("treats coffee shops as Cafe", () => {
    const cafe = {
      restaurant_type: "cafe",
      tags: ["cuisine:coffee"],
    };
    assert.equal(matchesCategoryFilters(cafe, ["cafe"], []), true);
    assert.equal(matchesCategoryFilters(cafe, ["qsr"], []), false);
    assert.equal(matchesCategoryFilters(cafe, ["fsr"], []), false);
    assert.equal(matchesCategoryFilters(cafe, ["restaurant"], []), false);
    assert.equal(
      matchesCategoryFilters(
        { restaurant_type: "restaurant", tags: ["cuisine:coffee"] },
        ["cafe"],
        []
      ),
      true
    );
  });

  it("keeps QSR and FSR for high-confidence matches only", () => {
    const sitDown = {
      restaurant_type: "restaurant",
      lead_analysis_json: { establishment_type_label: "Full service restaurant" },
    };
    const fastCasual = {
      restaurant_type: "restaurant",
      lead_analysis_json: { establishment_type_label: "limited-service restaurant" },
    };
    const unlabeled = { restaurant_type: "restaurant", tags: [] };
    assert.equal(matchesCategoryFilters(sitDown, ["fsr"], []), true);
    assert.equal(matchesCategoryFilters(sitDown, ["restaurant"], []), true);
    assert.equal(matchesCategoryFilters(sitDown, ["qsr"], []), false);
    assert.equal(matchesCategoryFilters(fastCasual, ["qsr"], []), true);
    assert.equal(matchesCategoryFilters(fastCasual, ["restaurant"], []), true);
    assert.equal(matchesCategoryFilters(fastCasual, ["fsr"], []), false);
    assert.equal(matchesCategoryFilters(unlabeled, ["restaurant"], []), true);
    assert.equal(matchesCategoryFilters(unlabeled, ["fsr"], []), false);
    assert.equal(matchesCategoryFilters(unlabeled, ["qsr"], []), false);
  });

  it("keeps wine bars and clubs off Bar", () => {
    const wineBar = {
      restaurant_type: "bar",
      tags: ["concept:wine_bar"],
    };
    const club = {
      restaurant_type: "bar",
      lead_analysis_json: { establishment_type_label: "Nightclub" },
    };
    assert.equal(matchesCategoryFilters(wineBar, ["wine_bar"], []), true);
    assert.equal(matchesCategoryFilters(wineBar, ["bar"], []), false);
    assert.equal(matchesCategoryFilters(club, ["club"], []), true);
    assert.equal(matchesCategoryFilters(club, ["bar"], []), false);
  });

  it("ORs concept types and ORs cuisines, ANDs the two axes", () => {
    const lead = {
      restaurant_type: "restaurant",
      tags: ["cuisine:japanese"],
    };
    assert.equal(matchesCategoryFilters(lead, ["restaurant", "bar"], []), true);
    assert.equal(matchesCategoryFilters(lead, ["bar"], []), false);
    assert.equal(matchesCategoryFilters(lead, ["restaurant"], ["japanese", "mexican"]), true);
    assert.equal(matchesCategoryFilters(lead, ["restaurant"], ["mexican"]), false);
    assert.equal(matchesCategoryFilters(lead, [], []), true);
  });
});

describe("classifyRestaurantService", () => {
  it("prefers explicit service language over a dirty type", () => {
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "full_service",
        lead_analysis_json: { establishment_type_label: "Fast-casual chicken restaurant" },
      }),
      "qsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "Limited-Service Restaurant (722513)",
        lead_analysis_json: {
          establishment_type_label: "Mediterranean Fusion full-service restaurant and lounge",
        },
      }),
      "fsr"
    );
  });

  it("uses stored limited/full-service types and format words", () => {
    assert.equal(
      classifyRestaurantService({ restaurant_type: "limited_service", tags: [] }),
      "qsr"
    );
    assert.equal(
      classifyRestaurantService({ restaurant_type: "full_service", tags: [] }),
      "fsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { establishment_type_label: "Taqueria / Crêperie" },
      }),
      "qsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { establishment_type_label: "Steakhouse" },
      }),
      "fsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { establishment_type_label: "Fast-casual Korean BBQ bowl chain" },
      }),
      "qsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { establishment_type_label: "Korean BBQ" },
      }),
      "fsr"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { alcohol_program: "full_bar" },
      }),
      "restaurant"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "restaurant",
        lead_analysis_json: { establishment_type_label: "Mexican restaurant" },
      }),
      "restaurant"
    );
    assert.equal(
      classifyRestaurantService({
        restaurant_type: "cafe",
        lead_analysis_json: { establishment_type_label: "Coffee Shop" },
      }),
      null
    );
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

    applyCategoryFilters(query, ["cafe", "bar"], ["mexican", "korean"]);
    assert.deepEqual(calls, [
      ["in", "restaurant_type", ["cafe", "beverage", "cafes", "snack_beverage", "bar"]],
      ["overlaps", "tags", ["cuisine:mexican", "cuisine:korean"]],
    ]);

    calls.length = 0;
    applyCategoryFilters(query, [], []);
    assert.deepEqual(calls, []);
  });
});
