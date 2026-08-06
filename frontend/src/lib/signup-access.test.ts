import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEMO_SIGNUP_UTM_SOURCE,
  resolveSignUpAccess,
} from "./signup-access";

describe("resolveSignUpAccess", () => {
  it("denies open self-serve with no unlock params", () => {
    assert.equal(resolveSignUpAccess({}), null);
    assert.equal(resolveSignUpAccess({ utmSource: "google" }), null);
    assert.equal(resolveSignUpAccess({ ref: "not-a-token" }), null);
  });

  it("allows team invites", () => {
    assert.equal(resolveSignUpAccess({ team: "abc123" }), "team");
  });

  it("allows Matt demo UTM (case-insensitive)", () => {
    assert.equal(
      resolveSignUpAccess({ utmSource: DEMO_SIGNUP_UTM_SOURCE }),
      "demo"
    );
    assert.equal(resolveSignUpAccess({ utmSource: "Demo" }), "demo");
    assert.equal(resolveSignUpAccess({ storedUnlock: "demo" }), "demo");
  });

  it("allows referral tokens from URL or session unlock (not bare os_ref)", () => {
    assert.equal(
      resolveSignUpAccess({ ref: "abcd1234abcd1234" }),
      "referral"
    );
    assert.equal(resolveSignUpAccess({ storedUnlock: "referral" }), "referral");
  });

  it("prefers team over demo/referral when both present", () => {
    assert.equal(
      resolveSignUpAccess({
        team: "t1",
        utmSource: "demo",
        ref: "abcd1234abcd1234",
      }),
      "team"
    );
  });
});
