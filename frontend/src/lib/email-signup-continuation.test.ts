import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isAuthUserAlreadyExistsError,
  isDuplicateSignUpWithoutSession,
  resolveEmailSignupContinuation,
} from "./email-signup-continuation";

describe("isAuthUserAlreadyExistsError", () => {
  it("matches GoTrue already-registered errors", () => {
    assert.equal(
      isAuthUserAlreadyExistsError({
        message: "User already registered",
        status: 422,
      }),
      true
    );
    assert.equal(
      isAuthUserAlreadyExistsError({
        message: "A user with this email address has already been registered",
        code: "email_exists",
      }),
      true
    );
    assert.equal(
      isAuthUserAlreadyExistsError({ code: "user_already_exists" }),
      true
    );
  });

  it("ignores unrelated auth failures", () => {
    assert.equal(
      isAuthUserAlreadyExistsError({ message: "Invalid login credentials" }),
      false
    );
    assert.equal(isAuthUserAlreadyExistsError(null), false);
  });
});

describe("isDuplicateSignUpWithoutSession", () => {
  it("detects the empty-identities duplicate signup response", () => {
    assert.equal(
      isDuplicateSignUpWithoutSession({
        user: { identities: [] },
        session: null,
      }),
      true
    );
  });

  it("ignores a real pending confirmation", () => {
    assert.equal(
      isDuplicateSignUpWithoutSession({
        user: { identities: [{ id: "email" }] },
        session: null,
      }),
      false
    );
  });
});

describe("resolveEmailSignupContinuation", () => {
  it("uses a session from a successful first signup", () => {
    assert.deepEqual(
      resolveEmailSignupContinuation({
        error: null,
        data: { user: { identities: [{ id: "email" }] }, session: { access_token: "t" } },
        allowExistingPasswordSignIn: true,
      }),
      { action: "use-session" }
    );
  });

  it("signs in when migrate signup hits an existing email", () => {
    assert.deepEqual(
      resolveEmailSignupContinuation({
        error: { message: "User already registered" },
        data: null,
        allowExistingPasswordSignIn: true,
      }),
      { action: "sign-in-existing" }
    );
    assert.deepEqual(
      resolveEmailSignupContinuation({
        error: null,
        data: { user: { identities: [] }, session: null },
        allowExistingPasswordSignIn: true,
      }),
      { action: "sign-in-existing" }
    );
  });

  it("does not sign in existing users on the public signup form", () => {
    assert.deepEqual(
      resolveEmailSignupContinuation({
        error: { message: "User already registered" },
        data: null,
        allowExistingPasswordSignIn: false,
      }),
      { action: "fail", error: { message: "User already registered" } }
    );
  });

  it("asks for email confirmation when there is no session", () => {
    assert.deepEqual(
      resolveEmailSignupContinuation({
        error: null,
        data: { user: { identities: [{ id: "email" }] }, session: null },
        allowExistingPasswordSignIn: true,
      }),
      { action: "confirm-email" }
    );
  });
});
