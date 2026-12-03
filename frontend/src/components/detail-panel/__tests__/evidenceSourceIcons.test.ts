import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  bucketForSource,
  departmentLabelForSource,
  portalLabel,
  type EvidenceBucket,
} from "@/components/detail-panel/evidenceSourceBuckets";

/**
 * Every evidence source on visible prod leads in 12 counties (2026-12-01),
 * plus the local-government lanes added since. Each must land in a department
 * bucket, so its card gets that department's icon and label instead of the
 * generic "Public Record" scroll.
 */
const SOURCE_BUCKETS: ReadonlyArray<readonly [string, EvidenceBucket]> = [
  ["web_research", "web_presence"],
  ["web_presence", "web_presence"],
  ["press_coverage:manual_overlay", "press_media"],
  ["press_coverage", "press_media"],
  ["google_maps", "web_presence"],
  ["instagram_analysis", "social"],
  ["media_feed", "press_media"],
  ["web_research:manual_overlay", "web_presence"],
  ["abc_licenses", "alcohol_license"],
  ["business_license", "business_license"],
  ["commercial_real_estate", "tenant_directory"],
  ["instagram_analysis:manual_overlay", "social"],
  ["health_inspection", "health_permit"],
  ["ca_sos", "business_entity"],
  ["google_maps_reviews_tenure", "web_presence"],
  ["building_permits", "building_permit"],
  ["government_record:manual_overlay", "government_record"],
  ["zoning", "planning"],
  ["pima_county_food_permits", "health_permit"],
  ["fbn_filing", "business_entity"],
  ["website_scrape", "web_presence"],
  ["delivery_menu", "web_presence"],
  ["yelp_listing", "web_presence"],
  ["web_research:platform_listing", "web_presence"],
  ["albuquerque_ehd_food_permits", "health_permit"],
  ["listing_snippet", "web_presence"],
  ["az_dllc_liquor_licenses_issued", "alcohol_license"],
  ["instagram_community_feed", "social"],
  ["sb_county_official", "government_record"],
  ["tucson_liquor_license_applications", "alcohol_license"],
  ["health_permit", "health_permit"],
  ["albuquerque_liquor_hearing_notices", "alcohol_license"],
  ["salt_lake_city_new_business_licenses", "business_license"],
  ["utah_dabs_liquor_licenses", "alcohol_license"],
  ["albuquerque_business_license_applications", "business_license"],
  ["serper_places", "web_presence"],
  ["serper_name_web", "web_presence"],
  ["job_postings", "web_presence"],
  ["pa_plcb_licenses", "alcohol_license"],
  ["web_research:manual_public_browser_20260925", "web_presence"],
  ["instagram_press_post", "press_media"],
  ["instagram_manual", "social"],
  ["az_dllc_liquor_license_applications", "alcohol_license"],
  ["pima_county_liquor_license_applications", "alcohol_license"],
  ["slc_accela_building_permits", "building_permit"],
  ["tavily", "web_presence"],
  ["seattle_business_license_tax_certificate", "business_license"],
  ["tiktok_profile", "social"],
  ["official_website", "web_presence"],
  ["pittsburgh_pli_permits", "building_permit"],
  // Local-government lanes not yet on a visible lead in the sample.
  ["monterey_eh_plan_check", "plan_check"],
  ["portland_liquor", "alcohol_license"],
  ["wslcb_licenses", "alcohol_license"],
  ["wslcb_applications", "alcohol_license"],
  ["olcc_licenses", "alcohol_license"],
  ["seattle_food_permits", "health_permit"],
  ["public_records", "government_record"],
  // Backend contracts/evidence_source_registry.v1.json public-eligible lanes
  // across MA, FL, CO, TX, Midwest, Southeast, and West markets.
  ["ma_abcc_on_premise_licenses", "alcohol_license"],
  ["ma_abcc_off_premise_licenses", "alcohol_license"],
  ["ma_ccc_retail_licenses", "business_license"],
  ["boston_food_establishment_licenses", "health_permit"],
  ["boston_common_victualler_licenses", "business_license"],
  ["cambridge_food_establishment_permits", "health_permit"],
  ["worcester_food_establishment_licenses", "health_permit"],
  ["worcester_business_certificates", "business_license"],
  ["newton_licensing_commission", "business_license"],
  ["somerville_licensing_commission", "business_license"],
  ["ma_municipal_licensing_agendas", "business_license"],
  ["ma_civicclerk_licensing_agendas", "business_license"],
  ["fl_abt_license_join", "alcohol_license"],
  ["miamidade_certificate_of_use", "business_license"],
  ["broward_local_business_tax_contacts", "business_license"],
  ["clearwater_business_tax", "business_license"],
  ["fort_lauderdale_aca", "building_permit"],
  ["mlcc_license_applications", "alcohol_license"],
  ["detroit_bseed_occupancy_certificates", "building_permit"],
  ["detroit_health_food_establishments", "health_permit"],
  ["columbus_public_health_food_licenses", "health_permit"],
  ["franklin_county_ph_food_licenses", "health_permit"],
  ["ga_dph_food_service_inspections", "health_permit"],
  ["atlanta_license_review_board", "alcohol_license"],
  ["nc_cdp_food_establishments", "health_permit"],
  ["wake_restaurant_permits", "health_permit"],
  ["mn_mda_retail_food_licenses", "health_permit"],
  ["saint_paul_legistar_licence_resolutions", "alcohol_license"],
  ["madison_alrc_new_licenses", "alcohol_license"],
  ["southern_indiana_atc_local_board", "alcohol_license"],
  ["stl_city_commercial_occupancy", "building_permit"],
  ["denver_exl_food_license_applications", "health_permit"],
  ["reno_council_privileged_licenses", "alcohol_license"],
  ["las_vegas_clv_license", "business_license"],
  ["ny_dos_appearance_license", "business_license"],
  ["la_city_business_tax", "business_license"],
  ["tx_fw_certificate_of_occupancy", "building_permit"],
  ["tx_sugar_land_occupancy", "building_permit"],
  ["tx_austin_site_plan", "planning"],
  ["tx_sa_preliminary_review", "plan_check"],
  ["tx_austin_food", "health_permit"],
  ["tx_franchise_tax_status", "business_license"],
  ["ca_bulk_sale_notice", "business_entity"],
  ["business_entity", "business_entity"],
  ["gov_record", "government_record"],
  ["achd_food_inspections_wprdc", "health_permit"],
  ["loopnet", "tenant_directory"],
  ["street_view", "web_presence"],
  ["osm", "web_presence"],
  ["brand_expansion", "web_presence"],
  ["ms_abc_legal_notice", "alcohol_license"],
  ["ms_agenda_land_use", "planning"],
  ["ms_msdh_food_plan_review", "plan_check"],
  ["il_suburb_council_liquor_items", "alcohol_license"],
];

