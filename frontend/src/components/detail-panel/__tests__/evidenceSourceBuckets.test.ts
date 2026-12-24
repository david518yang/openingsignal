import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  aliasesForBucket,
  baseSource,
  coerceEvidenceDate,
  bucketForSource,
  collectBucketRecords,
  departmentLabelForSource,
  isInspectionVisit,
  lookupAliasRaw,
  lowercaseFieldIndex,
  portalLabel,
  isNonDisplaySource,
  strippedFieldKey,
  BUCKET_ROW_KEYS,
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
  ["dekalb_hansen_building_permits", "building_permit"],
  ["dekalb_hansen_building_fs", "building_permit"],
  ["atlanta_accela", "building_permit"],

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

  ["public_records", "government_record"],
  ["opening_confirmation", "health_permit"],
  ["sunbiz", "business_entity"],
  ["tx_tabc_license", "alcohol_license"],
  ["tx_tabc_pending", "alcohol_license"],
  ["tx_sales_tax", "business_license"],
  ["ga_healthspace_inspections", "health_permit"],
  ["building_permits", "building_permit"],
  ["abc_licenses", "alcohol_license"],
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

  test("referred-url ingest slugs are press, not a public-record leftover", () => {
    assert.equal(bucketForSource("web_article"), "press_media");
    assert.equal(bucketForSource("referred_url"), "press_media");
  });

  test("Hansen and Accela building portals title as Building Permit", () => {
    assert.equal(bucketForSource("dekalb_hansen_building_fs"), "building_permit");
    assert.equal(bucketForSource("dekalb_hansen_building_permits"), "building_permit");
    assert.equal(bucketForSource("atlanta_accela"), "building_permit");
    // Alcohol Accela still wins — `tabc` precedes the generic accela token.
    assert.equal(bucketForSource("tabc_accela_applications"), "alcohol_license");
  });

  test("HealthSpace and sales-tax portals land on official buckets", () => {
    assert.equal(bucketForSource("ga_healthspace_inspections"), "health_permit");
    assert.equal(bucketForSource("tx_sales_tax"), "business_license");
    assert.equal(bucketForSource("tx_tabc_license"), "alcohol_license");
    assert.equal(bucketForSource("tx_tabc_pending"), "alcohol_license");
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

  // Every `scc_*` source in staging on 2026-08-06 — all dated operator runs.
  test("every dated Santa Clara operator run stays hidden", () => {
    for (const source of [
      "scc_territory_triage_20260724",
      "scc_kill_retraction_20260728",
      "scc_false_kill_reversal_20260724",
      "scc_critical_status_fix_20260724",
      "scc_bucket_correction_20260728",
      "scc_press_source_restores_20260726",
      "scc_visible_quality_20260724",
      "scc_critical_status_fix_r3_20260724",
    ]) {
      assert.equal(isNonDisplaySource(source), true, `${source} must stay hidden`);
    }
  });

  test("a bare `scc_` prefix no longer hides all of Santa Clara County", () => {
    assert.equal(isNonDisplaySource("scc_food_plan_check"), false);
    assert.equal(isNonDisplaySource("scc_building_permits"), false);
  });

  // 486 staging rows. The probe describes whoever held the address BEFORE this
  // lead, so rendering it asserts something false about the business.
  test("the address-predecessor probe is not evidence about this lead", () => {
    assert.equal(isNonDisplaySource("serper_address_predecessor"), true);
  });

  test("What’s Opening source slugs stay off the detail-panel surface", () => {
    assert.equal(isNonDisplaySource("whatsopening"), true);
    assert.equal(isNonDisplaySource("whats_opening"), true);
    assert.equal(isNonDisplaySource("media_feed:whatsopening"), true);
    assert.equal(isNonDisplaySource("whatnow_press"), false);
    assert.equal(isNonDisplaySource("media_feed:whatnow_nashville"), false);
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

  test("a web_article feed names the article host", () => {
    assert.equal(
      portalLabel(
        "media_feed",
        { feed_source: "web_article" },
        "https://do317.com/indianapolis/x"
      ),
      "do317.com"
    );
  });

  test("never doubles the department noun", () => {
    assert.equal(portalLabel("easyreader_news"), "Easyreader Press");
  });

  test("Hansen feature-service tokens drop from the portal subtitle", () => {
    assert.equal(
      portalLabel("dekalb_hansen_building_fs"),
      "Dekalb Hansen Building Permit"
    );
    assert.equal(
      portalLabel("dekalb_hansen_building_permits"),
      "Dekalb Hansen Building Permit"
    );
    assert.equal(portalLabel("atlanta_accela"), "Atlanta Building Permit");
    assert.equal(portalLabel("tx_tabc_license"), "TX Liquor License");
    assert.equal(portalLabel("tx_tabc_pending"), "TX Liquor License");
    assert.equal(portalLabel("ga_healthspace_inspections"), "GA Health Department");
    assert.equal(portalLabel("tx_sales_tax"), "TX Sales Tax");
  });
});

describe("departmentLabelForSource", () => {
  test("Hansen and Accela chip as Building Permit, never Public Record", () => {
    assert.equal(departmentLabelForSource("dekalb_hansen_building_fs"), "Building Permit");
    assert.equal(departmentLabelForSource("dekalb_hansen_building_permits"), "Building Permit");
    assert.equal(departmentLabelForSource("atlanta_accela"), "Building Permit");
    assert.notEqual(departmentLabelForSource("dekalb_hansen_building_fs"), "Public Record");
  });

  test("TABC chips as Liquor License and sales tax as Sales Tax", () => {
    assert.equal(departmentLabelForSource("tx_tabc_license"), "Liquor License");
    assert.equal(departmentLabelForSource("tx_tabc_pending"), "Liquor License");
    assert.equal(departmentLabelForSource("tx_sales_tax"), "Sales Tax");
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

  // Silent H (58830f0a): the permit row of a place New York has not inspected yet.
  test("a register's placeholder for no day is no date", () => {
    assert.equal(coerceEvidenceDate("1900-01-01T00:00:00+00:00"), null);
    assert.equal(coerceEvidenceDate("1970-01-01"), null);
  });

  test("empty and non-date values return null", () => {
    assert.equal(coerceEvidenceDate(null), null);
    assert.equal(coerceEvidenceDate(""), null);
    assert.equal(coerceEvidenceDate({}), null);
  });
});

describe("ArcGIS issuedDateTime aliases", () => {
  test("issuedDateTime is reachable from issued_date after stripping", () => {
    const index = lowercaseFieldIndex({ issuedDateTime: 1781009510607 });
    const aliases = aliasesForBucket("building_permit");
    assert.equal(lookupAliasRaw(index, aliases.date), 1781009510607);
    const iso = coerceEvidenceDate(lookupAliasRaw(index, aliases.date));
    assert.ok(iso);
    assert.equal(iso.slice(0, 4), "2026");
  });

  test("a trailing DateTime stem matches the _date alias", () => {
    const index = lowercaseFieldIndex({ applicationDateTime: 1781009510607 });
    assert.equal(lookupAliasRaw(index, ["application_date"]), 1781009510607);
    assert.equal(lookupAliasRaw(index, ["applicationDateTime"]), 1781009510607);
  });

  test("an explicit issued_date still outranks issuedDateTime", () => {
    const index = lowercaseFieldIndex({
      issued_date: "2026-03-01",
      issuedDateTime: 1781009510607,
    });

    assert.equal(lookupAliasRaw(index, ["issued_date"]), "2026-03-01");
  });
});

describe("aliasesForBucket", () => {
  test("Colorado business filing uses entity fields rather than scraper status", () => {
    const fields = lowercaseFieldIndex({
      legal_name: "Honey Pig Cafe 4 LLC", entityid: "20261043564",
      entitystatus: "Good Standing", entityformdate: "2026-01-12", status: "success",
    });

    const aliases = aliasesForBucket("business_entity");
    assert.equal(lookupAliasRaw(fields, aliases.identifier), "20261043564");
    assert.equal(lookupAliasRaw(fields, aliases.status), "Good Standing");
    assert.equal(lookupAliasRaw(fields, aliases.date), "2026-01-12");
  });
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
  test("HealthSpace dates prefer issued_date, then the inspection, not a scrape stamp", () => {
    const aliases = aliasesForBucket("health_permit");
    assert.ok(aliases.date.includes("issued_date"));
    assert.ok(aliases.date.includes("last_inspection_date"));
    assert.ok(aliases.date.indexOf("issued_date") < aliases.date.indexOf("last_inspection_date"));
    assert.equal(aliases.date.includes("scraped_at"), false);
    assert.equal(aliases.date.includes("report_date"), false);
  });

  test("sales-tax dates prefer the permit issue date, not report_date or first sale", () => {
    const aliases = aliasesForBucket("business_license");
    assert.ok(aliases.date.includes("outlet_permit_issue_date"));
    assert.equal(aliases.date.includes("outlet_first_sales_date"), false);
    assert.equal(aliases.date.includes("first_sale_date"), false);
    assert.equal(aliases.date.includes("report_date"), false);
    assert.equal(aliases.date.includes("scraped_at"), false);
  });

  test("Muse plan check preserves the literal county status over lead lifecycle", () => {
    // Actual DEH2025-FFPP-020680 fields: the plan is in review; the lead is pre-open.
    const fields = lowercaseFieldIndex({
      permit_number: "DEH2025-FFPP-020680",
      status: "Plan In-Review",
      normalized_status: "pre_open",
    });

    const aliases = aliasesForBucket(bucketForSource("san_diego_county_dehq_food_plan_check"));
    assert.equal(lookupAliasRaw(fields, aliases.status), "Plan In-Review");
    assert.equal(lookupAliasRaw(lowercaseFieldIndex({ normalized_status: "pre_open" }), aliases.status), "pre_open");
    // The narrower display rule must not change generic lifecycle precedence.
    assert.equal(lookupAliasRaw(fields, aliasesForBucket("health_permit").status), "pre_open");
  });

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

  // `planning` publishes record_status on 101 prod rows ("Closed").
  test("an Accela record_status counts as a status", () => {
    assert.ok(aliasesForBucket("planning").status.includes("record_status"));
    assert.ok(aliasesForBucket("building_permit").status.includes("record_status"));
  });

  // `decision` is the pipeline's own verdict — 751 of 793 prod values are
  // "keep"/"kill"/"move_forward"/"admit_to_staging". It must never reach a
  // status chip a customer reads.
  test("the internal adjudication verdict is not a status", () => {
    for (const bucket of [
      "planning", "building_permit", "business_license", "press_media", "other",
    ] as EvidenceBucket[]) {
      assert.equal(
        aliasesForBucket(bucket).status.includes("decision"),
        false,
        `${bucket} must not read \`decision\` as a status`
      );
    }
  });

  test("planning leads with the outcome date, not the intake date", () => {
    const { date } = aliasesForBucket("planning");
    assert.equal(date[0], "decision_date");

    for (const field of ["close_date", "open_date", "hearing_date"]) {
      assert.ok(date.includes(field), `missing ${field}`);
    }

    assert.ok(
      date.indexOf("decision_date") < date.indexOf("application_date"),
      "the decision must outrank the application"
    );
  });

  // Real `planning` payload keys observed on prod.
  test("planning names the applicant, and a licence names the owner", () => {
    assert.ok(aliasesForBucket("planning").actor.includes("applicant"));
    assert.ok(aliasesForBucket("business_license").actor.includes("owner"));
    assert.ok(aliasesForBucket("business_entity").actor.includes("agent"));
  });

  // commercial_real_estate buckets to tenant_directory. 293 of 423 prod rows
  // carry no business name at all — the property is the only headline there is.
  test("a real-estate listing headlines the property when it has no name", () => {
    const { headline, date } = aliasesForBucket("tenant_directory");
    assert.ok(headline.includes("property"));
    assert.ok(headline.includes("address"));
    assert.ok(
      headline.indexOf("business_name") < headline.indexOf("address"),
      "a real business name must outrank the address"
    );
    assert.ok(date.includes("extracted_at"));
  });

  // The backend authors this line on 3,992 payloads and nothing rendered it.
  test("the authored opening signal leads every description list", () => {
    for (const bucket of [
      "other", "building_permit", "tenant_directory", "press_media", "social",
      "web_presence",
    ] as EvidenceBucket[]) {
      assert.equal(
        aliasesForBucket(bucket).description[0],
        "opening_signal",
        `${bucket} must read opening_signal first`
      );
    }
  });
});

/**
 * A verbatim `tn_abc_rlps_licenses` payload from `restaurant_evidence_prod`
 * (licence LBDWIO-DAV-2615861, collected 2026-05-13). Two things about it broke
 * rendering: every field is camelCase, and the portal repeats the licence once
 * per joined child row.
 */
const TN_ABC_PAYLOAD = {
  agency: "Alcohol Licensing",
  source: "tn_abc_rlps_licenses",
  source_key: "tn_rlps_license:LBDWIO-DAV-2615861",
  source_url: "https://rlpsmobile.abc.tn.gov/LicenseSearch/LicenseSearchIndex",
  jurisdiction: "nashville_davidson",
  license_rows: [
    {
      dba: null,
      city: "NASHVILLE",
      state: "TN",
      county: "DAVIDSON",
      address: "331 N  54TH AVE",
      issueDate: "2026-05-13T16:27:49.663",
      licenseType: "Liquor by the Drink",
      businessName: "ANTOINETTE'S WINE SOCIAL, LLC",
      effectiveDate: null,
      licenseNumber: "LBDWIO-DAV-2615861",
      licenseStatus: "Active",
      licenseSubType: "Wine Only",
      exipirationDate: "2027-05-13T00:00:00",
    },
    {
      dba: null,
      city: "NASHVILLE",
      state: "TN",
      county: "DAVIDSON",
      address: "331 N  54TH AVE",
      issueDate: "2026-05-13T16:27:49.663",
      licenseType: "Liquor by the Drink",
      businessName: "ANTOINETTE'S WINE SOCIAL, LLC",
      effectiveDate: null,
      licenseNumber: "LBDWIO-DAV-2615861",
      licenseStatus: "Active",
      licenseSubType: "Wine Only",
      exipirationDate: "2027-05-13T00:00:00",
    },
  ],
};

describe("strippedFieldKey", () => {
  test("casing and separators collapse to one key", () => {
    assert.equal(strippedFieldKey("Date_Issued"), "dateissued");
    assert.equal(strippedFieldKey("date_issued"), "dateissued");
    assert.equal(strippedFieldKey("issueDate"), "issuedate");
    assert.equal(strippedFieldKey("Permit__"), "permit");
  });
});

describe("lowercaseFieldIndex", () => {
  test("a camelCase portal field is reachable by its snake_case alias", () => {
    const index = lowercaseFieldIndex(TN_ABC_PAYLOAD.license_rows[0]);
    assert.equal(index.get("businessname"), "ANTOINETTE'S WINE SOCIAL, LLC");
    assert.equal(index.get("licensenumber"), "LBDWIO-DAV-2615861");
    assert.equal(index.get("issuedate"), "2026-05-13T16:27:49.663");
    assert.equal(index.get("licensestatus"), "Active");
  });

  test("an exact lowercase key still outranks the stripped form", () => {
    const index = lowercaseFieldIndex({
      issue_date: "2026-01-02",
      issueDate: "1999-01-01",
    });

    assert.equal(lookupAliasRaw(index, ["issue_date"]), "2026-01-02");
  });
});

describe("bucketed alias resolution over a real tn_abc payload", () => {
  const [record] = collectBucketRecords(TN_ABC_PAYLOAD);
  const aliases = aliasesForBucket(bucketForSource("tn_abc_rlps_licenses"));
  const index = lowercaseFieldIndex(record);

  test("the payload's license_rows are unwrapped into records", () => {
    assert.ok(record, "license_rows must produce a record");
    // Parent context rides along, so the card can still name the portal.
    assert.equal(record.jurisdiction, "nashville_davidson");
  });

  // Before the separator-insensitive index every one of these was null, so the
  // record failed the renderer's gate and 62 of 88 Nashville licences vanished.
  test("headline, identifier, status and date all resolve", () => {
    assert.equal(lookupAliasRaw(index, aliases.headline), "ANTOINETTE'S WINE SOCIAL, LLC");
    assert.equal(lookupAliasRaw(index, aliases.identifier), "LBDWIO-DAV-2615861");
    assert.equal(lookupAliasRaw(index, aliases.status), "Active");
    assert.equal(lookupAliasRaw(index, aliases.date), "2026-05-13T16:27:49.663");
    assert.equal(lookupAliasRaw(index, aliases.kind), "Liquor by the Drink");
  });

  test("the resolved date is renderable", () => {
    const iso = coerceEvidenceDate(lookupAliasRaw(index, aliases.date));
    assert.ok(iso);
    assert.equal(Number.isNaN(new Date(iso).getTime()), false);
  });

  test("the portal's repeated rows render identically, so they can be deduped", () => {
    const records = collectBucketRecords(TN_ABC_PAYLOAD);
    assert.equal(records.length, 2);
    assert.deepEqual(records[0], records[1]);
  });
});

describe("BUCKET_ROW_KEYS", () => {
  test("search results and fetched pages count as rows", () => {
    assert.ok(BUCKET_ROW_KEYS.includes("results"));
    assert.ok(BUCKET_ROW_KEYS.includes("pages"));
  });

  // near_matches are candidates a resolver already rejected as the WRONG
  // business. Promoting them would render another company's filing on this lead.
  test("rejected candidate lists are never promoted to rows", () => {
    for (const key of ["near_matches", "listings", "urls"]) {
      assert.equal(BUCKET_ROW_KEYS.includes(key), false, `${key} must not be a row key`);
    }

    const payload = {
      business_name: "Real Lead",
      near_matches: [{ business_name: "Someone Else Entirely" }],
    };

    const records = collectBucketRecords(payload);
    assert.equal(records.length, 1);
    assert.equal(records[0].business_name, "Real Lead");
  });

  test("a results array becomes one record per result", () => {
    const records = collectBucketRecords({
      source: "some_portal",
      results: [{ title: "First" }, { title: "Second" }],
    });

    assert.equal(records.length, 2);
    assert.equal(records[0].title, "First");
    assert.equal(records[0].source, "some_portal");
  });

  test("EnerGov plans[] unwraps into filing rows", () => {
    const records = collectBucketRecords({
      scraped_at: "2026-08-06T15:30:02Z",
      plans: [
        {
          case_number: "CUP-2026-0024",
          case_type: "Conditional Use Permit",
          apply_date: "2026-08-05",
        },
      ],
    });

    assert.equal(records.length, 1);
    assert.equal(records[0].case_number, "CUP-2026-0024");
    assert.equal(records[0].apply_date, "2026-08-05");
    assert.equal(records[0].plans, undefined);
  });
});

describe("commercial_real_estate payloads", () => {
  // Verbatim prod rows — the second carries no business name at all.
  test("a titled LoopNet listing keeps its title and dates itself", () => {
    const [record] = collectBucketRecords({
      url: "https://www.loopnet.com/Listing/2525-N-Elston-Ave-Chicago-IL/40443809/",
      title: "2525 N Elston Ave, Chicago, IL 60647 - Office/Retail for ...",
      snippet: "The Bucktown Office/Retail Property at 2525 N Elston Ave is currently available.",
      extracted_at: "2026-08-06T18:41:56.942902+00:00",
      freshness_state: "fresh",
    });

    const aliases = aliasesForBucket(bucketForSource("commercial_real_estate"));
    const index = lowercaseFieldIndex(record);
    assert.equal(
      lookupAliasRaw(index, aliases.headline),
      "2525 N Elston Ave, Chicago, IL 60647 - Office/Retail for ..."
    );
    assert.equal(
      lookupAliasRaw(index, aliases.date),
      "2026-08-06T18:41:56.942902+00:00"
    );
  });

  test("an untitled listing headlines the property instead of nothing", () => {
    const [record] = collectBucketRecords({
      property: "5077 N Lincoln Ave, Chicago, IL 60625",
      snippet: "Retail Property For Sale",
      _extracted_at: "2026-05-07T21:50:01.330128+00:00",
    });

    const aliases = aliasesForBucket(bucketForSource("commercial_real_estate"));
    const index = lowercaseFieldIndex(record);
    assert.equal(
      lookupAliasRaw(index, aliases.headline),
      "5077 N Lincoln Ave, Chicago, IL 60625"
    );
    // `_extracted_at` reaches the `extracted_at` alias via the stripped index.
    assert.equal(
      lookupAliasRaw(index, aliases.date),
      "2026-05-07T21:50:01.330128+00:00"
    );
  });
});

describe("health row", () => {
  // King County row 3b143791 on Sugar and Sweets Bakery (9e99e36f), which
  // already sold donuts in July. "Pre-opening" was our word, not the county's.
  test("shows the county's own inspection type, never our sentence", () => {
    const [record] = collectBucketRecords({
      opening_signal: "King County pre-opening educational inspection 2026-08-27",
      record: {
        inspection_type: "Educational Inspection",
        inspection_result: "Complete",
        inspection_date: "2026-08-27T00:00:00.000",
      },
    });

    const aliases = aliasesForBucket("health_permit");
    const index = lowercaseFieldIndex(record);
    assert.equal(lookupAliasRaw(index, aliases.kind), "Educational Inspection");
    assert.equal(lookupAliasRaw(index, aliases.description), null);
  });

  test("a permit that waits for its inspection is no visit", () => {
    assert.equal(isInspectionVisit("health_permit", "Educational Inspection"), true);
    assert.equal(
      isInspectionVisit("health_permit", "Pre-permit (Non-operational) / Pending Initial Inspection"),
      false
    );
  });
});

describe("opening_signal", () => {
  test("the authored summary is what a card describes itself with", () => {
    const [record] = collectBucketRecords({
      business_name: "Some Lead",
      opening_signal:
        "NYS SLA application received 2026-04-20; status: IntakeComplete; county: Nassau; Restaurant",
      description: "generic portal boilerplate",
    });

    const aliases = aliasesForBucket("alcohol_license");
    const index = lowercaseFieldIndex(record);
    assert.equal(
      lookupAliasRaw(index, aliases.description),
      "NYS SLA application received 2026-04-20; status: IntakeComplete; county: Nassau; Restaurant"
    );
  });
});
