import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getCheckoutSuccessReturnPath,
  getPostAuthRedirect,
  getPostAuthRedirectResult,
  hasMapAccess,
  hasPaidAccess,
} from "./onboarding-routing";
import {
  hasDirectCurrentPlanAccess,
  isNewsletterAdvocateTier,
} from "./plan-access";

describe("getPostAuthRedirect", () => {
  const demoMaxTrial = {
    utm_source: "demo",
    tier: "max",
    subscription_status: "trialing",
    industry: ["point-of-sale"],
    zipcodes: ["90025", "10001"],
  };

  it("sends Matt's signups to pricing before the survey", () => {
    assert.equal(getPostAuthRedirect({ utm_source: "demo" }), "/pricing");
    assert.equal(getPostAuthRedirect(null, { unlockReason: "demo" }), "/pricing");
  });

  it("requires a survey after Max trial checkout, then opens the map", () => {
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, industry: null }), "/onboarding/survey");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, zipcodes: [] }), "/onboarding/survey");
    assert.equal(getPostAuthRedirect(demoMaxTrial), "/restaurantmap");
  });

  it("opens the map for Pro at once: Pro has no newsletter", () => {
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier: "pro" }), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier: "pro", utm_source: null }), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier: "pro", subscription_status: "active" }), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier: "pro", industry: null }), "/onboarding/survey");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier: "pro", subscription_status: "canceled" }), "/pricing");
  });

  it("opens the map for Local, Regional and National at once, like Pro", () => {
    for (const tier of ["local", "regional", "national"]) {
      assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier, utm_source: null }), "/restaurantmap", tier);
      assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier, subscription_status: "active" }), "/restaurantmap", tier);
      assert.equal(getPostAuthRedirect({ ...demoMaxTrial, tier, subscription_status: "canceled" }), "/pricing", tier);
    }
  });

  it("National needs no ZIPs: it covers every metro by plan", () => {
    const national = { ...demoMaxTrial, tier: "national", subscription_status: "active", utm_source: null, zipcodes: [] };

    assert.equal(getPostAuthRedirect(national), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...national, zipcodes: null }), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...national, industry: null }), "/onboarding/survey");
  });

  it("Local, Regional and Pro with no ZIPs still need a territory (also after a National downgrade)", () => {
    for (const tier of ["local", "regional", "pro"]) {
      assert.equal(
        getPostAuthRedirect({ ...demoMaxTrial, tier, subscription_status: "active", zipcodes: [] }),
        "/onboarding/survey",
        tier,
      );
    }
  });

  it("keeps paid Max and non-demo Max trials behind the newsletter gate", () => {
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, subscription_status: "active" }), "/welcome");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, utm_source: "referral" }), "/welcome");
  });

  it("refuses canceled and expired Max trials even with an earlier map grant", () => {
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, subscription_status: "canceled", map_access_granted_at: "2026-08-01" }), "/pricing");
    assert.equal(getPostAuthRedirect({ ...demoMaxTrial, subscription_cancel_at: "2020-01-01" }), "/pricing");
  });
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

  it("holds unpaid migration accounts on /migrate and skips the survey", () => {
    assert.equal(
      getPostAuthRedirect({
        subscription_status: "inactive",
        utm_source: "migration",
      }),
      "/migrate"
    );
    assert.equal(
      getPostAuthRedirect(
        { subscription_status: "inactive" },
        { unlockReason: "migration" }
      ),
      "/migrate"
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

  it("redirects newsletter_advocate and advocate profiles from /restaurantmap to /pricing", () => {
    for (const tier of ["newsletter_advocate", "Newsletter_Advocate", " advocate "]) {
      assert.equal(isNewsletterAdvocateTier(tier), true, tier);

      const seededAdvocate = {
        tier,
        industry: ["point-of-sale"],
        zipcodes: ["57104", "58451"],
        subscription_status: "inactive",
        map_access_granted_at: null,
      };

      assert.deepEqual(getPostAuthRedirectResult(seededAdvocate), {
        destination: "/pricing",
        reason: "requires_pricing",
      });
      assert.equal(hasPaidAccess(seededAdvocate), false);
      assert.equal(hasMapAccess(seededAdvocate), false);
      assert.equal(hasDirectCurrentPlanAccess(seededAdvocate), false);

      // Even without survey answers, or with stale status/map grant/team/migration fields,
      // this tier always redirects to /pricing instead of /onboarding/survey or /restaurantmap.
      assert.equal(getPostAuthRedirect({ tier, subscription_status: "inactive" }), "/pricing", tier);
      assert.equal(
        getPostAuthRedirect({
          tier,
          industry: ["point-of-sale"],
          zipcodes: ["91701"],
          subscription_status: "active",
          map_access_granted_at: "2026-12-21T00:00:00Z",
          team_id: "team-123",
          utm_source: "migration",
        }),
        "/pricing",
        tier
      );
      assert.equal(
        hasMapAccess({
          tier,
          subscription_status: "active",
          map_access_granted_at: "2026-12-21T00:00:00Z",
        }),
        false,
        tier
      );
      assert.equal(
        hasDirectCurrentPlanAccess({
          tier,
          subscription_status: "active",
        }),
        false,
        tier
      );
    }

    assert.equal(isNewsletterAdvocateTier("pro"), false);
    assert.equal(isNewsletterAdvocateTier("free"), false);
    assert.equal(isNewsletterAdvocateTier(null), false);
  });
});

describe("Enterprise teams", () => {
  const member = {
    tier: "free",
    team_id: "team-123",
    industry: ["point-of-sale"],
    zipcodes: ["91701"],
    subscription_status: "inactive",
  };

  it("send a member to the map only when the database opened it for the team", () => {
    assert.equal(getPostAuthRedirect({ ...member, team_access: true }), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...member, team_access: true, industry: null }), "/onboarding/survey");
    assert.equal(getPostAuthRedirect({ ...member, team_access: false }), "/pricing");
    assert.equal(getPostAuthRedirect({ ...member, map_access_granted_at: "2026-12-21T00:00:00Z" }), "/pricing");
    assert.equal(getPostAuthRedirect({ ...member, tier: "pro", subscription_status: "active" }), "/restaurantmap");
  });

  it("send a newsletter advocate to pricing, also from an Enterprise team", () => {
    assert.equal(getPostAuthRedirect({ ...member, tier: "newsletter_advocate", team_access: true }), "/pricing");
  });

  it("send the owner to the map at once, while the plan is current", () => {
    const owner = { ...member, tier: "team", subscription_status: "active" };

    assert.equal(getPostAuthRedirect(owner), "/restaurantmap");
    assert.equal(getPostAuthRedirect({ ...owner, subscription_status: "canceled" }), "/pricing");
    assert.equal(getPostAuthRedirect({ ...owner, subscription_cancel_at: "2020-01-01" }), "/pricing");
  });
});

describe("checkout sign-in recovery", () => {
  it("preserves only a valid checkout confirmation return", () => {
    assert.equal(getCheckoutSuccessReturnPath("/checkout/success?session_id=cs_test_123&other=x"), "/checkout/success?session_id=cs_test_123");

    for (const path of [null, "/restaurantmap", "//evil.example/checkout/success?session_id=cs_test_123", "/checkout/success", "/checkout/success?session_id=bad"]) {
      assert.equal(getCheckoutSuccessReturnPath(path), null);
    }
  });
});
