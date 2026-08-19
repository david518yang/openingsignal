import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkoutPriceLabel,
  parseSelfServePlan,
  shouldOfferPlanChoice,
} from "./checkout-plans";

describe("shouldOfferPlanChoice", () => {
  it("shows Pro and Max after a demo or referral signup", () => {
    assert.equal(
      shouldOfferPlanChoice({
        hasPaidAccess: false,
        isDirectCheckout: false,
        requestedPlan: null,
      }),
      true
    );
  });

  it("still offers a choice when the URL defaulted to Pro", () => {
    assert.equal(
      shouldOfferPlanChoice({
        hasPaidAccess: false,
        isDirectCheckout: false,
        requestedPlan: "pro",
      }),
      true
    );
  });

  it("hides the picker for team checkout", () => {
    assert.equal(
      shouldOfferPlanChoice({
        hasPaidAccess: false,
        isDirectCheckout: false,
        requestedPlan: "team",
      }),
      false
    );
  });

  it("hides the picker when the account already has access", () => {
    assert.equal(
      shouldOfferPlanChoice({
        hasPaidAccess: true,
        isDirectCheckout: false,
        requestedPlan: "pro",
      }),
      false
    );
  });
});

describe("parseSelfServePlan", () => {
  it("keeps an explicit Pro or Max hint from the URL", () => {
    assert.equal(parseSelfServePlan("max"), "max");
    assert.equal(parseSelfServePlan("pro"), "pro");
  });

  it("does not treat a missing or team plan as a self-serve choice", () => {
    assert.equal(parseSelfServePlan(null), null);
    assert.equal(parseSelfServePlan("team"), null);
  });
});

describe("checkoutPriceLabel", () => {
  it("shows monthly and annual totals for both plans", () => {
    assert.deepEqual(checkoutPriceLabel("pro", "monthly"), {
      monthlyEquivalent: 50,
      billedText: "Billed monthly",
    });
    assert.deepEqual(checkoutPriceLabel("max", "annual"), {
      monthlyEquivalent: 80,
      billedText: "Billed $960/yr",
    });
  });
});
