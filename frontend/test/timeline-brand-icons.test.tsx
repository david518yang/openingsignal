import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import type { Restaurant } from "../src/lib/api";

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
