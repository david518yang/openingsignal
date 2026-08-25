import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decideOAuthUserCreation,
  isOAuthSignupProvider,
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

  it("allows the controlled email signup path", () => {
    assert.equal(isOAuthSignupProvider("email"), false);
    assert.equal(isOAuthSignupProvider(""), false);
    assert.equal(isOAuthSignupProvider(null), false);
    assert.deepEqual(decideOAuthUserCreation("email"), { allowed: true });
  });
});
