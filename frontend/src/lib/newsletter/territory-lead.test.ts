import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  NEWSLETTER_PICK_FLOOR,
  classifyScale,
  computeLatestActivityAt,
  extractOfficialFacts,
  isNewsletterEligible,
  officialLicenseSummary,
  scoreNewsletterPick,
  cutoffMs,
  isAfterCutoff,
  zipMatchesTerritory,
} from "./territory-lead";

describe("isNewsletterEligible", () => {
  it("drops dead/review/non_restaurant/not_actionable and ineligible display", () => {
    assert.equal(isNewsletterEligible({ leadStatus: "review" }), false);
    assert.equal(isNewsletterEligible({ leadStatus: "dead" }), false);
    assert.equal(isNewsletterEligible({ leadStatus: "non_restaurant" }), false);
    assert.equal(isNewsletterEligible({ leadStatus: "not_actionable" }), false);
    assert.equal(isNewsletterEligible({ displayEligible: false }), false);
    assert.equal(
      isNewsletterEligible({ leadStatus: "pre_open", displayEligible: true }),
      true
    );
  });

  it("does not widen eligibility just because a lead is Review-parked", () => {
    assert.equal(
      isNewsletterEligible({ leadStatus: "Review", displayEligible: true }),
      false
    );
  });
});

describe("scoreNewsletterPick", () => {
  it("keeps the floor at 50 and excludes chains, sent, and open leads", () => {
    const pick = scoreNewsletterPick({
      operationalStatus: "pre_open",
      previouslySent: false,
      scaleClass: "independent",
      restaurantName: "Last Sip Café",
      hasOfficialFiling: true,
    });
    assert.equal(pick.smartPick, true);
    assert.ok(pick.total >= NEWSLETTER_PICK_FLOOR);

    assert.equal(
      scoreNewsletterPick({
        operationalStatus: "pre_open",
        previouslySent: false,
        scaleClass: "chain",
        restaurantName: "Starbucks Coffee #8617",
        hasOfficialFiling: true,
      }).smartPick,
      false
    );
    assert.equal(
      scoreNewsletterPick({
        operationalStatus: "pre_open",
        previouslySent: true,
        scaleClass: "independent",
        hasOfficialFiling: true,
      }).smartPick,
      false
    );
    assert.equal(
      scoreNewsletterPick({
        operationalStatus: "newly_operational",
        previouslySent: false,
        scaleClass: "independent",
        hasOfficialFiling: true,
      }).smartPick,
      false
    );
  });
});

describe("classifyScale", () => {
  it("does not change Instagram matching — only name/scope", () => {
    assert.equal(classifyScale({ restaurantName: "Chipotle" }), "chain");
    assert.equal(
      classifyScale({ restaurantName: "Saint Coffee", scaleScope: "multi_location_expansion" }),
      "local_expansion"
    );
  });
});

describe("computeLatestActivityAt", () => {
  it("is the max of restaurant clocks and evidence collection times", () => {
    assert.equal(
      computeLatestActivityAt({
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-02-01T00:00:00Z",
        signalsUpdatedAt: "2026-03-01T00:00:00Z",
        analysisGeneratedAt: "2026-04-01T00:00:00Z",
        evidenceTimes: ["2026-08-15T12:00:00Z", null],
      }),
      "2026-08-15T12:00:00Z"
    );
  });
});

describe("extractOfficialFacts", () => {
  it("prefers issued/filed/renewed dates and labels the kind", () => {
    const facts = extractOfficialFacts([
      {
        source: "abc_licenses",
        raw_data: {
          licenses: [
            {
              license_type: "47",
              file_number: "00681337",
              status_date: "20-AUG-2026",
            },
          ],
        },
      },
      {
        source: "media_feed",
        raw_data: { published_at: "2026-08-30" },
      },
    ]);
    assert.equal(facts[0]?.kind, "abc");
    assert.ok(facts[0]?.date);
    const summary = officialLicenseSummary(facts);
    assert.equal(summary.officialLicenseLabel, "ABC");
    assert.ok(summary.officialLicenseAt);
  });

  it("ignores ABC report_date as a license date", () => {
    const facts = extractOfficialFacts([
      {
        source: "abc_licenses",
        raw_data: { report_date: "2026-08-31", licenses: [{ license_type: "47" }] },
      },
    ]);
    assert.equal(facts[0]?.date, undefined);
  });
});

describe("recent cutoff", () => {
  it("uses last-newsletter time when present, else 14 days", () => {
    const now = Date.parse("2026-08-31T00:00:00Z");
    assert.equal(
      cutoffMs("2026-08-20T00:00:00Z", now),
      Date.parse("2026-08-20T00:00:00Z")
    );
    assert.equal(cutoffMs(null, now), now - 14 * 24 * 60 * 60 * 1000);
    assert.equal(isAfterCutoff("2026-08-25T00:00:00Z", cutoffMs(null, now)), true);
    assert.equal(isAfterCutoff("2026-08-01T00:00:00Z", cutoffMs(null, now)), false);
  });
});

describe("zipMatchesTerritory", () => {
  it("matches subscriber zips including ZIP+4 prefixes", () => {
    assert.equal(zipMatchesTerritory("92101-1234", ["92101"]), true);
    assert.equal(zipMatchesTerritory("92103", ["92101"]), false);
    assert.equal(zipMatchesTerritory("92103", []), true);
  });
});
