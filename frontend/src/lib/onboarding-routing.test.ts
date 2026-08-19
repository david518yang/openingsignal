import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCheckoutQuery,
  onboardingSurveyHref,
} from "./onboarding-routing";

describe("buildCheckoutQuery", () => {
  it("defaults intent and plan for referral / demo signups", () => {
    assert.equal(buildCheckoutQuery({}), "intent=trial&plan=pro");
  });

  it("keeps annual billing and team seats on the survey URL", () => {
    assert.equal(
      buildCheckoutQuery({
        intent: "paid",
        plan: "max",
        billingCycle: "annual",
        seats: "8",
      }),
      "intent=paid&plan=max&billingCycle=annual&seats=8"
    );
  });

  it("ignores monthly billing so the survey URL stays short", () => {
    assert.equal(
      buildCheckoutQuery({ billingCycle: "monthly" }),
      "intent=trial&plan=pro"
    );
  });
});

describe("onboardingSurveyHref", () => {
  it("appends the checkout query when present", () => {
    assert.equal(
      onboardingSurveyHref("intent=trial&plan=pro"),
      "/onboarding/survey?intent=trial&plan=pro"
    );
  });
});
