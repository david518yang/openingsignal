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
