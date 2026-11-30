import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyCategoryFilters,
  classifyOperator,
  classifyRestaurantService,
  cuisineStoredTagValues,
  cuisineTagValues,
  matchesCategoryFilters,
  sanitizeConceptTypes,
  sanitizeCuisines,
  sanitizeOperators,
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
    assert.deepEqual(cuisineTagValues(["mexican", "bogus"]), ["cuisine:mexican", "cuisine:tex-mex"]);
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
      // both stored dialects: rows not yet backfilled still carry the bare id
      ["overlaps", "tags", ["cuisine:mexican", "cuisine:tex-mex", "cuisine:korean", "mexican", "tex-mex", "korean"]],
    ]);

    calls.length = 0;
    applyCategoryFilters(query, [], []);
    assert.deepEqual(calls, []);
  });
});

describe("concept axis tags", () => {
  it("treats concept:coffee and the legacy cuisine:coffee as Cafe", () => {
    assert.equal(matchesCategoryFilters({ restaurant_type: "restaurant", tags: ["concept:coffee"] }, ["cafe"], []), true);
    assert.equal(matchesCategoryFilters({ restaurant_type: "restaurant", tags: ["concept:boba"] }, ["cafe"], []), true);
    assert.equal(matchesCategoryFilters({ restaurant_type: "restaurant", tags: ["cuisine:coffee"] }, ["cafe"], []), true);
  });

  it("maps the widened cuisine ids onto their pills", () => {
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:pakistani"] }, [], ["indian"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:brazilian"] }, [], ["latin_american"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:jamaican"] }, [], ["caribbean"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:asian-fusion"] }, [], ["asian"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:ethiopian"] }, [], ["african"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:tex-mex"] }, [], ["mexican"]), true);
    assert.equal(matchesCategoryFilters({ tags: ["cuisine:ethiopian"] }, [], ["mexican"]), false);
  });

  it("server-side overlap carries both stored dialects", () => {
    assert.deepEqual(cuisineStoredTagValues(["thai"]), ["cuisine:thai", "thai"]);
    const calls: Array<[string, string[]]> = [];

    const query = {
      in(column: string, values: string[]) { calls.push([column, values]);

 return query; },
      overlaps(column: string, values: string[]) { calls.push([column, values]);

 return query; },
    };

    applyCategoryFilters(query, [], ["greek"]);
    assert.deepEqual(calls, [["tags", ["cuisine:greek", "greek"]]]);
  });
});

