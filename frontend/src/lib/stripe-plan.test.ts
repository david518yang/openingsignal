import assert from "node:assert/strict";
import { test } from "node:test";
import type Stripe from "stripe";
import { tierFromSubscription } from "@/lib/stripe-plan";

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

test("legacy variables keep old prices mapped after a price change", () => {
  const names = ["NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID", "STRIPE_PRO_LEGACY_MONTHLY_PRICE_ID", "STRIPE_MAX_LEGACY_MONTHLY_PRICE_ID"];
  const original = names.map((name) => process.env[name]);

  try {
    process.env.NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID = "price_local_99";
    process.env.STRIPE_PRO_LEGACY_MONTHLY_PRICE_ID = "price_pro_50";
    process.env.STRIPE_MAX_LEGACY_MONTHLY_PRICE_ID = "price_max_old, price_max_199";

    assert.equal(tierFromSubscription(subscription("price_local_99")), "pro");
    assert.equal(tierFromSubscription(subscription("price_pro_50")), "pro");
    assert.equal(tierFromSubscription(subscription("price_max_old")), "max");
    assert.equal(tierFromSubscription(subscription("price_max_199")), "max");
    assert.equal(tierFromSubscription(subscription("")), null);
  } finally {
    names.forEach((name, index) => {
      if (original[index] === undefined) delete process.env[name];
      else process.env[name] = original[index];
    });
  }
});
