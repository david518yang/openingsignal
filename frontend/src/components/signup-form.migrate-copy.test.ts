import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const MIGRATE_SIGNUP_SOURCES = [
  join(here, "signup-form.tsx"),
  join(here, "../app/migrate/page.tsx"),
];

const FORBIDDEN_COPY = [
  "Toast Tab login",
  "move your subscription",
  "Create a new account with email or Google",
  "We'll move your subscription onto this account shortly",
];

describe("migrate signup copy", () => {
  it("does not render the Toast Tab / subscription-transfer subtitle", () => {
    for (const path of MIGRATE_SIGNUP_SOURCES) {
      const source = readFileSync(path, "utf8");

      for (const phrase of FORBIDDEN_COPY) {
        assert.equal(
          source.includes(phrase),
          false,
          `${path} still contains ${JSON.stringify(phrase)}`
        );
      }
    }
  });

  it("signs email/password accounts into the transfer step", () => {
    const signup = readFileSync(join(here, "signup-form.tsx"), "utf8");
    const migratePage = readFileSync(join(here, "../app/migrate/page.tsx"), "utf8");
    assert.equal(signup.includes("signInWithPassword"), true);
    assert.equal(signup.includes('window.location.replace("/migrate")'), true);
    assert.equal(migratePage.includes("onAuthStateChange"), true);
  });
});
