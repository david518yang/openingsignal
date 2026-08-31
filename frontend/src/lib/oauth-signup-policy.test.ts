import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAuthCallbackHref,
  decideOAuthUserCreation,
  isOAuthSignupProvider,
  normalizeOAuthSignupUnlock,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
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
