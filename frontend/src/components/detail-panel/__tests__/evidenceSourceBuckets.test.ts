import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  aliasesForBucket,
  baseSource,
  coerceEvidenceDate,
  bucketForSource,
  portalLabel,
  isNonDisplaySource,
  type EvidenceBucket,
} from "@/components/detail-panel/evidenceSourceBuckets";

/**
 * Real `restaurant_evidence_prod.source` strings observed on customer-visible
 * leads on 2026-07-29, with the bucket each must land in. These are the
 * jurisdiction-specific sources that previously rendered nothing — if a rule
 * change reclassifies one, that is a customer-visible regression.
 */
const PROD_SOURCE_BUCKETS: ReadonlyArray<[string, EvidenceBucket]> = [
  // Food plan check — the strongest pre-open signal we collect.
  ["health_plan_check", "plan_check"],
  ["la_county_dph_food_plan_check", "plan_check"],
  ["san_diego_county_dehq_food_plan_check", "plan_check"],
  ["ventura_county_ehd_food_plan_check", "plan_check"],
  ["sonoma_county_eh_food_plan_review", "plan_check"],
  ["san_mateo_county_ehs_food_plan_check", "plan_check"],

  // Alcohol, across three states' portals.
  ["tn_abc_rlps_licenses", "alcohol_license"],
  ["tabc_accela_applications", "alcohol_license"],
  ["nashville_beer_permit_locations", "alcohol_license"],
  ["nashville_beer_board_minutes", "alcohol_license"],

  // Building permits.
  ["irvine_building_permit", "building_permit"],
  ["orange_city_building_permit", "building_permit"],
  ["newport_beach_building_permits", "building_permit"],
  ["nashville_building_permits_issued", "building_permit"],
  ["nashville_building_permit_applications", "building_permit"],
  ["nashville_trade_permits", "building_permit"],

  // Planning / entitlement.
  ["chula_vista_planning", "planning"],
  ["irvine_discretionary", "planning"],
  ["planning_sign_permits", "planning"],

  // Business licenses — HdL, PrimeWeb and one-off city portals.
  ["dalycity_hdl", "business_license"],
  ["agoura_hills_hdl", "business_license"],
  ["fullerton_primeweb", "business_license"],
  ["bellflower_primeweb", "business_license"],
  ["santa_monica_bizlic", "business_license"],
  ["irvine_business_license", "business_license"],
  ["city_new_business_list", "business_license"],

  ["official_grant_award", "economic_program"],
  ["commercial_real_estate", "tenant_directory"],
  ["irvine_company_retail_directory", "tenant_directory"],
  ["west_harbor_directory", "tenant_directory"],
  ["retail_tenant_directory", "tenant_directory"],

  ["substack", "press_media"],
  ["easyreader_news", "press_media"],
  ["media_feed:nashville_guru_coming_soon", "press_media"],
  ["press_coverage:eastside_rag", "press_media"],

  ["apify_instagram_v1", "social"],
  ["instagram_brightdata", "social"],

  ["serper_name_web", "web_presence"],
  ["serper_places", "web_presence"],
  ["website_scrape", "web_presence"],
  ["official_website_firecrawl", "web_presence"],
  ["delivery_menu", "web_presence"],
  ["tavily", "web_presence"],

  ["public_records", "other"],
];

describe("bucketForSource", () => {
  for (const [source, expected] of PROD_SOURCE_BUCKETS) {
    test(`${source} -> ${expected}`, () => {
      assert.equal(bucketForSource(source), expected);
    });
  }

  test("an unrecognised source still buckets instead of throwing", () => {
    assert.equal(bucketForSource("some_city_portal_we_have_not_seen"), "other");
  });

  test("a `:variant` suffix does not change the bucket", () => {
    assert.equal(
      bucketForSource("media_feed:whatnow_nashville"),
      bucketForSource("media_feed")
    );
  });
});

describe("baseSource", () => {
  test("strips the variant suffix", () => {
    assert.equal(baseSource("media_feed:whatnow_nashville"), "media_feed");
  });
  test("lowercases and trims", () => {
    assert.equal(baseSource("  Health_Plan_Check "), "health_plan_check");
  });
});

describe("isNonDisplaySource", () => {
  test("suppresses pipeline telemetry", () => {
    assert.equal(isNonDisplaySource("zoning"), true);
    assert.equal(isNonDisplaySource("google_maps_reviews_tenure"), true);
    assert.equal(isNonDisplaySource("osm_newly_added"), true);
  });
  test("suppresses operator research overlays", () => {
    assert.equal(isNonDisplaySource("web_research_nathalia_20260623_v3"), true);
    assert.equal(isNonDisplaySource("scc_territory_triage_20260724"), true);
  });
  test("leaves real public evidence alone", () => {
    assert.equal(isNonDisplaySource("health_plan_check"), false);
    assert.equal(isNonDisplaySource("nashville_building_permits_issued"), false);
  });
});

