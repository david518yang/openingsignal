import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAuthCallbackHref,
  decideOAuthUserCreation,
  isOAuthSignupProvider,
  normalizeOAuthSignupUnlock,
  OAUTH_REJECT_CLEANUP_TABLES,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
  shouldBounceOAuthReturnToCallback,
  shouldDetectOAuthSessionInUrl,
  shouldRejectMintedOAuthUser,
} from "./oauth-signup-policy";

describe("OAuth cannot mint new users", () => {
  it("rejects first-time Google and other OAuth providers", () => {
    assert.equal(isOAuthSignupProvider("google"), true);
    assert.equal(isOAuthSignupProvider("Google"), true);
    assert.deepEqual(decideOAuthUserCreation("google"), {
      allowed: false,
      error: OAUTH_SIGNUP_BLOCKED_MESSAGE,
    });
    assert.equal(decideOAuthUserCreation("apple").allowed, false);
  });

  it("allows Google when the demo or migration unlock is present", () => {
    assert.equal(normalizeOAuthSignupUnlock("demo"), "demo");
    assert.equal(normalizeOAuthSignupUnlock("Migration"), "migration");
    assert.equal(normalizeOAuthSignupUnlock("team"), null);
    assert.deepEqual(decideOAuthUserCreation("google", { unlock: "demo" }), {
      allowed: true,
    });
    assert.deepEqual(
      decideOAuthUserCreation("google", { unlock: "migration" }),
      { allowed: true }
    );
    assert.deepEqual(decideOAuthUserCreation("google", { unlock: "team" }), {
      allowed: false,
      error: OAUTH_SIGNUP_BLOCKED_MESSAGE,
    });
  });

  it("allows the controlled email signup path", () => {
    assert.equal(isOAuthSignupProvider("email"), false);
    assert.equal(isOAuthSignupProvider(""), false);
    assert.equal(isOAuthSignupProvider(null), false);
    assert.deepEqual(decideOAuthUserCreation("email"), { allowed: true });
  });

  it("puts the OAuth unlock on the auth callback URL", () => {
    assert.equal(
      buildAuthCallbackHref("https://www.openingsignal.com", {
        unlock: "migration",
      }),
      "https://www.openingsignal.com/auth/callback?unlock=migration"
    );
    assert.equal(
      buildAuthCallbackHref("https://www.openingsignal.com"),
      "https://www.openingsignal.com/auth/callback"
    );
  });
});

describe("OAuth Site URL /?code= must not bypass the callback guard", () => {
  it("bounces homepage and other pages with ?code= to /auth/callback", () => {
    assert.equal(
      shouldBounceOAuthReturnToCallback("/", "code=abc&state=1"),
      true
    );
    assert.equal(
      shouldBounceOAuthReturnToCallback("/", new URLSearchParams("code=abc")),
      true
    );
    assert.equal(
      shouldBounceOAuthReturnToCallback("/pricing", "?code=abc"),
      true
    );
    assert.equal(
      shouldBounceOAuthReturnToCallback("/", "access_token=tok"),
      true
    );
  });

  it("does not bounce /auth/callback or pages without an OAuth return", () => {
    assert.equal(
      shouldBounceOAuthReturnToCallback("/auth/callback", "code=abc"),
      false
    );
    assert.equal(
      shouldBounceOAuthReturnToCallback("/auth/callback/", "?code=abc"),
      false
    );
    assert.equal(shouldBounceOAuthReturnToCallback("/", ""), false);
    assert.equal(shouldBounceOAuthReturnToCallback("/", "utm_source=demo"), false);
  });

  it("only detects the session in the URL on /auth/callback", () => {
    assert.equal(shouldDetectOAuthSessionInUrl("/auth/callback"), true);
    assert.equal(shouldDetectOAuthSessionInUrl("/auth/callback/"), true);
    assert.equal(shouldDetectOAuthSessionInUrl("/"), false);
    assert.equal(shouldDetectOAuthSessionInUrl("/sign-in"), false);
  });
});

describe("shouldRejectMintedOAuthUser", () => {
  const recent = new Date().toISOString();
  const old = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  it("rejects a brand-new Google user with no unlock", () => {
    assert.deepEqual(
      shouldRejectMintedOAuthUser({
        provider: "google",
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }),
      { reject: true, error: OAUTH_SIGNUP_BLOCKED_MESSAGE }
    );
  });

  it("allows Matt demo / migrate unlock and email identities", () => {
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        unlock: "demo",
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }).reject,
      false
    );
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "email",
        createdAt: recent,
        hasNonOAuthIdentity: true,
        hasPaidAccess: false,
      }).reject,
      false
    );
  });

  it("/sign-in Google first-timers cannot stick without demo unlock", () => {
    // login-form.tsx on /sign-in does not call rememberSignUpUnlock.
    const loginPageUnlock = null;
    assert.deepEqual(decideOAuthUserCreation("google", { unlock: loginPageUnlock }), {
      allowed: false,
      error: OAUTH_SIGNUP_BLOCKED_MESSAGE,
    });
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        unlock: loginPageUnlock,
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }).reject,
      true
    );
    assert.deepEqual(OAUTH_REJECT_CLEANUP_TABLES, [
      "signup_notification_state",
      "profiles",
    ]);
  });

  it("/sign-up and /migrate Google may mint only with demo or migration unlock", () => {
    // signup-form.tsx oauthUnlock() for variant demo | migration
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        unlock: "demo",
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }).reject,
      false
    );
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        unlock: "migration",
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }).reject,
      false
    );
  });

  it("does not delete existing or paid Google users", () => {
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        createdAt: old,
        hasNonOAuthIdentity: false,
        hasPaidAccess: false,
      }).reject,
      false
    );
    assert.equal(
      shouldRejectMintedOAuthUser({
        provider: "google",
        createdAt: recent,
        hasNonOAuthIdentity: false,
        hasPaidAccess: true,
      }).reject,
      false
    );
  });
});


describe("Salesforce callbacks remain separate from Supabase sign-in", () => {
  it("preserves registered Salesforce and HubSpot callback paths", () => {
    for (const path of [
      "/integrations/salesforce/callback",
      "/api/integrations/salesforce/callback",
      "/integrations/hubspot/callback",
      "/api/integrations/hubspot/callback",
      "/integrations/twenty/callback",
      "/api/integrations/twenty/callback",
    ]) {
      assert.equal(shouldBounceOAuthReturnToCallback(path, "code=salesforce-code&state=state"), false);
      assert.equal(shouldDetectOAuthSessionInUrl(path), false);
    }
  });
});
