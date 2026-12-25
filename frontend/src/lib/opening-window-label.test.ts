import assert from "node:assert/strict";
import test from "node:test";
import type { Restaurant } from "./api";
import {
  getRestaurantOpeningDateCandidate,
  getRestaurantOpeningPill,
  isRestaurantOpeningWithinDays,
} from "./opening-estimate";
import { openingWindowLabel, openingWindowStartLabel, wholeYearOf } from "./opening-window-label";
import { formatPinOpeningDate } from "./timing-presentation";

const DAY = new Date("2026-12-24T12:00:00Z");

function lead(start: string, end: string): Restaurant {
  // SAFETY: a fixture with the fields that the window code reads.
  return {
    id: "fixture",
    restaurant_name: "Cafe",
    operational_status: "pre_open",
    opening_estimate_json: { primary_basis: "permit-based", estimate_range_start: start, estimate_range_end: end },
  } as Restaurant;
}

// Both forms are stored: be1adede keeps months, other leads keep days.
for (const [start, end] of [["2027-01", "2027-12"], ["2027-01-01", "2027-12-31"]] as const) {
  test(`${start} to ${end} reads as the year, not as January`, () => {
    assert.equal(wholeYearOf(start, end), "2027");
    assert.equal(openingWindowLabel(start, end), "2027");
    assert.equal(openingWindowStartLabel(start, end), "2027");
    assert.equal(formatPinOpeningDate(lead(start, end)), "2027");
    assert.equal(getRestaurantOpeningPill(lead(start, end)).tooltip, "Estimated opening window: 2027.");
  });

  test(`${start} to ${end} is no opening in the next 7, 30 or 60 days`, () => {
    for (const days of [7, 30, 60]) assert.equal(isRestaurantOpeningWithinDays(lead(start, end), days, DAY), false);
    // In the middle of the year the source still names no month.
    assert.equal(isRestaurantOpeningWithinDays(lead(start, end), 60, new Date("2027-07-01T12:00:00Z")), false);
    assert.equal(isRestaurantOpeningWithinDays(lead(start, end), 60, new Date("2027-11-20T12:00:00Z")), true);
  });

  test(`${start} to ${end} sorts after a lead with a month in that year`, () => {
    assert.equal(getRestaurantOpeningDateCandidate(lead(start, end)), "2027-12-31");
  });
}

test("other windows keep their print, their filter and their place", () => {
  assert.equal(openingWindowLabel("2027-01-01", "2027-03-31"), "Jan 2027 - Mar 2027");
  assert.equal(openingWindowLabel("2027-01-01", "2027-01-31"), "Jan 2027");
  assert.equal(openingWindowLabel("2026-12-01", "2027-02-28", " – "), "Dec 2026 – Feb 2027");
  assert.equal(openingWindowLabel("2027-01-01", "2027-11-30"), "Jan 2027 - Nov 2027");
  assert.equal(openingWindowLabel("2026-01-01", "2027-12-31"), "Jan 2026 - Dec 2027");
  assert.equal(openingWindowLabel("2027-06", null), "Jun 2027");
  assert.equal(openingWindowLabel(null, null), null);
  assert.equal(openingWindowLabel("soon", null), null);
  assert.equal(openingWindowStartLabel("2027-01-01", "2027-03-31"), "Jan 2027");
  assert.equal(openingWindowStartLabel(null, null), "");
  assert.equal(isRestaurantOpeningWithinDays(lead("2027-01", "2027-03"), 30, DAY), true);
  assert.equal(getRestaurantOpeningDateCandidate(lead("2027-01", "2027-03")), "2027-01-01");
});
