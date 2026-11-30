import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import { EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { retailCategoryOf } from "../src/components/detail-panel/retailCategory";
import { getEvidenceSignals } from "../src/lib/lead-summary";
import { retailLicenseKind, retailLicenseTradingNote } from "../src/lib/retail-license";
import type { Restaurant } from "../src/lib/api";
import fixtureData from "../src/app/detail-panel-preview/retail-fixtures.json";

// Real retail_leads_prod payloads (hydrateRestaurantsByIds, isRetail).
const fixtures = new Map(
  (fixtureData.fixtures as Array<{ key: string; restaurant: unknown }>).map((f) => [
    f.key,
    f.restaurant as Restaurant,
  ])
);

const lead = (key: string) => {
  const row = fixtures.get(key);
  assert.ok(row, `fixture ${key} missing`);

  return row;
};

const timeline = (row: Restaurant) => renderToStaticMarkup(<RestaurantTimeline restaurant={row} />);
const feed = (row: Restaurant) => renderToStaticMarkup(<EvidenceFeed restaurant={row} />);

test("retail licence rolls get a named licence and agency", () => {
  assert.deepEqual(retailLicenseKind({ source_portal: "ca_dcc_license" }), {
    title: "Cannabis Retail License",
    agency: "CA Dept. of Cannabis Control",
  });
  assert.equal(
    retailLicenseKind({
      registry: "NY Office of Cannabis Management - Current OCM Licenses",
    })?.title,
    "Cannabis Dispensary License"
  );
  assert.equal(retailLicenseKind({ source_portal: "ca_bbc_establishment_license" })?.title, "Salon License");
  assert.equal(retailLicenseKind({ source_portal: "ny_dos_appearance_license" })?.agency, "NY Department of State");
  assert.deepEqual(
    retailLicenseKind({ source_portal: "tx_sales_tax", raw: { outlet_first_sales_date: "2026-11-10T00:00:00" } })?.note,
    { label: "First sales", date: "2026-11-10" }
  );
  assert.equal(retailLicenseKind({ source_portal: "tx_sales_tax", raw: {} })?.note, null);
  assert.equal(retailLicenseKind({ source_portal: "chicago_business_license" }), null);
  assert.equal(retailLicenseTradingNote({ operational_status: "Non-Operational" }), "Not yet trading");
  assert.equal(retailLicenseTradingNote({ operational_status: "Operational" }), "Trading");
  assert.equal(retailLicenseTradingNote({}), null);
});

test("timeline names the cannabis and salon licences on real leads", () => {
  assert.match(timeline(lead("3a7da799")), /Cannabis Dispensary License/);
  assert.match(timeline(lead("3a7da799")), /Not yet trading/);
  assert.match(timeline(lead("5e94641e")), /Cannabis Retail License/);
  assert.match(timeline(lead("578ff180")), /Salon License/);
  assert.match(timeline(lead("0c9a548b")), /Salon License/);
  assert.match(timeline(lead("84cde6d7")), /Sales Tax Permit/);
});

test("TDLR TABS build-out and dated government records reach the timeline", () => {
  assert.match(timeline(lead("d088478c")), /Build-out Registered/);
  const rx = timeline(lead("ab8a7b12"));
  assert.match(rx, /License Record/);
  assert.match(rx, /LA City business tax registration/);
});

test("Sources & details does not repeat a government record the timeline shows", () => {
  const html = feed(lead("ab8a7b12"));
  assert.doesNotMatch(html, /LA City business tax registration 0003568363/);
});

test("a licence shown on the entity card is not repeated as its own card", () => {
  const html = feed(lead("3a7da799"));
  const number = /OCM-[A-Z]+-\d{2}-\d+/.exec(JSON.stringify(lead("3a7da799").evidence))?.[0];
  assert.ok(number, "fixture lost its OCM licence number");
  assert.ok(html.split(number).length - 1 <= 1, `${number} rendered more than once`);
});

test("an empty CA SOS lookup does not light the SOS signal", () => {
  const base = { id: "t", restaurant_name: "Test Store", city: "Austin" } as Restaurant;
  assert.ok(!getEvidenceSignals({ ...base, evidence: { ca_sos: { found: false } } } as Restaurant).includes("SOS"));
  assert.ok(
    getEvidenceSignals({ ...base, evidence: { ca_sos: { entity_name: "TEST STORE LLC", status: "Active" } } } as Restaurant).includes("SOS")
  );
});

test("retail category maps analysis values to a short label", () => {
  const withCategory = (value: string) =>
    retailCategoryOf({ id: "t", lead_analysis_json: { retail_category: value } } as unknown as Restaurant);

  assert.equal(withCategory("grocery_market")?.label, "Grocery");
  assert.equal(withCategory("health_beauty")?.label, "Health & beauty");
  assert.equal(withCategory("other"), null);
  assert.equal(
    retailCategoryOf({ id: "t", retail_category: "pet" } as unknown as Restaurant)?.label,
    "Pet"
  );
});
