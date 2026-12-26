import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getLeadStatusTone } from "@/lib/lead-status-style";
import {
  getRestaurantOpeningDateCandidate,
  getRestaurantOpeningPill,
  getRestaurantOpeningWindow,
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

describe("business registration day vs opening day", () => {
  // The API sends the registry day under both names.
  const registryDay = (day: string) => ({ location_start_date: day, start_date: day });

  for (const day of ["2025-08-07", "2027-06-01"]) {
    for (const operational_status of ["pre_open", "newly_operational"]) {
      it(`gives a ${operational_status} lead no opening date from registry day ${day}`, () => {
        const lead = { operational_status, ...registryDay(day) };
        assert.equal(getRestaurantOpeningDateCandidate(lead), null);
        assert.deepEqual(getRestaurantOpeningWindow(lead), { start: null, end: null });
      });
    }
  }

  it("keeps a recorded opening day", () => {
    const lead = {
      operational_status: "newly_operational",
      ...registryDay("2026-10-02"),
      opening_estimate_json: { already_open: true, opening_date: "2026-10-02" },
    };

    assert.equal(getRestaurantOpeningDateCandidate(lead), "2026-10-02");
    assert.deepEqual(getRestaurantOpeningWindow(lead), { start: "2026-10-02", end: "2026-10-02" });
  });

  it("lets a recorded day win over a window that is only a year", () => {
    const year = { estimated_opening_start: "2027-01-01", estimated_opening_end: "2027-12-31" };
    assert.equal(getRestaurantOpeningDateCandidate({ ...year, opening_estimate_json: { opening_date: "2027-03-14" } }), "2027-03-14");
    assert.equal(getRestaurantOpeningDateCandidate(year), "2027-12-31");
    assert.equal(getRestaurantOpeningDateCandidate({ ...year, opening_estimate_json: { opening_date: "2027" } }), "2027-12-31");
  });

  it("uses the recorded opening day or estimate, not an older registry day", () => {
    const opened = { ...registryDay("2025-08-07"), opening_estimate_json: { opening_date: "2026-11-20" } };
    assert.equal(getRestaurantOpeningDateCandidate(opened), "2026-11-20");

    const estimated = {
      operational_status: "pre_open",
      ...registryDay("2025-08-07"),
      opening_estimate_json: { estimate_range_start: "2027-03", estimate_range_end: "2027-05" },
    };

    assert.equal(getRestaurantOpeningDateCandidate(estimated), "2027-03-01");
    assert.equal(getRestaurantOpeningWindow(estimated).end, "2027-05-31");
  });
});
