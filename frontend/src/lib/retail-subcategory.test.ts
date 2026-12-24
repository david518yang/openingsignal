import assert from "node:assert/strict";
import test from "node:test";
import {
  matchesRetailFilter,
  operatorLabel,
  RETAIL_FILTER_GROUPS,
  retailSubcategory,
  retailSubcategoryLabel,
} from "@/lib/retail-subcategory";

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

test("gas, convenience, bottle shops and food markets share one Market group", () => {
  assert.deepEqual(
    RETAIL_FILTER_GROUPS.map((group) => group.title),
    ["Market", "General Retail", "Services & Other"]
  );
  const market = RETAIL_FILTER_GROUPS[0].options.map((option) => option.value);
  assert.deepEqual(market, [
    "gas_station",
    "convenience",
    "liquor",
    "international_grocery",
    "butcher_seafood",
    "candy",
    "produce",
    "specialty_food",
    "water_ice_store",
    "grocery",
  ]);
  // Pills use short labels; the lead tag keeps the full one.
  assert.equal(RETAIL_FILTER_GROUPS[0].options[0].label, "Gas station");
  assert.equal(retailSubcategoryLabel("gas_station"), "Gas station / truck stop");
});

test("every retail filter pill has an emoji", () => {
  for (const group of RETAIL_FILTER_GROUPS) {
    for (const option of group.options) assert.ok(option.emoji, `${option.value} has no emoji`);
  }
});

// Exact public classifier inputs from the 2026-11-19T05:39:22Z prod read.
// Full original row binding: visibility1195/prod-rows1189.json SHA256
// 7fec2e60d393d80ed70b484e74646646a36ab0698d6a0a88a80576ed68664e6a.
test("Article furniture stays hidden; unknown fine home-goods type stays visible", async () => {
  const { readFile } = await import("node:fs/promises");
  const rows = JSON.parse(await readFile(new URL("./__tests__/fixtures/retail-visibility1195.json", import.meta.url), "utf8"));
  assert.deepEqual(rows.map((row: { restaurant_name: string }) => row.restaurant_name), ["Article", "Nest Home & Co."]);
  assert.equal(retailSubcategory(rows[0]), "furniture");
  assert.equal(matchesRetailFilter(rows[0], []), false);
  assert.equal(matchesRetailFilter(rows[0], ["home_decor"]), false);
  // Preserve the exact original Nest row. A missing finer type is not furniture proof.
  assert.equal(retailSubcategory(rows[1]), "home_decor");
  assert.equal(matchesRetailFilter(rows[1], []), true);
  const homegoods = JSON.parse(await readFile(new URL("./__tests__/fixtures/retail-homegoods1205.json", import.meta.url), "utf8"));
  assert.equal(homegoods.restaurant_name, "Boll & Branch");
  assert.equal(retailSubcategory(homegoods), "home_decor");
  assert.equal(matchesRetailFilter(homegoods, []), true);
  assert.equal(matchesRetailFilter(lead("Home decor", { retail_category: "home_furniture" }), []), true);
  assert.equal(matchesRetailFilter(lead("Home decor"), ["home_decor"]), true);
});

test("clinics and classes remain visible while childcare and financial services stay excluded", () => {
  for (const label of ["Medical clinic", "Dental clinic", "Physical therapy", "Blood bank clinic", "Dance academy", "Martial arts studio"]) {
    assert.equal(matchesRetailFilter(lead(label), []), true, label);
  }

  for (const label of ["Childcare center", "Daycare", "Preschool", "Montessori", "Financial services", "Bank branch", "Credit union", "Mortgage office"]) {
    assert.equal(matchesRetailFilter(lead(label), []), false, label);
  }

  assert.equal(matchesRetailFilter(lead("", { retail_category: "financial_services" }), []), false);
  assert.equal(matchesRetailFilter(lead("Medical clinic"), ["medical"]), true);
  assert.equal(matchesRetailFilter(lead("Childcare center"), ["classes"]), false);
  assert.equal(matchesRetailFilter({ lead_kind: "food", restaurant_name: "Food Bank Cafe" }, []), true);
});

