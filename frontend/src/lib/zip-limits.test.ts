import assert from "node:assert/strict";
import { test } from "node:test";
import { checkZipCap, hasAllZipAccess, resolveZipLimit, resolveZipLimitPolicy } from "./zip-limits";

const zips = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => String(start + i).padStart(5, "0"));

test("max tier holds at most 100 ZIPs, even with unlimited_zipcodes set", () => {
  assert.equal(resolveZipLimit({ tier: "max" }), 100);
  assert.equal(resolveZipLimit({ tier: " MAX " }), 100);
  assert.equal(resolveZipLimit({ tier: "max", unlimitedZipcodes: true }), 100);
});

test("a Max account saved with 300 ZIPs can shrink but not grow", () => {
  const { limit, basis } = resolveZipLimitPolicy({ tier: "max", unlimitedZipcodes: true });
  const held = zips(10001, 300);

  const save = (requestedZips: string[]) =>
    checkZipCap({ limit, basis, currentZips: held, priorTotalZips: [], requestedZips }).allowed;

  assert.equal(save(held.slice(0, 100)), true);
  assert.equal(save(held.slice(1)), true);
  assert.equal(save([...held, "75001"]), false);
});

test("pro and basic keep their unique ZIP caps", () => {
  assert.equal(resolveZipLimit({ tier: "pro" }), 30);
  assert.equal(resolveZipLimit({ tier: "basic" }), 30);
});

test("a paid plan in its Stripe trial gets that plan's cap, not the trial cap", () => {
  // Shape of the prod Max reps who kept hitting the 10-ZIP wall:
  // tier=max, subscription_status=trialing, unlimited_zipcodes not yet set.
  assert.equal(
    resolveZipLimit({ tier: "max", subscriptionStatus: "trialing" }),
    100,
  );
  assert.equal(
    resolveZipLimit({ tier: "pro", subscriptionStatus: "trialing" }),
    30,
  );
});

test("accounts without a paid plan that are trialing keep the trial cap", () => {
  assert.equal(resolveZipLimit({ tier: "free", subscriptionStatus: "trialing" }), 10);
  assert.equal(resolveZipLimit({ tier: null, subscriptionStatus: "trialing" }), 10);
  assert.equal(resolveZipLimit({ tier: "trial" }), 10);
});

test("Max counts ZIPs held at once; Pro counts lifetime unique ZIPs", () => {
  assert.equal(resolveZipLimitPolicy({ tier: "max" }).basis, "current");
  assert.equal(resolveZipLimitPolicy({ tier: "pro" }).basis, "lifetime");
  assert.equal(
    resolveZipLimitPolicy({ tier: "pro", subscriptionStatus: "trialing" }).basis,
    "lifetime",
  );
});

test("current basis: a full territory can be swapped for a new one of the same size", () => {
  const florida = zips(33001, 100);
  const texas = zips(75001, 100);

  const swap = checkZipCap({
    limit: 100,
    basis: "current",
    currentZips: florida,
    priorTotalZips: florida,
    requestedZips: texas,
  });

  assert.equal(swap.allowed, true);
  assert.equal(swap.totalZips.length, 200); // lifetime history still recorded

  const grow = checkZipCap({
    limit: 100,
    basis: "current",
    currentZips: florida,
    priorTotalZips: florida,
    requestedZips: [...florida, "75001"],
  });

  assert.equal(grow.allowed, false);
});

test("lifetime basis: swapping in a brand-new ZIP at the cap is refused, re-adding an old one is not", () => {
  const held = zips(90001, 30);
  const dropped = held.slice(0, 29);
  assert.equal(
    checkZipCap({
      limit: 30,
      basis: "lifetime",
      currentZips: dropped,
      priorTotalZips: held,
      requestedZips: [...dropped, "91001"],
    }).allowed,
    false,
  );
  assert.equal(
    checkZipCap({
      limit: 30,
      basis: "lifetime",
      currentZips: dropped,
      priorTotalZips: held,
      requestedZips: held,
    }).allowed,
    true,
  );
});

test("an account already over its cap (admin-set ZIPs) can still remove ZIPs", () => {
  // Prod shape: Pro trial with 50 admin-set zipcodes and an empty total_zips.
  const adminSet = zips(91301, 50);
  assert.equal(
    checkZipCap({
      limit: 30,
      basis: "lifetime",
      currentZips: adminSet,
      priorTotalZips: [],
      requestedZips: adminSet.slice(1),
    }).allowed,
    true,
  );
  assert.equal(
    checkZipCap({
      limit: 30,
      basis: "lifetime",
      currentZips: adminSet,
      priorTotalZips: [],
      requestedZips: [...adminSet, "92001"],
    }).allowed,
    false,
  );
});

test("hasAllZipAccess: unlimited_zipcodes or the National tier, nothing else", () => {
  assert.equal(hasAllZipAccess({ tier: "national" }), true);
  assert.equal(hasAllZipAccess({ tier: " National ", unlimited_zipcodes: false }), true);
  assert.equal(hasAllZipAccess({ tier: "pro", unlimited_zipcodes: true }), true);
  assert.equal(hasAllZipAccess({ tier: "regional" }), false);
  assert.equal(hasAllZipAccess({ tier: "max" }), false);
  assert.equal(hasAllZipAccess({ tier: "max", unlimited_zipcodes: true }), false);
  assert.equal(hasAllZipAccess(null), false);
});
