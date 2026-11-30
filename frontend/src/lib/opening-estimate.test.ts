import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getLeadStatusTone } from "@/lib/lead-status-style";
import {
  getRestaurantOpeningPill,
  getRestaurantOperationalStatusPill,
  isRestaurantNowOpen,
  matchesNotOpenQuickFilter,
} from "@/lib/opening-estimate";

function assertCustomerSurfacesAgree(lead: unknown) {
  const card = getRestaurantOperationalStatusPill(lead);
  const opening = getRestaurantOpeningPill(lead);
  const notOpen = matchesNotOpenQuickFilter(lead);

  if (card.status === "operational" || card.status === "established") {
    assert.equal(notOpen, false, "open door must not match Not Open");
    assert.notEqual(opening.label, "Unsure");
    assert.notEqual(opening.status, "unsure");
    assert.notEqual(opening.status, "pre_open");
  }

  if (
    card.status === "pre_open" ||
    card.status === "opening_soon" ||
    card.status === "emerging"
  ) {
    assert.equal(notOpen, true);
    assert.equal(isRestaurantNowOpen(lead), false);
  }

  if (card.status === "operational") {
    assert.equal(opening.status, "operational");
    assert.equal(isRestaurantNowOpen(lead), true);
  }
}

describe("Not Open quick filter vs card pill", () => {
  it("uses the Dakota lifecycle when legacy triage says only operational", () => {
    const lead = {
      operational_status: "newly_operational",
      opening_estimate_json: { lead_status: "operational" },
    };

    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Newly Operational");
    assert.equal(getRestaurantOpeningPill(lead).label, "Newly Operational");
    assertCustomerSurfacesAgree(lead);
  });

  it("does not relabel established operation as newly operational", () => {
    const lead = {
      operational_status: "established",
      opening_estimate_json: { lead_status: "operational" },
    };

    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Established");
    assert.equal(getRestaurantOpeningPill(lead).label, "Established");
    assertCustomerSurfacesAgree(lead);
  });

  it("retains explicit holds even when the lifecycle says newly operational", () => {
    const lead = {
      operational_status: "newly_operational",
      opening_estimate_json: { lead_status: "hold" },
    };

    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Hold");
  });

  it("keeps lifecycle pre_open in Not Open", () => {
    const lead = { opening_estimate_json: { lead_status: "pre_open" } };
    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Pre Open");
    assert.equal(matchesNotOpenQuickFilter(lead), true);
    assertCustomerSurfacesAgree(lead);
  });

  it("excludes lifecycle newly_operational from Not Open", () => {
    const lead = {
      opening_estimate_json: { lead_status: "newly_operational" },
    };

    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Newly Operational"
    );
    assert.equal(matchesNotOpenQuickFilter(lead), false);
    assert.equal(isRestaurantNowOpen(lead), true);
    assertCustomerSurfacesAgree(lead);
  });

  it("excludes backend-canonical active + newly_operational (list payload has no Maps evidence)", () => {
    // Intake / canonical_lead_status writes lead_status=active while the
    // door lifecycle lives on operational_status. List cards have no
    // evidence.google_maps, so isRestaurantNowOpen must not depend on Maps.
    const lead = {
      operational_status: "newly_operational",
      opening_estimate_json: {
        lead_status: "active",
        estimated_opening_start: "2026-01-01",
        estimated_opening_end: "2026-03-01",
      },
    };

    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Newly Operational"
    );
    assert.equal(getRestaurantOpeningPill(lead).status, "operational");
    assert.equal(matchesNotOpenQuickFilter(lead), false);
    assert.equal(isRestaurantNowOpen(lead), true);
    assert.equal(getLeadStatusTone(lead), "newly_operational");
    assertCustomerSurfacesAgree(lead);
  });

  it("does not paint Unsure in the detail pill for active + newly_operational with thin coverage", () => {
    const lead = {
      operational_status: "newly_operational",
      confidence_score: 20,
      source_count: 1,
      opening_estimate_json: {
        lead_status: "active",
        confidence: "insufficient_data",
      },
    };

    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Newly Operational"
    );
    assert.notEqual(getRestaurantOpeningPill(lead).label, "Unsure");
    assert.equal(getRestaurantOpeningPill(lead).status, "operational");
    assert.equal(matchesNotOpenQuickFilter(lead), false);
    assertCustomerSurfacesAgree(lead);
  });

  it("excludes legacy active + operational from Not Open", () => {
    const lead = {
      operational_status: "operational",
      opening_estimate_json: {
        lead_status: "active",
        estimated_opening_start: "2026-06-01",
        estimated_opening_end: "2026-08-01",
      },
    };

    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Operational");
    assert.equal(getRestaurantOpeningPill(lead).status, "operational");
    assert.equal(matchesNotOpenQuickFilter(lead), false);
    assert.equal(isRestaurantNowOpen(lead), true);
    assertCustomerSurfacesAgree(lead);
  });

  it("excludes legacy pre_open_signal + newly_operational from Not Open", () => {
    const lead = {
      operational_status: "newly_operational",
      opening_estimate_json: { lead_status: "pre_open_signal" },
    };

    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Newly Operational"
    );
    assert.equal(matchesNotOpenQuickFilter(lead), false);
    assertCustomerSurfacesAgree(lead);
  });

  it("keeps legacy active + pre_open in Not Open", () => {
    const lead = {
      operational_status: "pre_open",
      opening_estimate_json: { lead_status: "active" },
    };

    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Pre Open");
    assert.equal(matchesNotOpenQuickFilter(lead), true);
    assert.equal(isRestaurantNowOpen(lead), false);
    assertCustomerSurfacesAgree(lead);
  });
});
