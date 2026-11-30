import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  FALLBACK_EVIDENCE_THEME,
  getEvidenceTheme,
} from "@/components/detail-panel/evidenceThemes";
import { bucketForSource } from "@/components/detail-panel/evidenceSourceBuckets";

/**
 * Source names pulled from prod on 2026-08-04 -- every one of these is attached
 * to at least one display-eligible lead, with the lead count alongside. None of
 * them had a hand-written entry in `evidenceThemes`, so each rendered with the
 * anonymous grey fallback while its department sat right there in the bucket
 * classifier.
 *
 * The first two are the sharpest: the hand-written keys are `abc_license` and
 * `building_permit`, singular, while the sources are plural.
 */
const UNTHEMED_SOURCES_ON_VISIBLE_LEADS: ReadonlyArray<readonly [string, number]> = [
  ["abc_licenses", 1422],
  ["building_permits", 696],
  ["zoning", 615],
  ["commercial_real_estate", 336],
  ["health_plan_check", 146],
  ["san_diego_county_dehq_food_plan_check", 121],
  ["google_maps_reviews_tenure", 118],
  ["delivery_menu", 105],
  ["planning", 87],
  ["substack", 85],
  ["serper_name_web", 68],
  ["la_county_dph_food_plan_check", 56],
  ["serper_places", 48],
  ["website_scrape", 47],
  ["apify_instagram_v1", 40],
  // NOTE: osm_newly_added is deliberately absent. It has 65 visible leads but
  // sits in NON_DISPLAY_SOURCES, so it is filtered out before a card is ever
  // built -- its theme is irrelevant.
  ["ventura_county_ehd_food_plan_check", 33],
  ["tn_abc_rlps_licenses", 30],
  ["irvine_business_license", 27],
];

describe("evidence theme resolution", () => {
  test("sources with no hand-written theme still get their department colour", () => {
    for (const [source, leads] of UNTHEMED_SOURCES_ON_VISIBLE_LEADS) {
      const theme = getEvidenceTheme(source);
      assert.notDeepEqual(
        theme,
        FALLBACK_EVIDENCE_THEME,
        `${source} (${leads} visible leads) fell through to the grey fallback; ` +
          `bucketForSource says "${bucketForSource(source)}"`,
      );
    }
  });

  test("generic bucket card types resolve, not just raw source names", () => {
    // buildBucketedCard emits `type: "bucket:<bucket>"`. No such key exists in
    // evidenceThemes, so before this every generically-bucketed card was grey.
    for (const bucket of [
      "plan_check",
      "alcohol_license",
      "health_permit",
      "building_permit",
      "planning",
      "business_license",
      "business_entity",
      "economic_program",
      "tenant_directory",
      "press_media",
      "social",
      "web_presence",
    ]) {
      const theme = getEvidenceTheme(`bucket:${bucket}`);
      assert.notDeepEqual(
        theme,
        FALLBACK_EVIDENCE_THEME,
        `bucket:${bucket} rendered with the grey fallback`,
      );
    }
  });

  test("a bucket-themed card matches the hand-written card for the same department", () => {
    // Otherwise the same department renders two different colours depending on
    // whether someone happened to hand-write that exact source name.
    //
    // Compares the parts that carry department identity -- the left accent bar
    // and the icon colours -- not the `surface` gradient string. Hand-written
    // entries vary the background opacity between /35 and /40, which is
    // imperceptible, and pinning it here would break this test on any future
    // cosmetic tweak to a single entry.
    const identity = (type: string) => {
      const { accent, iconBg, iconColor } = getEvidenceTheme(type);

      return { accent, iconBg, iconColor };
    };

    assert.deepEqual(identity("abc_licenses"), identity("abc_license"));
    assert.deepEqual(identity("building_permits"), identity("building_permit"));
    assert.deepEqual(identity("bucket:business_entity"), identity("ca_sos"));
  });

  test("hand-written per-source themes still win over the bucket default", () => {
    // google_maps and web_research are both web_presence, but keep their own
    // distinct hand-picked colours.
    assert.notDeepEqual(getEvidenceTheme("google_maps"), getEvidenceTheme("web_research"));
  });

  test("an unrecognised source is grey rather than throwing", () => {
    assert.deepEqual(
      getEvidenceTheme("some_source_invented_next_quarter"),
      FALLBACK_EVIDENCE_THEME,
    );
  });
});
