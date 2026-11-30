import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  bucketForRecord,
  bucketForSource,
  evidenceTrustTier,
  hostOfUrl,
  platformForUrl,
  portalLabel,
  BUCKET_LABEL,
} from "@/components/detail-panel/evidenceSourceBuckets";

/**
 * David 2026-08-11. Dojo Sushi (17401 Ventura Blvd, Encino) showed a card
 * titled "Leasing Directory", sub-labelled "Commercial Real Estate Leasing
 * Directory", whose link was `yelp.com/biz/encino-courtyard-encino`.
 *
 * The evidence row is real:
 *   source:   "commercial_real_estate"
 *   raw_data: { link: "https://www.yelp.com/biz/encino-courtyard-encino",
 *               title: "Encino Courtyard" }
 *
 * The lane genuinely is commercial-real-estate; the page it found is a Yelp
 * listing for the shopping centre. Bucketing on the lane name told the reader
 * the fact came from a leasing directory and then sent them to Yelp.
 */
const DOJO_RECORD = {
  link: "https://www.yelp.com/biz/encino-courtyard-encino",
  title: "Encino Courtyard",
};

describe("the Dojo Sushi card", () => {
  test("a Yelp link is labelled Yelp, not a leasing directory", () => {
    assert.equal(portalLabel("commercial_real_estate", DOJO_RECORD, DOJO_RECORD.link), "Yelp");
  });

  test("and it no longer renders in the leasing bucket", () => {
    assert.equal(bucketForSource("commercial_real_estate"), "tenant_directory");
    assert.equal(bucketForRecord("commercial_real_estate", DOJO_RECORD.link), "web_presence");
    assert.equal(BUCKET_LABEL[bucketForRecord("commercial_real_estate", DOJO_RECORD.link)], "Web Presence");
  });
});

describe("hostOfUrl", () => {
  test("strips scheme, www, port, path and credentials", () => {
    assert.equal(hostOfUrl("https://www.yelp.com/biz/encino-courtyard-encino"), "yelp.com");
    assert.equal(hostOfUrl("http://m.facebook.com/thespotencino/"), "facebook.com");
    assert.equal(hostOfUrl("https://maps.apple.com:443/place?place-id=X"), "maps.apple.com");
    assert.equal(hostOfUrl("yelp.com/biz/x"), "yelp.com");
  });

  test("is empty for junk rather than throwing", () => {
    assert.equal(hostOfUrl(null), "");
    assert.equal(hostOfUrl(""), "");
    assert.equal(hostOfUrl(undefined), "");
  });
});

describe("platformForUrl", () => {
  const named: ReadonlyArray<[string, string]> = [
    ["https://www.yelp.com/biz/x", "Yelp"],
    ["https://www.instagram.com/reel/DaCKQMUhrVW/", "Instagram"],
    ["https://www.facebook.com/thespotencino/", "Facebook"],
    ["https://maps.apple.com/place?place-id=X", "Apple Maps"],
    ["https://www.google.com/maps/?cid=6921274654202064307", "Google Maps"],
    ["https://www.mapquest.com/us/california/x", "MapQuest"],
    ["https://www.bbb.org/us/ca/san-buenaventura/category/ice-cream", "Better Business Bureau"],
    ["https://www.doordash.com/store/x", "DoorDash"],
    ["https://www.bizapedia.com/ca/x-inc.html", "Bizapedia"],
  ];

  for (const [url, label] of named) {
    test(`names ${label}`, () => {
      assert.equal(platformForUrl(url)?.label, label);
    });
  }

  test("does not claim hosts it cannot name", () => {
    for (const url of [
      "https://planning.lacity.gov/dcpapi/cases/x",
      "https://whatnow.com/los-angeles/restaurants/dojo-sushi-eyeing-location-in-encino/",
      "https://www.mikanbakery.com/",
      "https://services.sccgov.org/FacilityInspection/Home/ShowDetail/PR0301491",
    ]) {
      assert.equal(platformForUrl(url), null, url);
    }
  });
});

