import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDemoSignupUrl,
  buildReferralDemoUrl,
  buildReferralSignupUrl,
} from "./demo-links";

describe("demo / signup link builders", () => {
  it("builds Matt's reusable demo signup URL with UTM defaults", () => {
    const url = new URL(buildDemoSignupUrl());
    assert.equal(url.pathname, "/sign-up");
    assert.equal(url.searchParams.get("utm_source"), "demo");
    assert.equal(url.searchParams.get("utm_medium"), "sales");
    assert.equal(url.searchParams.get("utm_campaign"), "matt_demo");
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