test("the analyzer's retail_subcategory wins over the keyword rules; unknown values fall back", () => {
  const boutiqueGym = { restaurant_name: "Fred Fitness", lead_analysis_json: { establishment_type_label: "Boutique Fitness Gym" } };
  assert.equal(retailSubcategory(boutiqueGym), "clothing"); // the keyword miss this fixes
  assert.equal(retailSubcategory({ ...boutiqueGym, retail_subcategory: "fitness" }), "fitness");
  assert.equal(
    retailSubcategory({ ...boutiqueGym, lead_analysis_json: { ...boutiqueGym.lead_analysis_json, retail_subcategory: "fitness" } }),
    "fitness",
  );
  assert.equal(retailSubcategory({ ...boutiqueGym, retail_subcategory: "financial" }), "financial");
  assert.equal(retailSubcategory({ ...boutiqueGym, retail_subcategory: "other" }), "other");
  assert.equal(retailSubcategory({ ...boutiqueGym, retail_subcategory: "boutique" }), "clothing");
  assert.equal(retailSubcategory({ ...boutiqueGym, retail_subcategory: null }), "clothing");
});

test("a hookah lounge is a visible retail kind; smoke and hookah supply shops stay hidden", () => {
  // David, 2026-12-02. Same cases as backend tests/test_hookah_retail_20261202.py.
  assert.equal(retailSubcategory(lead("Hookah lounge")), "hookah_lounge");
  assert.equal(retailSubcategory(lead("Shisha lounge")), "hookah_lounge");
  assert.equal(retailSubcategory({ restaurant_name: "Nile Hookah Lounge" }), "hookah_lounge");
  assert.equal(retailSubcategoryLabel("hookah_lounge"), "Hookah lounge");
  assert.equal(matchesRetailFilter(lead("Hookah lounge"), []), true);
  assert.equal(matchesRetailFilter(lead("Hookah lounge"), ["hookah_lounge"]), true);
  assert.equal(matchesRetailFilter(lead("Smoke shop / vape"), []), false);
  assert.equal(matchesRetailFilter(lead("Hookah supply shop"), []), false);
  assert.equal(matchesRetailFilter(lead("Shisha store"), []), false);
  const services = RETAIL_FILTER_GROUPS[2].options.map((option) => option.value);
  assert.ok(services.includes("hookah_lounge"));
});

test("the stored backend kind wins, including laundry and water/ice stores", () => {
  // 2026-12-18: these stored values fell back to the keyword rules before.
  const stored = (kind: string, label: string) =>
    retailSubcategory({ restaurant_name: "Test", retail_subcategory: kind, lead_analysis_json: { establishment_type_label: label } });

  assert.equal(stored("laundry_dry_cleaning", "Laundromat with snack bar"), "laundry_dry_cleaning");
  assert.equal(stored("water_ice_store", "Water refill shop"), "water_ice_store");
  assert.equal(stored("medical", "Adult daycare facility"), "medical");
  assert.equal(retailSubcategoryLabel("laundry_dry_cleaning"), "Laundry / dry cleaning");
  assert.equal(retailSubcategory(lead("Coin laundromat")), "laundry_dry_cleaning");
  assert.equal(retailSubcategory(lead("Purified water store")), "water_ice_store");
});

test("hotels, clubs and health centers from food-permit files have their own kinds", () => {
  // David, 2026-12-24. Same cases as backend tests/test_filing_vertical_routing_20261224.py.
  for (const [label, kind] of [
    ["Golf club", "sports_club"],
    ["Country club", "sports_club"],
    ["Golf course", "sports_club"],
    ["Hotel", "hotel"],
    ["Boutique hotel", "hotel"],
    ["Pet hotel", "pet"],
    ["Indoor golf", "recreation"],
    ["Golf simulator", "recreation"],
    ["Golf shop", "sporting"],
    ["Health center", "medical"],
  ]) {
    assert.equal(retailSubcategory(lead(label)), kind, label);
  }

  assert.equal(retailSubcategory({ restaurant_name: "Test", retail_subcategory: "sports_club" }), "sports_club");
  assert.equal(retailSubcategoryLabel("sports_club"), "Sports / members club");
  assert.equal(retailSubcategoryLabel("hotel"), "Hotel");
});