describe("bucketForRecord", () => {
  test("a real leasing marketplace keeps the leasing bucket", () => {
    assert.equal(
      bucketForRecord("commercial_real_estate", "https://www.loopnet.com/Listing/17401-Ventura-Blvd/"),
      "tenant_directory"
    );
    assert.equal(portalLabel("commercial_real_estate", null, "https://www.crexi.com/x"), "Crexi");
  });

  test("an Instagram link on a press lane reads as social", () => {
    assert.equal(bucketForSource("press_coverage"), "press_media");
    assert.equal(
      bucketForRecord("press_coverage", "https://www.instagram.com/p/DZID9bolKsB/"),
      "social"
    );
  });

  test("government portals and first-party sites are untouched", () => {
    const unchanged: ReadonlyArray<[string, string]> = [
      ["la_county_dph_food_plan_check", "https://publichealth.lacounty.gov/x"],
      ["building_permits", "https://services.sccgov.org/x"],
      ["media_feed:whatnow_la", "https://whatnow.com/los-angeles/x"],
      ["web_presence", "https://www.mikanbakery.com/"],
    ];

    for (const [source, url] of unchanged) {
      assert.equal(bucketForRecord(source, url), bucketForSource(source), source);
    }
  });

  test("no URL falls back to the lane", () => {
    assert.equal(bucketForRecord("commercial_real_estate"), "tenant_directory");
    assert.equal(bucketForRecord("abc_licenses", null), "alcohol_license");
  });
});

describe("trust tier follows the link, not the lane", () => {
  /**
   * Measured on customer-visible prod leads 2026-08-11: 12 `sd_deh_permit` rows
   * linked to Uber Eats / Grubhub / DoorDash and 8 `building_permits` /
   * `health_inspection` rows linked to Yelp — every one badged "official",
   * the government-filing tier.
   */
  test("a permit lane pointing at a delivery app is not a government filing", () => {
    assert.equal(evidenceTrustTier("sd_deh_permit"), "official");
    assert.equal(
      evidenceTrustTier("sd_deh_permit", "https://www.ubereats.com/store/x"),
      "derived"
    );
    assert.equal(
      evidenceTrustTier("building_permits", "https://www.yelp.com/biz/x"),
      "derived"
    );
  });

  test("a real permit portal keeps the official tier", () => {
    assert.equal(
      evidenceTrustTier("sd_deh_permit", "https://www.sandiegocounty.gov/deh/x"),
      "official"
    );
    assert.equal(evidenceTrustTier("building_permits", null), "official");
    assert.equal(evidenceTrustTier("la_county_dph_food_plan_check"), "official");
  });

  test("press linking to a social post drops from corroborated to derived", () => {
    assert.equal(evidenceTrustTier("press_coverage"), "corroborated");
    assert.equal(
      evidenceTrustTier("press_coverage", "https://www.instagram.com/p/DZID9bolKsB/"),
      "derived"
    );
  });
});

describe("portalLabel keeps its existing behaviour without a platform link", () => {
  test("derives the jurisdiction and department as before", () => {
    assert.equal(
      portalLabel("san_diego_county_dehq_food_plan_check"),
      "San Diego County Food Plan Check"
    );
    assert.equal(portalLabel("media_feed:whatnow_nashville"), "Whatnow Nashville");
  });

  test("a referred-url web_article row names the host, not WEB article", () => {
    assert.equal(
      portalLabel(
        "media_feed",
        { feed_source: "web_article", article_url: "https://do317.com/indianapolis/x" },
        "https://do317.com/indianapolis/x"
      ),
      "do317.com"
    );
    assert.equal(
      portalLabel(
        "press_coverage",
        { feed_source: "referred_url" },
        "https://www.6amcity.com/indianapolis/x?utm_source=share"
      ),
      "6amcity.com"
    );
  });

  test("publisher is the press_coverage alias of publication", () => {
    assert.equal(
      portalLabel(
        "press_coverage",
        { publisher: "WISH-TV" },
        "https://www.wishtv.com/news/indianapolis/x"
      ),
      "WISH-TV"
    );
  });

  test("a generic publisher on press_coverage names the host, not Press", () => {
    assert.equal(
      portalLabel(
        "press_coverage",
        { publisher: "press_coverage" },
        "https://www.wishtv.com/news/indianapolis/x"
      ),
      "wishtv.com"
    );
  });
});
