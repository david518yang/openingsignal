import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeToastMigrationEmail, escapeIlikeExact } from "./toast-migration-transfer";

test("migration accepts any normalized email without wildcard matching", () => {
  assert.equal(normalizeToastMigrationEmail(" New.Customer@Example.com "), "new.customer@example.com");
  assert.equal(normalizeToastMigrationEmail(null), "");
  assert.equal(escapeIlikeExact("a_b%c"), "a\\_b\\%c");
});
