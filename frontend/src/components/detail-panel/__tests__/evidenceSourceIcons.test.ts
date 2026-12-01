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
  ];

  for (const [source, expected] of cases) {
    test(`${source} -> ${expected}`, () => {
      assert.equal(portalLabel(source, null), expected);
    });
  }
});
