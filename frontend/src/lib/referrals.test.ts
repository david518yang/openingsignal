import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAdvanceReferralStatus,
  isClaimableReferralStatus,
  isReferralToken,
  normalizeReferralStatus,
  referrerDisplayName,
  referralStatusRank,
} from "./referrals";

describe("referrals helpers", () => {
  it("normalizes legacy statuses", () => {
    assert.equal(normalizeReferralStatus("pending"), "sent");
    assert.equal(normalizeReferralStatus("completed"), "free_trial");
    assert.equal(normalizeReferralStatus("rewarded"), "active_subscription");
    assert.equal(normalizeReferralStatus("opened"), "opened");
  });

  it("ranks statuses monotonically", () => {
    assert.ok(referralStatusRank("sent") < referralStatusRank("opened"));
    assert.ok(
      referralStatusRank("account_created") < referralStatusRank("free_trial")
    );
    assert.ok(
      referralStatusRank("free_trial") <
        referralStatusRank("active_subscription")
    );
    assert.equal(canAdvanceReferralStatus("sent", "opened"), true);
    assert.equal(canAdvanceReferralStatus("free_trial", "opened"), false);
  });

  it("identifies claimable statuses and tokens", () => {
    assert.equal(isClaimableReferralStatus("sent"), true);
    assert.equal(isClaimableReferralStatus("account_created"), true);
    assert.equal(isClaimableReferralStatus("free_trial"), false);
    assert.equal(isReferralToken("abcd1234abcd1234"), true);
    assert.equal(isReferralToken("not-a-token"), false);
  });

  it("builds a friendly referrer display name", () => {
    assert.equal(
      referrerDisplayName({ fullName: "Matt Johnson", email: "matt@x.com" }),
      "Matt"
    );
    assert.equal(
      referrerDisplayName({ email: "jane.doe@company.com" }),
      "Jane Doe"
    );
    assert.equal(referrerDisplayName({}), "A colleague");
  });
});
