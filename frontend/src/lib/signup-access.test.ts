import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEMO_SIGNUP_UTM_CAMPAIGN,
  DEMO_SIGNUP_UTM_MEDIUM,
  DEMO_SIGNUP_UTM_SOURCE,
  MIGRATION_SIGNUP_UTM_SOURCE,
  isDemoSignupUtm,
  isMigrationSignupParam,
  isMigrationSignupUtm,
  resolveSignUpAccess,
  resolveSignupUnlockFromLocation,
} from "./signup-access";

describe("resolveSignUpAccess", () => {
  it("denies open self-serve with no unlock params", () => {
    assert.equal(resolveSignUpAccess({}), null);
    assert.equal(resolveSignUpAccess({ utmSource: "google" }), null);
    assert.equal(resolveSignUpAccess({ ref: "not-a-token" }), null);
    assert.equal(resolveSignUpAccess({ team: "foo" }), null);
  });

  it("allows Matt demo UTM (case-insensitive) and stored demo unlock", () => {
    assert.equal(DEMO_SIGNUP_UTM_SOURCE, "demo");
    assert.equal(DEMO_SIGNUP_UTM_MEDIUM, "sales");
    assert.equal(DEMO_SIGNUP_UTM_CAMPAIGN, "matt_demo");
    assert.equal(isDemoSignupUtm("demo"), true);
    assert.equal(isDemoSignupUtm("Demo"), true);
    assert.equal(isDemoSignupUtm("google"), false);
    assert.equal(
      resolveSignUpAccess({ utmSource: DEMO_SIGNUP_UTM_SOURCE }),
      "demo"
    );
    assert.equal(resolveSignUpAccess({ utmSource: "Demo" }), "demo");
    assert.equal(resolveSignUpAccess({ storedUnlock: "demo" }), "demo");
  });

  it("allows account-migration UTM, migrate param, and stored unlock", () => {
    assert.equal(MIGRATION_SIGNUP_UTM_SOURCE, "migration");
    assert.equal(isMigrationSignupUtm("migration"), true);
    assert.equal(isMigrationSignupParam("1"), true);
    assert.equal(isMigrationSignupParam("account"), true);
    assert.equal(
      resolveSignUpAccess({ utmSource: MIGRATION_SIGNUP_UTM_SOURCE }),
      "migration"
    );
    assert.equal(resolveSignUpAccess({ migrate: "1" }), "migration");
    assert.equal(resolveSignUpAccess({ storedUnlock: "migration" }), "migration");
  });

  it("allows a real team UUID, not ?team=foo", () => {
    assert.equal(
      resolveSignUpAccess({ team: "2f1b0a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b" }),
      "team"
    );
  });

  it("allows an optional leftover demo token in addition to the UTM link", () => {
    assert.equal(
      resolveSignUpAccess({ demo: "abcd1234abcd1234abcd1234abcd1234" }),
      "demo"
    );
  });

  it("allows referral tokens from URL (not bare os_ref)", () => {
    assert.equal(
      resolveSignUpAccess({ ref: "abcd1234abcd1234" }),
      "referral"
    );
    assert.equal(resolveSignUpAccess({ storedUnlock: "referral" }), "referral");
  });

  it("prefers team over demo/referral when both present", () => {
    assert.equal(
      resolveSignUpAccess({
        team: "2f1b0a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
        demo: "abcd1234abcd1234abcd1234abcd1234",
        utmSource: "demo",
        ref: "abcd1234abcd1234",
      }),
      "team"
    );
  });
});

describe("migration routing before profile initialization", () => {
  it("recognizes /migrate even for an already signed-in account", () => {
    assert.equal(resolveSignupUnlockFromLocation("/migrate", ""), "migration");
    assert.equal(resolveSignupUnlockFromLocation("/migrate/", "?utm_source=demo"), "migration");
  });

  it("preserves migration through Google/email callback and sign-in links", () => {
    assert.equal(resolveSignupUnlockFromLocation("/auth/callback", "?code=test&unlock=migration"), "migration");
    assert.equal(resolveSignupUnlockFromLocation("/sign-in", "?migrate=1"), "migration");
    assert.equal(resolveSignupUnlockFromLocation("/sign-up", "?utm_source=migration"), "migration");
  });

  it("does not open ordinary Google sign-in", () => {
    assert.equal(resolveSignupUnlockFromLocation("/sign-in", ""), null);
    assert.equal(resolveSignupUnlockFromLocation("/auth/callback", "?unlock=invalid"), null);
    assert.equal(resolveSignupUnlockFromLocation("/sign-in", "?unlock=migration"), null);
  });
});
