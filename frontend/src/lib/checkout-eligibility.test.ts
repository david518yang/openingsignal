import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHECKOUT_REQUIRES_DEMO_MESSAGE,
  INDIVIDUAL_CHECKOUT_TRIAL_DAYS,
  decideCheckoutAccess,
  individualCheckoutTrialPeriodDays,
  isDemoAccessToken,
  isTeamInviteId,
  profileHasExistingPaidAccess,
  profileIsChurnedCanceledIndividual,
  profileIsDemoSignupCheckout,
  referralIsServerInvite,
  shouldOfferIndividualCheckoutTrial,
} from "./checkout-eligibility";

const denied = {
  isAdmin: false,
  hasExistingPaidAccess: false,
  hasReturningCanceledSubscription: false,
  demoCompleted: false,
  hasServerInvite: false,
};

describe("create-checkout-session eligibility", () => {
  it("rejects an authenticated unpaid user with no invite and demo_completed=false", () => {
    const decision = decideCheckoutAccess(denied);
    assert.equal(decision.allowed, false);
    assert.equal(decision.reason, "denied");
    assert.equal(decision.error, CHECKOUT_REQUIRES_DEMO_MESSAGE);
    assert.ok(decision.calendlyUrl?.includes("calendly.com"));
  });

  it("allows a user with persisted demo_completed=true", () => {
    assert.deepEqual(
      decideCheckoutAccess({ ...denied, demoCompleted: true }),
      { allowed: true, reason: "demo_completed" }
    );
  });

  it("allows a valid server invite", () => {
    assert.deepEqual(
      decideCheckoutAccess({ ...denied, hasServerInvite: true }),
      { allowed: true, reason: "invite" }
    );
  });

  it("allows existing paid or trialing subscribers without touching Stripe", () => {
    assert.deepEqual(
      decideCheckoutAccess({ ...denied, hasExistingPaidAccess: true }),
      { allowed: true, reason: "existing_subscription" }
    );
    assert.equal(
      profileHasExistingPaidAccess({
        tier: "max",
        subscription_status: "trialing",
      }),
      true
    );
    assert.equal(
      profileHasExistingPaidAccess({
        tier: "newsletter_advocate",
        subscription_status: "inactive",
      }),
      false
    );
    assert.equal(
      profileHasExistingPaidAccess({
        tier: "newsletter_advocate",
        subscription_status: "active",
      }),
      false
    );
  });

  it("allows admins", () => {
    assert.deepEqual(decideCheckoutAccess({ ...denied, isAdmin: true }), {
      allowed: true,
      reason: "admin",
    });
  });

  it("does not treat marketing UTMs as demo completion", () => {
    assert.equal(isDemoAccessToken("demo"), false);
    assert.equal(isDemoAccessToken("utm_source=demo"), false);
    assert.equal(isDemoAccessToken("abcd1234abcd1234abcd1234abcd1234"), true);
  });

  it("requires a real team UUID, not ?team=foo", () => {
    assert.equal(isTeamInviteId("foo"), false);
    assert.equal(isTeamInviteId(""), false);
    assert.equal(
      isTeamInviteId("2f1b0a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b"),
      true
    );
  });

  it("treats an attributed or claimable referral row as a server invite", () => {
    assert.equal(
      referralIsServerInvite(
        {
          referrer_user_id: "referrer",
          referred_user_id: "user-1",
          status: "account_created",
        },
        "user-1"
      ),
      true
    );
    assert.equal(
      referralIsServerInvite(
        { referrer_user_id: "referrer", status: "sent" },
        "user-1"
      ),
      true
    );
    assert.equal(
      referralIsServerInvite(
        { referrer_user_id: "user-1", status: "sent" },
        "user-1"
      ),
      false
    );
  });

  it("allows churned canceled Pro/Max users to check out without a new trial", () => {
    assert.deepEqual(
      decideCheckoutAccess({
        ...denied,
        hasReturningCanceledSubscription: true,
      }),
      { allowed: true, reason: "returning_subscriber" }
    );

    assert.equal(
      profileIsChurnedCanceledIndividual({
        tier: "pro",
        subscription_status: "canceled",
      }),
      true
    );
    assert.equal(
      profileIsChurnedCanceledIndividual({
        tier: "max",
        subscription_status: "canceled",
      }),
      true
    );
    assert.equal(
      profileIsChurnedCanceledIndividual({
        tier: "basic",
        subscription_status: "cancelled",
      }),
      true
    );
    assert.equal(
      profileIsChurnedCanceledIndividual({
        tier: "pro",
        subscription_status: "active",
      }),
      false
    );
    assert.equal(
      profileIsChurnedCanceledIndividual({
        tier: "free",
        subscription_status: "canceled",
      }),
      false
    );

    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "pro",
        subscription_status: "canceled",
      }),
      false
    );
    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "max",
        subscription_status: "canceled",
      }),
      false
    );
    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "free",
        subscription_status: "canceled",
      }),
      false
    );
    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "free",
        subscription_status: "inactive",
        trial_end_at: "2026-01-01T00:00:00.000Z",
      }),
      false
    );
    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "pro",
        subscription_status: "trialing",
        trial_end_at: "2026-12-01T00:00:00.000Z",
      }),
      true
    );
    assert.equal(
      shouldOfferIndividualCheckoutTrial({
        tier: "free",
        subscription_status: "inactive",
      }),
      true
    );

    assert.equal(
      individualCheckoutTrialPeriodDays({
        tier: "pro",
        trialAllowed: true,
      }),
      INDIVIDUAL_CHECKOUT_TRIAL_DAYS
    );
    assert.equal(
      individualCheckoutTrialPeriodDays({
        tier: "max",
        trialAllowed: false,
      }),
      undefined
    );
    assert.equal(
      individualCheckoutTrialPeriodDays({
        tier: "team",
        trialAllowed: true,
      }),
      undefined
    );
    assert.equal(
      individualCheckoutTrialPeriodDays({
        tier: "max",
        trialAllowed: true,
      }),
      INDIVIDUAL_CHECKOUT_TRIAL_DAYS
    );
    assert.equal(
      individualCheckoutTrialPeriodDays({
        tier: "pro",
        trialAllowed: true,
      }),
      14
    );
  });

  it("treats Matt demo UTM and demo_completed profiles as the demo signup cohort", () => {
    assert.equal(
      profileIsDemoSignupCheckout({ utm_source: "demo" }),
      true
    );
    assert.equal(
      profileIsDemoSignupCheckout({
        utm_source: "demo",
        utm_campaign: "matt_demo",
      }),
      true
    );
    assert.equal(
      profileIsDemoSignupCheckout({ utm_campaign: "matt_demo" }),
      true
    );
    assert.equal(
      profileIsDemoSignupCheckout({ demo_completed: true }),
      true
    );
    assert.equal(
      profileIsDemoSignupCheckout({ utm_source: "referral" }),
      false
    );
    assert.equal(profileIsDemoSignupCheckout(null), false);
  });
});