describe("portalLabel", () => {
  test("names the jurisdiction and lets the bucket supply the department", () => {
    assert.equal(
      portalLabel("san_diego_county_dehq_food_plan_check"),
      "San Diego County Food Plan Check"
    );
    assert.equal(
      portalLabel("nashville_building_permits_issued"),
      "Nashville Building Permit"
    );
    assert.equal(portalLabel("fullerton_primeweb"), "Fullerton Business License");
  });

  test("keeps known acronyms uppercase", () => {
    assert.equal(portalLabel("la_county_dph_food_plan_check"), "LA County Food Plan Check");
  });

  test("prefers an agency named in the payload", () => {
    assert.equal(
      portalLabel("chula_vista_planning", { agency: "Chula Vista Development Services" }),
      "Chula Vista Development Services Planning"
    );
  });

  test("an agency that already names the department is not doubled", () => {
    assert.equal(
      portalLabel("burbank_planning", { agency: "Burbank Planning" }),
      "Burbank Planning"
    );
    assert.equal(
      portalLabel("health_plan_check", { jurisdiction: "Sacramento" }),
      "Sacramento Food Plan Check"
    );
  });

  test("a media variant names the outlet", () => {
    assert.equal(portalLabel("media_feed:whatnow_nashville"), "Whatnow Nashville");
  });

  test("never doubles the department noun", () => {
    assert.equal(portalLabel("easyreader_news"), "Easyreader Press");
  });
});

describe("coerceEvidenceDate", () => {
  test("ArcGIS epoch milliseconds become a parseable date", () => {
    // Real `Date_Issued` from nashville_trade_permits.
    const iso = coerceEvidenceDate(1781009510607);
    assert.ok(iso);
    assert.equal(Number.isNaN(new Date(iso).getTime()), false);
    assert.equal(iso.slice(0, 4), "2026");
  });

  test("epoch seconds are rejected — they collide with permit numbers", () => {
    assert.equal(coerceEvidenceDate(1781009510), null);
  });

  test("an ISO string passes through untouched", () => {
    assert.equal(
      coerceEvidenceDate("2026-01-30T00:00:00.000"),
      "2026-01-30T00:00:00.000"
    );
  });

  test("a permit number is not mistaken for a timestamp", () => {
    assert.equal(coerceEvidenceDate(2026050750), null);
    assert.equal(coerceEvidenceDate(1478), null);
  });

  test("empty and non-date values return null", () => {
    assert.equal(coerceEvidenceDate(null), null);
    assert.equal(coerceEvidenceDate(""), null);
    assert.equal(coerceEvidenceDate({}), null);
  });
});

describe("aliasesForBucket", () => {
  test("plan check prefers the approval date over intake", () => {
    const aliases = aliasesForBucket("plan_check");
    assert.equal(aliases.date[0], "date_plan_approved");
    assert.ok(aliases.date.indexOf("approval_date") < aliases.date.indexOf("received_date"));
  });

  test("every bucket inherits the shared identifier aliases", () => {
    for (const bucket of ["plan_check", "social", "other"] as EvidenceBucket[]) {
      assert.ok(aliasesForBucket(bucket).identifier.includes("record_id"));
    }
  });

  // Chicago Socrata payload fields (4ijn-s7e5 inspections, r5kz-chrr licences).
  test("health cards headline the DBA and surface the inspection result", () => {
    const aliases = aliasesForBucket("health_permit");
    assert.ok(aliases.headline.includes("dba_name"));
    assert.ok(aliases.status.includes("results"));
    assert.ok(
      aliases.status.indexOf("status") < aliases.status.indexOf("results"),
      "a real status field must outrank the inspection result"
    );
  });

  test("business licence cards prefer the DBA over the legal entity", () => {
    const aliases = aliasesForBucket("business_license");
    assert.ok(
      aliases.headline.indexOf("doing_business_as_name") <
        aliases.headline.indexOf("legal_name")
    );
  });

  test("business licence dates read Chicago's issued/application fields", () => {
    const aliases = aliasesForBucket("business_license");
    for (const field of ["date_issued", "license_start_date", "application_created_date"]) {
      assert.ok(aliases.date.includes(field), `missing ${field}`);
    }
    assert.ok(
      aliases.date.indexOf("date_issued") < aliases.date.indexOf("application_created_date"),
      "issuance must outrank application intake"
    );
  });
});