describe("operator pills", () => {
  it("sanitizes to the four pills", () => {
    assert.deepEqual(sanitizeOperators(["Chain", "franchise", "bogus", "independent"]), ["chain", "franchise", "independent"]);
  });

  it("reads the deterministic operator profile first", () => {
    const franchise = {
      lead_analysis_json: {
        scale_scope: "independent",
        operator_profile: { operator_scale: "national_chain", ownership_model: "franchisee", expansion_kind: "franchise_expansion", basis: "source_evidence" },
      },
    };

    const second = {
      lead_analysis_json: {
        scale_scope: "independent",
        operator_profile: { operator_scale: "second_location", ownership_model: "independent", expansion_kind: "brand_expansion", basis: "name_ordinal" },
      },
    };

    assert.equal(classifyOperator(franchise), "franchise");
    assert.equal(classifyOperator(second), "local_expansion");
    assert.equal(matchesCategoryFilters(second, [], [], ["local_expansion"]), true);
    assert.equal(matchesCategoryFilters(second, [], [], ["independent"]), false);
  });

  it("falls back to the scale tag, then scale_scope, and never guesses", () => {
    assert.equal(classifyOperator({ tags: ["scale:regional_chain"], lead_analysis_json: { scale_scope: "independent" } }), "chain");
    assert.equal(classifyOperator({ lead_analysis_json: { scale_scope: "multi_location_expansion" } }), "local_expansion");
    assert.equal(classifyOperator({ lead_analysis_json: { scale_scope: "independent" } }), "independent");
    assert.equal(classifyOperator({ lead_analysis_json: { scale_scope: "unknown" } }), null);
    assert.equal(classifyOperator({ tags: [] }), null);
    // an LLM-only profile (basis "llm") does not outrank the row's own scale tag
    assert.equal(
      classifyOperator({
        tags: ["scale:national_chain"],
        lead_analysis_json: { operator_profile: { operator_scale: "first_location", basis: "llm" } },
      }),
      "chain",
    );
    assert.equal(matchesCategoryFilters({ tags: [] }, [], [], ["independent"]), false);
  });

  it("does not use a brand-registry licensee guess as franchise ownership", () => {
    assert.equal(classifyOperator({lead_analysis_json: {operator_profile: {
      operator_scale: "national_chain", ownership_model: "franchisee", basis: "brand_registry",
    }}}), "chain");
  });

  it("normalizes stored classification aliases and skips empty scale tags", () => {
    assert.equal(classifyOperator({lead_analysis_json: {scale_scope: "Local Expansion"}}), "local_expansion");
    assert.equal(classifyOperator({lead_analysis_json: {scale_scope: "franchisee"}}), "franchise");
    assert.equal(classifyOperator({tags: ["scale:unknown"],lead_analysis_json: {scale_scope: "regional-chain"}}), "chain");
    assert.equal(classifyOperator({lead_analysis_json: {operator_profile: {
      operator_scale: "National Chain", ownership_model: "Franchisee", basis: "Source Evidence",
    }}}), "franchise");
  });

  it("does not treat an arbitrary profile basis or conflicting scale tags as proof", () => {
    assert.equal(classifyOperator({lead_analysis_json: {operator_profile: {
      operator_scale: "first_location", basis: "unverified_guess",
    }}}), null);
    assert.equal(classifyOperator({tags: ["scale:independent", "scale:franchise"]}), null);
  });
});

describe("filter contract: visible leads each reach a pill (nov20c C3)", () => {
  it("puts bakery, dessert and ice cream shops under Cafe", () => {
    for (const type of ["bakery", "dessert", "ice_cream"]) {
      assert.equal(matchesCategoryFilters({ restaurant_type: type }, ["cafe"], []), true, type);
    }

    assert.equal(
      matchesCategoryFilters({ restaurant_type: null, lead_analysis_json: { establishment_type: "bakery" } }, ["cafe"], []),
      true
    );
    assert.equal(matchesCategoryFilters({ restaurant_type: null, tags: ["concept:ice-cream"] }, ["cafe"], []), true);
  });

  it("puts an analyzer bar with no restaurant_type under Bar", () => {
    assert.equal(
      matchesCategoryFilters({ restaurant_type: null, lead_analysis_json: { establishment_type: "bar" } }, ["bar"], []),
      true
    );
    // A stored wine bar type still wins over the analyzer's bar.
    assert.equal(
      matchesCategoryFilters({ restaurant_type: "wine_bar", lead_analysis_json: { establishment_type: "bar" } }, ["bar"], []),
      false
    );
  });

  it("puts delis, prepared food and ghost kitchens under Restaurant", () => {
    for (const type of ["deli", "prepared_food", "ghost_kitchen"]) {
      assert.equal(matchesCategoryFilters({ restaurant_type: type }, ["restaurant"], []), true, type);
      assert.equal(matchesCategoryFilters({ restaurant_type: type }, ["cafe"], []), false, type);
    }
  });

  it("reads scale_scope single_location as Independent", () => {
    assert.equal(classifyOperator({ lead_analysis_json: { scale_scope: "single_location" } }), "independent");
  });
});

describe("snack bar vs restaurant (nov20c C3)", () => {
  it("keeps a restaurant with a dessert concept tag under Restaurant", () => {
    const lead = { restaurant_type: "restaurant", tags: ["concept:dessert"], lead_analysis_json: { establishment_type: "bakery" } };
    assert.equal(matchesCategoryFilters(lead, ["restaurant"], []), true);
    assert.equal(matchesCategoryFilters(lead, ["cafe"], []), false);
  });
});
