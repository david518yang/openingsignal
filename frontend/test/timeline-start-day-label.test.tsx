import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import type { Restaurant } from "../src/lib/api";

const render = (row: Partial<Restaurant>) =>
  renderToStaticMarkup(
    // SAFETY: the timeline reads only the fields each case names.
    <RestaurantTimeline restaurant={row as Restaurant} />
  );

const count = (html: string, text: string) => html.split(text).length - 1;

// The state's opening inspection, in the shape the Florida extract stores it.
const floridaInspection = {
  status: "Inspection Completed - No Further Action",
  portal: "fl_state_dbpr_opening_inspection",
  record_type: "opening_inspection",
  record_subtype: "Food-Licensing Inspection",
  event_date: "2026-07-10",
  signal_date: "2026-07-10",
  source_event_date: "2026-07-10",
  permit_or_license_number: "3919574",
};

const lead = {
  id: "start-day",
  name: "Test",
  state: "FL",
  location_start_date: "2026-07-10T00:00:00+00:00",
};

test("an inspection day is called an inspection, once, and never a registration", () => {
  const html = render({ ...lead, evidence: { opening_confirmation: floridaInspection } });

  assert.match(html, /Health inspection/);
  assert.doesNotMatch(html, /Health permit/);
  assert.doesNotMatch(html, /Registered Location Start|Business registration;/);
  assert.equal(count(html, "Jul 10, 2026"), 1);
});

test("an inspection-based day without its record on the card still says inspection", () => {
  const html = render({
    ...lead,
    operational_status: "newly_operational",
    evidence: {},
    opening_estimate_json: {
      estimate_range_start: null,
      estimate_range_end: null,
      opening_date: "2026-07-10",
      confidence: "high",
      primary_basis: "inspection-based",
      reasoning: "",
      risk_factors: [],
      already_open: true,
    },
  });

  assert.match(html, /Health inspection/);
  assert.match(html, /Jul 10, 2026/);
  assert.doesNotMatch(html, /Registered Location Start/);
});

test("a day with no registration record is not called a registration", () => {
  const html = render({
    ...lead,
    evidence: {
      opening_confirmation: {
        ...floridaInspection,
        event_date: "2026-08-01",
        signal_date: "2026-08-01",
        source_event_date: "2026-08-01",
      },
    },
  });

  assert.match(html, /Start date on file/);
  assert.match(html, /Not a confirmed opening/);
  assert.match(html, /Jul 10, 2026/);
  assert.match(html, /Aug 1, 2026/);
  assert.doesNotMatch(html, /Registered Location Start/);
});

test("a day that a business registration carries keeps the registration label", () => {
  const html = render({
    ...lead,
    state: "CA",
    evidence: { business_license: { license_number: "1", location_start_date: "2026-07-10T00:00:00.000" } },
  });

  assert.match(html, /Registered Location Start/);
});

test("a health permit that is no inspection keeps its name", () => {
  const html = render({
    ...lead,
    location_start_date: undefined,
    evidence: {
      health_permit: {
        ...floridaInspection,
        portal: "building_department",
        status: "20",
        record_type: "food_service_license",
        record_subtype: null,
      },
    },
  });

  assert.match(html, /Health permit/);
  assert.doesNotMatch(html, /Health inspection/);
});

test("the source list calls an inspection an inspection and a licence a health permit", () => {
  const titles = (record: Partial<typeof floridaInspection>) =>
    // SAFETY: the feed reads only the fields each case names.
    buildEvidenceFeed({ ...lead, evidence: { opening_confirmation: { ...floridaInspection, ...record } } } as unknown as Restaurant)
      .map((card) => renderToStaticMarkup(<>{card.render()}</>))
      .join("");

  assert.match(titles({}), /Health inspection/i);
  assert.doesNotMatch(titles({}), /Health permit/i);
  const licence = titles({ record_type: "food_service_license", record_subtype: "Food Service License", status: "20" });
  assert.match(licence, /Health permit/i);
  assert.doesNotMatch(licence, /Health inspection/i);
});
