import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canReadLeads, hasDirectCurrentPlanAccess } from "./plan-access";

const PAST = "2020-01-01T00:00:00Z";
const FUTURE = "2999-01-01T00:00:00Z";

describe("canReadLeads", () => {
  it("opens for each plan while it is current", () => {
    for (const tier of ["pro", "max", "local", "regional", "national", " Pro "]) {
      for (const subscription_status of ["active", "trialing", "past_due"]) {
        assert.equal(canReadLeads({ tier, subscription_status }), true, `${tier} ${subscription_status}`);
        assert.equal(canReadLeads({ tier, subscription_status, subscription_cancel_at: FUTURE }), true, tier);
        assert.equal(canReadLeads({ tier, subscription_status, subscription_cancel_at: PAST }), false, tier);
      }

      for (const subscription_status of ["inactive", "canceled", "unpaid", "incomplete", "", null]) {
        assert.equal(canReadLeads({ tier, subscription_status }), false, `${tier} ${subscription_status}`);
      }
    }
  });

  it("opens for an admin without a subscription", () => {
    assert.equal(canReadLeads({ tier: "admin" }), true);
    assert.equal(canReadLeads({ tier: "admin", subscription_status: "canceled", subscription_cancel_at: PAST }), true);
  });

  it("stays closed for every other tier, also with an active status", () => {
    for (const tier of ["free", "basic", "trial", "team", "newsletter_advocate", "advocate", "", null]) {
      assert.equal(canReadLeads({ tier, subscription_status: "active" }), false, String(tier));
    }

    assert.equal(canReadLeads(null), false);
  });

  it("a Team plan is still a live plan for billing questions", () => {
    assert.equal(hasDirectCurrentPlanAccess({ tier: "team", subscription_status: "active" }), true);
  });
});
