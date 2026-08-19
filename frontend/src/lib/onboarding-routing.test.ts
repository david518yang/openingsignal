import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPostAuthRedirect } from "./onboarding-routing";

describe("getPostAuthRedirect", () => {
  it("sends unpaid individuals with a complete survey to pricing", () => {
    assert.equal(
      getPostAuthRedirect({
        industry: ["point-of-sale"],
        zipcodes: ["90025"],
        subscription_status: "inactive",
      }),
      "/pricing"
    );
  });

  it("keeps incomplete unpaid profiles on the survey", () => {
    assert.equal(
      getPostAuthRedirect({
        subscription_status: "inactive",
      }),
      "/onboarding/survey"
    );
  });
});
