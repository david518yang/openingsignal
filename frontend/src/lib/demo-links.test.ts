import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACCOUNT_MIGRATION_SIGNUP_URL,
  MATT_DEMO_SIGNUP_URL,
  buildDemoSignupUrl,
  buildMigrationSignupUrl,
  buildPricingDemoUrl,
  buildReferralDemoUrl,
  buildReferralSignupUrl,
} from "./demo-links";

describe("demo / signup link builders", () => {
  it("builds Matt's reusable demo signup URL with UTM defaults and no token", () => {
    const url = new URL(buildDemoSignupUrl());
    assert.equal(url.pathname, "/sign-up");
    assert.equal(url.searchParams.get("utm_source"), "demo");
    assert.equal(url.searchParams.get("utm_medium"), "sales");
    assert.equal(url.searchParams.get("utm_campaign"), "matt_demo");
    assert.equal(url.searchParams.get("demo"), null);
    assert.equal(MATT_DEMO_SIGNUP_URL, buildDemoSignupUrl());
  });

  it("allows overriding medium/campaign/content for variants", () => {
    const url = new URL(
      buildDemoSignupUrl({
        medium: "email",
        campaign: "follow_up",
        content: "acme_foods",
      })
    );

    assert.equal(url.searchParams.get("utm_medium"), "email");
    assert.equal(url.searchParams.get("utm_campaign"), "follow_up");
    assert.equal(url.searchParams.get("utm_content"), "acme_foods");
  });

  it("builds the reusable account-migration signup URL", () => {
    const url = new URL(buildMigrationSignupUrl());
    assert.equal(url.pathname, "/migrate");
    assert.equal(url.search, "");
    assert.equal(
      ACCOUNT_MIGRATION_SIGNUP_URL,
      "https://www.openingsignal.com/migrate"
    );
  });

  it("builds referral Calendly and referral signup URLs", () => {
    const token = "abcd1234abcd1234";
    const demo = new URL(buildReferralDemoUrl(token));
    assert.ok(demo.hostname.includes("calendly.com"));
    assert.equal(demo.searchParams.get("utm_content"), token);

    const signup = new URL(buildReferralSignupUrl(token));
    assert.equal(signup.pathname, "/sign-up");
    assert.equal(signup.searchParams.get("ref"), token);
    assert.equal(signup.searchParams.get("utm_source"), "referral");
  });
});

describe("pricing demo links", () => {
  it("names the plan the prospect clicked", () => {
    assert.equal(
      buildPricingDemoUrl("National"),
      "https://calendly.com/matt-openingsignal/openingsignal-demo-remote?plan=national",
    );
  });

  it("gives each plan its own link", () => {
    assert.notEqual(buildPricingDemoUrl("Enterprise"), buildPricingDemoUrl("National"));
  });
});
