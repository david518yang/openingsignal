import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { sourceLabel } from "@/components/detail-panel/sourceUrls";

/**
 * Every source below was counted in restaurant_evidence_prod on 2026-08-18,
 * joined to the 75 customer-visible leads in the 11 South Bay ZIP codes one
 * paying rep subscribes to. None of them carried an `agency` stamp, so each
 * one fell to `sourceLabel`'s default arm and rendered its own scraper slug
 * with the underscores swapped for spaces.
 *
 * The counts are the number of rendered evidence cards carrying that label:
 * 169 in one territory, 9,997 rows over 5,982 leads across all of prod.
 *
 * These assertions pin the label a rep actually reads. A new scraper that
 * lands tomorrow gets a sane label from `portalLabel` with no change here —
 * which is the point of deleting the slug default.
 */
describe("sourceLabel never renders a scraper slug", () => {
  const NEVER_JARGON: Array<[string, number]> = [
    ["health_plan_check", 50],
    ["serper_name_web", 7],
    ["serper_places", 3],
    ["website_scrape", 2],
    ["apify_instagram_v1", 1],
    ["osm_newly_added", 1],
    ["tavily", 1],
    ["press_coverage:scc_operator_20260726", 1],
    ["google_maps:scc_overlay_20260724", 1],
    ["yelp_listing:scc_operator_20260726", 1],
  ];

  for (const [source, cards] of NEVER_JARGON) {
    test(`${source} (${cards} cards) reads as English`, () => {
      const label = sourceLabel(source, null);

      assert.ok(label.length > 0, "a label is always produced");
      assert.doesNotMatch(label, /_/, "no snake_case survives");
      assert.doesNotMatch(label, /:/, "no run-tag suffix survives");
      assert.doesNotMatch(label, /\d{8}|\d{4}[_-]\d{2}[_-]\d{2}/, "no stamped date");
      assert.doesNotMatch(
        label,
        /serper|tavily|apify|firecrawl|brightdata|zenrows|scrape/i,
        "the vendor we bought the fetch from is not the source"
      );
    });
  }

  test("a county plan check names the county and the department", () => {
    assert.equal(
      sourceLabel("santa_clara_county_deh_food_plan_check", null),
      "Santa Clara County Food Plan Check"
    );
  });

  test("an agency stamp still wins outright", () => {
    assert.equal(
      sourceLabel("health_plan_check", { agency: "Santa Clara County DEH" }),
      "Santa Clara County DEH"
    );
  });

  test("a real outlet variant is still the outlet", () => {
    assert.equal(sourceLabel("media_feed:whatnow_nashville", null), "Whatnow Nashville");
  });

  test("a referred-url web_article row names the article host", () => {
    assert.equal(
      sourceLabel(
        "media_feed",
        {
          feed_source: "web_article",
          article_url: "https://do317.com/indianapolis/new-spot/?utm_source=share",
        },
        "https://do317.com/indianapolis/new-spot/?utm_source=share"
      ),
      "do317.com"
    );
    assert.equal(
      sourceLabel("media_feed", { feed_source: "referred_url", url: "https://www.ibj.com/articles/x" }),
      "ibj.com"
    );
  });

  test("publisher is used when publication is empty", () => {
    assert.equal(
      sourceLabel(
        "press_coverage",
        { publisher: "WISH-TV", url: "https://www.wishtv.com/news/x" },
        "https://www.wishtv.com/news/x"
      ),
      "WISH-TV"
    );
    assert.equal(
      sourceLabel(
        "media_feed",
        { publisher: "WISH-TV", url: "https://www.wishtv.com/news/x" },
        "https://www.wishtv.com/news/x"
      ),
      "WISH-TV"
    );
  });

  test("a generic publisher on press_coverage names the host", () => {
    assert.equal(
      sourceLabel(
        "press_coverage",
        { publisher: "press_coverage", url: "https://www.wishtv.com/news/x" },
        "https://www.wishtv.com/news/x"
      ),
      "wishtv.com"
    );
  });

  test("an internal run tag falls back to the base source", () => {
    // Rendered "press coverage:scc operator 20260726" before this fix.
    assert.equal(
      sourceLabel("press_coverage:scc_operator_20260726", null),
      sourceLabel("press_coverage", null)
    );
  });

  test("the link's own host outranks the lane that fetched it", () => {
    // A Serper-fetched row pointing at Yelp is Yelp, not "serper name web".
    assert.equal(
      sourceLabel("serper_name_web", null, "https://www.yelp.com/biz/playback-coffee-san-jose-2"),
      "Yelp"
    );
    assert.equal(
      sourceLabel("commercial_real_estate", null, "https://www.yelp.com/biz/dojo-sushi"),
      "Yelp"
    );
  });

  test("the hand-written arms still win over the derived label", () => {
    assert.equal(sourceLabel("abc_licenses", null), "Alcohol Licensing");
    assert.equal(
      sourceLabel("abc_licenses", {
        source_portal: "indiana_atc_local_board",
        permit_code: "RR2943552",
        hearing_period: "2026-04-01",
      }),
      "Indiana ATC"
    );
    assert.equal(sourceLabel("ca_sos", null), "CA Secretary of State");
    assert.equal(sourceLabel("web_research", null), "Web Search");
  });
});
