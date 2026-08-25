import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_SIGNUP_UTM_SOURCE, resolveSignUpAccess } from "./signup-access";

describe("resolveSignUpAccess", () => {
  it("denies open self-serve with no unlock params", () => {
    assert.equal(resolveSignUpAccess({}), null);
    assert.equal(resolveSignUpAccess({ utmSource: "google" }), null);
    assert.equal(resolveSignUpAccess({ ref: "not-a-token" }), null);
    assert.equal(resolveSignUpAccess({ team: "foo" }), null);
  });

  it("does not treat utm_source=demo as unlock", () => {
    assert.equal(DEMO_SIGNUP_UTM_SOURCE, "demo");
    assert.equal(resolveSignUpAccess({ utmSource: "demo" }), null);
    assert.equal(resolveSignUpAccess({ utmSource: "Demo" }), null);
    assert.equal(resolveSignUpAccess({ storedUnlock: "demo" }), null);
  });

  it("allows a real team UUID, not ?team=foo", () => {
    assert.equal(
      resolveSignUpAccess({ team: "2f1b0a6e-1c2d-4e5f-8a9b-0c1d2e3f4a5b" }),
      "team"
    );
  });

  it("allows an admin-issued demo token, not a marketing UTM", () => {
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
        ref: "abcd1234abcd1234",
      }),
      "team"
    );
  });
});
