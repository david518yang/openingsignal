import assert from "node:assert/strict";
import { test } from "node:test";
import type Stripe from "stripe";
import {
  checkoutPlanFromRequest,
  checkoutPriceId,
  profileTierForPlan,
  tierFromMetadata,
  tierFromSubscription,
} from "@/lib/stripe-plan";
import { individualCheckoutTrialPeriodDays } from "@/lib/checkout-eligibility";

const subscription = (price: string, tier?: string) => ({
  metadata: tier ? { tier } : {},
  items: { data: [{ price: { id: price } }] },
}) as Stripe.Subscription;

test("current monthly and annual prices override stale metadata in both directions", () => {
  const names = ["NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID", "NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID", "STRIPE_MAX_MONTHLY_PRICE_ID", "STRIPE_MAX_ANNUAL_PRICE_ID", "STRIPE_MAX_LEGACY_MONTHLY_PRICE_ID", "STRIPE_MAX_LEGACY_ANNUAL_PRICE_ID"];
  const original = names.map((name) => process.env[name]);

  try {
    names.forEach((name, index) => { process.env[name] = `price_test_${index}`; });

    for (const index of [0, 1]) {
      assert.equal(tierFromSubscription(subscription(`price_test_${index}`, "max")), "pro");
    }

    for (const index of [2, 3, 4, 5]) {
      assert.equal(tierFromSubscription(subscription(`price_test_${index}`, "pro")), "max");
      assert.equal(tierFromSubscription(subscription(`price_test_${index}`)), "max");
    }

    assert.equal(tierFromSubscription(subscription("legacy", " Pro ")), "pro");
    assert.equal(tierFromSubscription(subscription("unknown")), null);
    assert.equal(tierFromSubscription(subscription("unknown", "invalid")), null);
    const scheduled = { ...subscription("price_test_2", "pro"), pending_update: { billing_cycle_anchor: null, expires_at: 2000000000, trial_end: null, trial_from_plan: null, subscription_items: [{ id: "si_test", price: "price_test_0", quantity: 1 }] } };
    assert.equal(tierFromSubscription(scheduled as unknown as Stripe.Subscription), "max");
  } finally {
    names.forEach((name, index) => {
      if (original[index] === undefined) delete process.env[name];
      else process.env[name] = original[index];
    });
  }
});

function withEnv(values: Record<string, string>, run: () => void) {
  const original = Object.keys(values).map((name) => [name, process.env[name]] as const);

  try {
    Object.assign(process.env, values);
    run();
  } finally {
    for (const [name, value] of original) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

test("new plans check out at their own prices and store their own plan key", () => {
  withEnv({
    STRIPE_LOCAL_MONTHLY_PRICE_ID: "price_local_m",
    STRIPE_REGIONAL_ANNUAL_PRICE_ID: "price_regional_a",
    STRIPE_NATIONAL_MONTHLY_PRICE_ID: "price_national_m",
  }, () => {
    assert.equal(checkoutPriceId("local", "monthly"), "price_local_m");
    assert.equal(checkoutPriceId("regional", "annual"), "price_regional_a");
    assert.equal(checkoutPriceId("national", "monthly"), "price_national_m");
    assert.equal(tierFromSubscription(subscription("price_local_m")), "local");
    assert.equal(tierFromSubscription(subscription("price_regional_a")), "regional");
    assert.equal(tierFromSubscription(subscription("price_national_m")), "national");
    // The price wins over stale checkout metadata.
    assert.equal(tierFromSubscription(subscription("price_local_m", "max")), "local");
  });
});

test("old clients that send pro or max buy Local or Regional", () => {
  assert.equal(checkoutPlanFromRequest("pro"), "local");
  assert.equal(checkoutPlanFromRequest("max"), "regional");
  assert.equal(checkoutPlanFromRequest(" National "), "national");
  assert.equal(checkoutPlanFromRequest("team"), "team");
  assert.equal(checkoutPlanFromRequest(undefined), "local");
  assert.equal(profileTierForPlan[checkoutPlanFromRequest("national")], "national");
  assert.equal(profileTierForPlan[checkoutPlanFromRequest("pro")], "local");
  assert.equal(profileTierForPlan.team, "team");
});

test("checkout metadata accepts the new plan keys", () => {
  assert.equal(tierFromMetadata({ tier: "local" }), "local");
  assert.equal(tierFromMetadata({ tier: " Regional " }), "regional");
  assert.equal(tierFromMetadata({ tier: "national" }), "national");
  assert.equal(tierFromMetadata({ tier: "max" }), "max");
  assert.equal(tierFromMetadata({ tier: "enterprise" }), null);
});

test("new plans get the same checkout trial as today's individual plans", () => {
  for (const tier of ["local", "regional", "national"] as const) {
    const days = individualCheckoutTrialPeriodDays({ tier: profileTierForPlan[tier], trialAllowed: true });

    assert.equal(days, individualCheckoutTrialPeriodDays({ tier: "pro", trialAllowed: true }), tier);
    assert.ok(days && days > 0);
    assert.equal(individualCheckoutTrialPeriodDays({ tier: profileTierForPlan[tier], trialAllowed: false }), undefined);
  }

  assert.equal(individualCheckoutTrialPeriodDays({ tier: "team", trialAllowed: true }), undefined);
});

test("legacy price lists keep current Pro and Max subscribers on their plan", () => {
  withEnv({
    STRIPE_PRO_LEGACY_PRICE_IDS: "price_pro_50_m, price_pro_50_a",
    STRIPE_MAX_LEGACY_PRICE_IDS: "price_1TcpCJDjDhOJgFETsJctB8mO,price_1Ub778DjDhOJgFETU5p6EBoZ",
  }, () => {
    assert.equal(tierFromSubscription(subscription("price_pro_50_a")), "pro");
    assert.equal(tierFromSubscription(subscription("price_1TcpCJDjDhOJgFETsJctB8mO")), "max");
    assert.equal(tierFromSubscription(subscription("price_1Ub778DjDhOJgFETU5p6EBoZ")), "max");
    assert.equal(tierFromSubscription(subscription("")), null);
  });
});
