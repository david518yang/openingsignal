import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import type { Restaurant } from "../src/lib/api";
import { existsSync } from "node:fs";
import { allAgencyIconPaths, brandForSource } from "../src/lib/evidence-brands";

const render = (row: unknown) =>
  renderToStaticMarkup(<RestaurantTimeline restaurant={row as Restaurant} />);

// Real CA ABC rows carry no `state`; the lead's state decides the mark.
const caPending = {
  status: "PENDING",
  file_number: "00678235",
  license_type: "41 - On-Sale Beer & Wine restaurant (Type 41)",
  applied_date: "09-APR-2026",
};

test("CA ABC application and CA SOS filing show their agency marks", () => {
  const html = render({
    id: "t1",
    name: "Test",
    state: "CA",
    evidence: {
      abc_licenses: { licenses: [caPending] },
      ca_sos: { initial_filing_date: "2026-03-02", status: "Active" },
    },
  });

  assert.match(html, /Alcohol Application Filed/);
  assert.match(html, /Business Filed/);
  assert.match(html, /src="\/icons\/caabc.png"/);
  assert.match(html, /src="\/icons\/california-sos-seal.png"/);
});

test("an out-of-state alcohol record keeps the generic glyph", () => {
  const html = render({
    id: "t2",
    name: "Test",
    state: "NY",
    evidence: { abc_licenses: { licenses: [caPending] } },
  });

  assert.match(html, /Alcohol Application Filed/);
  assert.doesNotMatch(html, /caabc\.png/);
});

test("LA City planning case shows the city seal", () => {
  const html = render({
    id: "t3",
    name: "Test",
    state: "CA",
    evidence: {
      la_city_planning_case: { case_number: "ZA-2026-1234-CUB", signal_date: "2026-02-01" },
    },
  });

  assert.match(html, /src="\/icons\/city-of-los-angeles-seal.webp"/);
});

test("generic sources resolve their department from the record's portal", () => {
  const cases: Array<[string, Record<string, unknown>, string | null, string]> = [
    ["abc_licenses", { source_portal: "ny_state_sla_pending_licenses" }, null, "/icons/agencies/ny-seal.png"],
    ["business_license", { source_portal: "sf_registered_business_locations" }, null, "/icons/agencies/sf-seal.png"],
    ["building_permits", { source_portal: "ladbs" }, null, "/icons/city-of-los-angeles-seal.webp"],
    ["health_plan_check", { portal: "fl_state_dbpr_plan_review" }, null, "/icons/agencies/fl-seal.png"],
    ["san_mateo_county_ehs_food_plan_check", { source_portal: "cpra_san_mateo_county_ehs_food_plan_check" }, null, "/icons/agencies/san-mateo-county.png"],
    ["tx_sales_tax", {}, null, "/icons/agencies/tx-seal.png"],
    ["tx_tabc_pending", {}, null, "/icons/agencies/tabc.png"],
    ["abc_licenses", {}, "FL", "/icons/agencies/fl-seal.png"],
    ["abc_licenses", {}, "CA", "/icons/caabc.png"],
  ];

  for (const [source, record, leadState, icon] of cases) {
    assert.equal(brandForSource(source, null, record, leadState)?.iconSrc, icon, `${source} ${JSON.stringify(record)}`);
  }

  // A county or city with no free icon keeps the glyph.
  assert.equal(brandForSource("maricopa_county_food_permits", null, {}), null);
  assert.equal(brandForSource("abc_licenses", null, {}, "GA"), null);
});

test("every mapped agency icon ships in public/", () => {
  for (const icon of allAgencyIconPaths()) {
    assert.ok(existsSync(new URL(`../public${icon}`, import.meta.url)), icon);
  }
});
