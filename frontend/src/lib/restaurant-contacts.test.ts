import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  formatContactProvenance,
  formatPhoneProvenance,
  humanizeContactSourceLabel,
  isPipelineSourceSlug,
  isSyntheticWebCheckSource,
} from "@/lib/restaurant-contacts";

describe("isSyntheticWebCheckSource", () => {
  test("matches dated web_check run tags", () => {
    assert.equal(isSyntheticWebCheckSource("web_check_20260823"), true);
    assert.equal(isSyntheticWebCheckSource("Web check 20260823"), true);
    assert.equal(isSyntheticWebCheckSource("web_check"), true);
  });

  test("leaves real sources alone", () => {
    assert.equal(isSyntheticWebCheckSource("web_presence"), false);
    assert.equal(isSyntheticWebCheckSource("saltgrass.com"), false);
    assert.equal(isSyntheticWebCheckSource("google_maps"), false);
  });
});

describe("humanizeContactSourceLabel", () => {
  test("does not turn web_check_20260823 into Web check 20260823", () => {
    assert.equal(humanizeContactSourceLabel("web_check_20260823"), null);
    assert.equal(humanizeContactSourceLabel("Web check 20260823"), null);
  });

  test("keeps a host-like source as the hostname", () => {
    assert.equal(humanizeContactSourceLabel("saltgrass.com"), "saltgrass.com");
    assert.equal(humanizeContactSourceLabel("www.saltgrass.com"), "saltgrass.com");
  });

  test("still humanizes ordinary pipeline identifiers", () => {
    assert.equal(humanizeContactSourceLabel("google_maps"), "Google maps");
  });

  test("does not title-case discovery slugs like atlanta_metro_preopen_sources_v1", () => {
    assert.equal(isPipelineSourceSlug("atlanta_metro_preopen_sources_v1"), true);
    assert.equal(humanizeContactSourceLabel("atlanta_metro_preopen_sources_v1"), null);
    assert.equal(
      formatContactProvenance({ source: "atlanta_metro_preopen_sources_v1" }),
      null
    );
    assert.equal(
      formatPhoneProvenance({
        number: "404-555-0199",
        source: "atlanta_metro_preopen_sources_v1",
      }),
      null
    );
  });
});

describe("formatPhoneProvenance", () => {
  test("prefers the source_url host over a web_check_* token", () => {
    assert.equal(
      formatPhoneProvenance({
        number: "317-555-0100",
        source: "web_check_20260823",
        source_url: "https://www.saltgrass.com/locations/indianapolis/?utm_source=os",
      }),
      "saltgrass.com"
    );
  });

  test("uses a host-like source when there is no URL", () => {
    assert.equal(
      formatPhoneProvenance({
        number: "317-555-0100",
        source: "saltgrass.com",
      }),
      "saltgrass.com"
    );
  });

  test("does not display the synthetic token when nothing better exists", () => {
    assert.equal(
      formatPhoneProvenance({
        number: "317-555-0100",
        source: "web_check_20260823",
        source_title: "web_check_20260823",
      }),
      null
    );
  });

  test("keeps named portals when that is the real source", () => {
    assert.equal(
      formatPhoneProvenance({
        number: "323-555-0100",
        source: "google_maps",
      }),
      "Google Maps"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "404-555-0100",
        source: "dekalb_hansen_building_fs",
      }),
      "DeKalb County Hansen"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "404-555-0101",
        source: "dekalb_hansen_building_permits",
      }),
      "DeKalb County Hansen"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "404-555-0102",
        source: "atlanta_accela",
      }),
      "Atlanta Accela"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "214-555-0103",
        source: "tabc_accela_applications",
      }),
      "TABC"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "404-555-0104",
        source: "ga_healthspace_inspections",
      }),
      "HealthSpace"
    );
    assert.equal(
      formatPhoneProvenance({
        number: "512-555-0105",
        source: "tx_sales_tax",
      }),
      "Sales tax permit"
    );
  });
});

describe("formatContactProvenance for emails", () => {
  test("prefers the page host over a web_check title", () => {
    assert.equal(
      formatContactProvenance({
        source: "web_check_20260823",
        source_title: "web_check_20260823",
        source_url: "https://ibj.com/contact",
      }),
      "ibj.com"
    );
  });
});
