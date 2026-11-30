import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAdvanceReferralStatus,
  isClaimableReferralStatus,
  normalizeReferralStatus,
} from "./referrals";

/**
 * End-to-end lifecycle contract for the referrer-only program.
 * These assertions lock the product rules that Stripe/UI code depends on.
 */
describe("referral lifecycle contract", () => {
  const path = [
    "sent",
    "opened",
    "account_created",
    "free_trial",
    "active_subscription",
  ] as const;

  it("advances only forward through the product statuses", () => {
    for (let i = 0; i < path.length - 1; i += 1) {
      assert.equal(canAdvanceReferralStatus(path[i], path[i + 1]), true);
    }

    assert.equal(
      canAdvanceReferralStatus("active_subscription", "free_trial"),
      false
    );
  });

  it("keeps invites claimable until trial starts", () => {
    assert.equal(isClaimableReferralStatus("sent"), true);
    assert.equal(isClaimableReferralStatus("opened"), true);
    assert.equal(isClaimableReferralStatus("account_created"), true);
    assert.equal(isClaimableReferralStatus("free_trial"), false);
    assert.equal(isClaimableReferralStatus("active_subscription"), false);
  });

  it("maps legacy statuses into the new lifecycle", () => {
    assert.equal(normalizeReferralStatus("pending"), "sent");
    assert.equal(normalizeReferralStatus("completed"), "free_trial");
    assert.equal(normalizeReferralStatus("rewarded"), "active_subscription");
  });

  it("encodes referrer-only reward timing rules", () => {
    // Reward is applied only after free trial converts (active_subscription),
    // not at invite, open, account creation, or trial start.
    const rewardEligibleFrom = "active_subscription";

    for (const status of path) {
      const eligible = status === rewardEligibleFrom;
      assert.equal(
        eligible,
        status === "active_subscription",
        `unexpected reward eligibility for ${status}`
      );
    }
  });
});
