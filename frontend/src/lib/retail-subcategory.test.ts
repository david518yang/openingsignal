import assert from "node:assert/strict";
import test from "node:test";
import { matchesRetailFilter, operatorLabel, retailSubcategory } from "@/lib/retail-subcategory";

// Labels copied from retail_leads_prod, 2026-11-18.
const lead = (label: string, extra: Record<string, unknown> = {}) => ({
  lead_kind: "retail",
  restaurant_name: "Test",
  lead_analysis_json: { establishment_type_label: label, ...extra },
});

test("the earliest kind in the label wins, and fuel beats convenience", () => {
  assert.equal(retailSubcategory(lead("Liquor store / convenience market")), "liquor");
  assert.equal(retailSubcategory(lead("Convenience store with off-sale beer and wine")), "convenience");
  assert.equal(retailSubcategory(lead("Convenience store / gasoline station")), "gas_station");
  assert.equal(retailSubcategory(lead("Latino grocery market and deli")), "international_grocery");
  assert.equal(retailSubcategory(lead("Licensed cannabis dispensary", { retail_category: "home_furniture" })), "cannabis");
  assert.equal(retailSubcategory(lead("Barbershop")), "salon_spa");
  assert.equal(retailSubcategory(lead("", { retail_category: "grocery_market" })), "grocery");
  // Every lead lands in one category.
  assert.equal(retailSubcategory(lead("Unspecified retail storefront")), "other");
});

test("hidden kinds drop from the retail feed; a selection keeps only its subcategories", () => {
  assert.equal(matchesRetailFilter(lead("Smoke shop / vape"), []), false);
  assert.equal(matchesRetailFilter(lead("Furniture showroom"), []), false);
  assert.equal(matchesRetailFilter(lead("Cannabis dispensary"), []), true);
  assert.equal(matchesRetailFilter(lead("Cannabis dispensary"), ["liquor"]), false);
  assert.equal(matchesRetailFilter(lead("Cannabis dispensary"), ["cannabis"]), true);
  assert.equal(matchesRetailFilter(lead("Off-sale liquor store"), ["liquor"]), true);
  // A food-feed lead is never hidden and drops only when a retail pill is on.
  assert.equal(matchesRetailFilter({ lead_kind: "food", restaurant_name: "Smoke BBQ" }, []), true);
  assert.equal(matchesRetailFilter({ lead_kind: "food", restaurant_name: "Smoke BBQ" }, ["liquor"]), false);
});

test("operator tag reads the supported operator profile", () => {
  const profile = { operator_scale: "regional_chain", ownership_model: "unknown", basis: "brand_registry" };
  assert.equal(operatorLabel({ lead_analysis_json: { operator_profile: profile } }), "Chain");
  assert.equal(operatorLabel({ lead_analysis_json: {} }), null);
});
