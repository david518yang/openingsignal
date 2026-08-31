import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getLeadStatusTone } from "@/lib/lead-status-style";
import { getRestaurantOperationalStatusPill } from "@/lib/opening-estimate";

describe("lead status badges (FM-FE-001)", () => {
  it("pre_open vs newly_operational follow opening_estimate_json.lead_status", () => {
    assert.equal(
      getLeadStatusTone({
        opening_estimate_json: { lead_status: "pre_open" },
      }),
      "pre_open"
    );
    assert.equal(
      getLeadStatusTone({
        opening_estimate_json: { lead_status: "newly_operational" },
      }),
      "newly_operational"
    );
    assert.equal(
      getRestaurantOperationalStatusPill({
        opening_estimate_json: { lead_status: "pre_open" },
      }).label,
      "Pre Open"
    );
    assert.equal(
      getRestaurantOperationalStatusPill({
        opening_estimate_json: { lead_status: "newly_operational" },
      }).label,
      "Newly Operational"
    );
  });

  it("never uses the generated operational_status column", () => {
    assert.equal(
      getLeadStatusTone({
        operational_status: "newly_operational",
        opening_estimate_json: { lead_status: "pre_open" },
      }),
      "pre_open"
    );
    assert.equal(
      getRestaurantOperationalStatusPill({
        operational_status: "newly_operational",
        opening_estimate_json: { lead_status: "pre_open" },
      }).status,
      "pre_open"
    );
  });

  it("never uses lead_analysis_json.lead_status", () => {
    assert.equal(
      getLeadStatusTone({
        lead_analysis_json: { lead_status: "newly_operational" },
        opening_estimate_json: { lead_status: "pre_open" },
      }),
      "pre_open"
    );
    assert.equal(
      getLeadStatusTone({
        lead_analysis_json: { lead_status: "newly_operational" },
      }),
      "neutral"
    );
  });

  it("missing estimate status is pending, not a generated-column fallback", () => {
    assert.equal(
      getLeadStatusTone({ operational_status: "pre_open" }),
      "neutral"
    );
  });
});

describe("lead status badges (FM-FE-002)", () => {
  it("old active token paints operational_status pre_open", () => {
    const lead = {
      operational_status: "pre_open",
      opening_estimate_json: { lead_status: "active" },
    };
    assert.equal(getLeadStatusTone(lead), "pre_open");
    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Pre Open");
  });

  it("old pre_open_signal token paints operational_status newly_operational", () => {
    const lead = {
      operational_status: "newly_operational",
      opening_estimate_json: { lead_status: "pre_open_signal" },
    };
    assert.equal(getLeadStatusTone(lead), "newly_operational");
    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Newly Operational"
    );
  });

  it("old token plus established operational_status is Established, not pending", () => {
    const lead = {
      operational_status: "established",
      opening_estimate_json: { lead_status: "active" },
    };
    assert.equal(getLeadStatusTone(lead), "established");
    assert.equal(getRestaurantOperationalStatusPill(lead).label, "Established");
  });

  it("old token with missing operational_status stays Status Pending", () => {
    const lead = {
      opening_estimate_json: { lead_status: "active" },
    };
    assert.equal(getLeadStatusTone(lead), "neutral");
    assert.equal(
      getRestaurantOperationalStatusPill(lead).label,
      "Status Pending"
    );
  });

  it("triage hold / dead / not_restaurant stay their own pills", () => {
    assert.equal(
      getLeadStatusTone({
        operational_status: "pre_open",
        opening_estimate_json: { lead_status: "hold" },
      }),
      "hold"
    );
    assert.equal(
      getRestaurantOperationalStatusPill({
        operational_status: "newly_operational",
        opening_estimate_json: { lead_status: "dead" },
      }).label,
      "Dead"
    );
    assert.equal(
      getRestaurantOperationalStatusPill({
        operational_status: "pre_open",
        opening_estimate_json: { lead_status: "not_restaurant" },
      }).label,
      "Not a Restaurant"
    );
  });

  it("does not paint lead_analysis_json when the estimate token is legacy", () => {
    assert.equal(
      getLeadStatusTone({
        operational_status: "pre_open",
        lead_analysis_json: { lead_status: "newly_operational" },
        opening_estimate_json: { lead_status: "active" },
      }),
      "pre_open"
    );
  });
});
