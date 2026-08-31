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

  it("holds unpaid migration accounts on /poteto-mode and skips the survey", () => {
    assert.equal(
      getPostAuthRedirect({
        subscription_status: "inactive",
        utm_source: "migration",
      }),
      "/poteto-mode"
    );
    assert.equal(
      getPostAuthRedirect(
        { subscription_status: "inactive" },
        { unlockReason: "migration" }
      ),
      "/poteto-mode"
    );
  });

  it("skips the survey for paid migration accounts", () => {
    assert.equal(
      getPostAuthRedirect({
        tier: "max",
        subscription_status: "active",
        utm_source: "migration",
      }),
      "/welcome"
    );
    assert.equal(
      getPostAuthRedirect({
        tier: "max",
        subscription_status: "active",
        map_access_granted_at: "2026-08-01T00:00:00Z",
        utm_source: "migration",
      }),
      "/restaurantmap"
    );
  });
});