describe("every known evidence source gets a department icon", () => {
  for (const [source, expected] of SOURCE_BUCKETS) {
    test(`${source} -> ${expected}`, () => {
      assert.equal(bucketForSource(source), expected);
      assert.notEqual(departmentLabelForSource(source), "Public Record");
    });
  }

  test("a truly unknown source still falls back to Public Record", () => {
    assert.equal(bucketForSource("some_portal_we_have_not_seen"), "other");
    assert.equal(departmentLabelForSource("some_portal_we_have_not_seen"), "Public Record");
  });
});

describe("agency names read as acronyms on the portal link", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["az_dllc_liquor_licenses_issued", "AZ DLLC Alcohol License"],
    ["pa_plcb_licenses", "PA PLCB Alcohol License"],
    ["wslcb_licenses", "WSLCB Alcohol License"],
    ["utah_dabs_liquor_licenses", "Utah DABS Alcohol License"],
    ["pittsburgh_pli_permits", "Pittsburgh PLI Building Permit"],
    ["slc_accela_building_permits", "SLC Building Permit"],
    ["tucson_liquor_license_applications", "Tucson Alcohol License"],
    ["pima_county_food_permits", "Pima County Health Department"],
    ["government_record:manual_overlay", "Government Record"],
    ["gov_record", "Government Record"],
    ["business_entity", "Business Registry"],
    ["boston_food_establishment_licenses", "Boston Health Department"],
    ["worcester_business_certificates", "Worcester Business License"],
    ["ma_abcc_on_premise_licenses", "MA ABCC On Premise Alcohol License"],
    ["mlcc_license_applications", "MLCC Alcohol License"],
    ["franklin_county_ph_food_licenses", "Franklin County Health Department"],
    ["fort_lauderdale_aca", "Fort Lauderdale Building Permit"],
  ];

  for (const [source, expected] of cases) {
    test(`${source} -> ${expected}`, () => {
      assert.equal(portalLabel(source, null), expected);
    });
  }
});
