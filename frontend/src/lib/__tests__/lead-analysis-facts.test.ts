import { test, describe } from "node:test";
import assert from "node:assert/strict";

import type { LeadAnalysisJson, OpeningEstimateJson, Restaurant } from "@/lib/api";
import { cleanFactValue, getLeadAnalysisFacts } from "@/lib/lead-analysis-facts";

function lead(
  analysis: Partial<LeadAnalysisJson> = {},
  estimate: Partial<OpeningEstimateJson> = {}
): Restaurant {
  return {
    id: "test-lead",
    restaurant_name: "Test Kitchen",
    city: "San Jose",
    lead_analysis_json: analysis as LeadAnalysisJson,
    opening_estimate_json: estimate as OpeningEstimateJson,
  };
}

function valueFor(facts: ReturnType<typeof getLeadAnalysisFacts>, label: string) {
  return facts.find((fact) => fact.label === label)?.value ?? null;
}

describe("cleanFactValue", () => {
  test("drops every casing of unknown the analyzer has written", () => {
    for (const value of ["unknown", "Unknown", "UNKNOWN", "unclear", "n/a", "TBD", "other"]) {
      assert.equal(cleanFactValue(value), null, value);
    }
  });

  test("drops absence claims", () => {
    // Rule: a card never argues against the lead we chose to show.
    for (const value of [
      "No prior business found at this address",
      "None identified",
      "no current business found at this address",
      "Not found",
    ]) {
      assert.equal(cleanFactValue(value), null, value);
    }
  });

  test("humanizes lowercase enum values but leaves written labels alone", () => {
    assert.equal(cleanFactValue("full_bar"), "Full Bar");
    assert.equal(cleanFactValue("beer_wine"), "Beer Wine");
    assert.equal(cleanFactValue("Small Chain"), "Small Chain");
    assert.equal(cleanFactValue("Independent operator"), "Independent operator");
  });

  test("drops free-text that belongs in the brief, not a field", () => {
    assert.equal(
      cleanFactValue(
        "Owner Joey Acromwell has run two other restaurants in the county over the past decade and is financing this one himself"
      ),
      null
    );
  });
});

describe("getLeadAnalysisFacts", () => {
  test("surfaces the fields the panel used to discard", () => {
    const facts = getLeadAnalysisFacts(
      lead(
        {
          establishment_type_label: "Full service restaurant",
          scale_scope_label: "Small chain",
          investment_level: "significant",
          operator_experience: "veteran",
          alcohol_program: "full_bar",
          alcohol_detail: "Type 47 on application, filed March 2026",
        },
        { primary_basis: "permit-based" }
      )
    );

    assert.equal(valueFor(facts, "Format"), "Full service restaurant");
    assert.equal(valueFor(facts, "Scale"), "Small chain");
    assert.equal(valueFor(facts, "Investment"), "Significant");
    assert.equal(valueFor(facts, "Operator"), "Veteran");
    assert.equal(valueFor(facts, "Alcohol"), "Full Bar");
    assert.equal(valueFor(facts, "Timing based on"), "Permit / plan-review estimate");
    assert.equal(
      facts.find((fact) => fact.label === "Alcohol")?.detail,
      "Type 47 on application, filed March 2026"
    );
  });

  test("an all-unknown analysis renders nothing rather than a wall of Unknown", () => {
    const facts = getLeadAnalysisFacts(
      lead({
        establishment_type_label: "unknown",
        scale_scope_label: "Unknown",
        investment_level: "unknown",
        operator_experience: "unknown",
        prior_location_use: "No prior tenant identified at this address",
        alcohol_program: "none",
      })
    );

    assert.deepEqual(facts, []);
  });

  test("triage codes in notable_flags never reach a card", () => {
    const facts = getLeadAnalysisFacts(
      lead({
        notable_flags: [
          "DEAD:insufficient_public_proof",
          "REVIEW:camouflaged_entity",
          "some_future_triage_code",
          "VALID:brand_expansion",
        ],
      })
    );

    assert.deepEqual(
      facts.map((fact) => fact.value),
      ["Existing operator expanding"]
    );
    const rendered = JSON.stringify(facts);
    assert.ok(!/DEAD|REVIEW|_/i.test(rendered.replace(/"detail"[^"]*"[^"]*"/g, "")));
  });

  test("entitlement cases render their status and interpretation", () => {
    const facts = getLeadAnalysisFacts(
      lead({
        entitlement_cases: [
          { case_type: "CUB", status: "approved", interpretation: "Alcohol use permitted." },
        ],
      })
    );

    const entitlement = facts.find((fact) => fact.label === "CUB case");
    assert.equal(entitlement?.value, "Approved");
    assert.equal(entitlement?.detail, "Alcohol use permitted.");
  });

  test("an empty analysis is safe", () => {
    assert.deepEqual(getLeadAnalysisFacts({ id: "x" } as Restaurant), []);
  });
});

describe("concept and scale axes", () => {
  test("every spelling of the brand-expansion flag renders once", () => {
    const facts = getLeadAnalysisFacts(
      lead({ notable_flags: ["brand_expansion", "VALID:brand_expansion", "valid:brand_expansion"] })
    );

    const signals = facts.filter((fact) => fact.label === "Signal");
    assert.equal(signals.length, 1);
    assert.equal(signals[0].value, "Existing operator expanding");
  });

  test("cuisine comes from the concept axis, humanized, with its basis", () => {
    const facts = getLeadAnalysisFacts(
      lead({ concept: { cuisine: ["mexican", "seafood"], concepts: [], basis: "maps_category", confidence: "high" } })
    );

    assert.equal(valueFor(facts, "Cuisine"), "Mexican, Seafood");
    assert.match(facts.find((f) => f.label === "Cuisine")?.detail ?? "", /Google Maps/);
    assert.equal(valueFor(getLeadAnalysisFacts(lead({ concept: { cuisine: [], concepts: ["coffee"], basis: "name", confidence: "medium" } })), "Cuisine"), null);
  });

  test("a deterministic operator profile replaces the free-text scale label", () => {
    const facts = getLeadAnalysisFacts(
      lead({
        scale_scope_label: "Independent",
        operator_profile: {
          operator_scale: "second_location",
          ownership_model: "independent",
          expansion_kind: "brand_expansion",
          basis: "name_ordinal",
          confidence: "medium",
          evidence: ["ordinal 2 in 'MOMTY'S GRILL II CORP.'"],
        },
      })
    );

    // The entity ordinal supports another location, not its ownership model.
    assert.equal(valueFor(facts, "Scale"), "Second location");
    assert.equal(facts.filter((f) => f.label === "Scale").length, 1);
  });

  test("verified franchise ownership is shown when brand footprint is unknown", () => {
    const facts = getLeadAnalysisFacts(lead({
      scale_scope_label: "Independent",
      operator_profile: { operator_scale: "unknown", ownership_model: "franchisee", expansion_kind: "franchise_expansion", confidence: "high", basis: "source_evidence", evidence: ["https://example.com/opening: franchise owner Jane"] },
    }));

    assert.equal(valueFor(facts, "Scale"), "Franchisee");
  });

  test("an LLM-only profile leaves the analyst label in place", () => {
    const facts = getLeadAnalysisFacts(
      lead({
        scale_scope_label: "Independent operator",
        operator_profile: { operator_scale: "first_location", ownership_model: "independent", expansion_kind: "new_brand", basis: "llm", confidence: "low" },
      })
    );

    assert.equal(valueFor(facts, "Scale"), "Independent operator");
  });
});
