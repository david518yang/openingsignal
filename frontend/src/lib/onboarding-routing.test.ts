import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCheckoutQuery, onboardingSurveyHref } from "./onboarding-routing";

describe("buildCheckoutQuery", () => {
  it("keeps intent and omits plan so the survey can ask Pro vs Max", () => {
    assert.equal(buildCheckoutQuery({}), "intent=trial");
  });

  it("keeps an explicit plan, annual billing, and team seats", () => {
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
      "intent=trial"
    );
  });
});

describe("onboardingSurveyHref", () => {
  it("appends the checkout query when present", () => {
    assert.equal(
      onboardingSurveyHref("intent=trial&plan=max"),
      "/onboarding/survey?intent=trial&plan=max"
    );
  });
});
