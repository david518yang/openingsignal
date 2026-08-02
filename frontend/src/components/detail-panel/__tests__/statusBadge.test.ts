import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { matchesStatusWord } from "@/components/detail-panel/helpers";

describe("matchesStatusWord", () => {
  test('"Inactive" is not a positive "active" status', () => {
    assert.equal(matchesStatusWord("Inactive", "active"), false);
  });

  test("a real status still matches", () => {
    assert.equal(matchesStatusWord("Active", "active"), true);
    assert.equal(matchesStatusWord("Permit Issued", "issued"), true);
  });

  test("multi-word terms match across the space", () => {
    assert.equal(matchesStatusWord("In Review", "in review"), true);
    assert.equal(matchesStatusWord("Approved", "in review"), false);
  });

  test("regex metacharacters in a term are literal, not wildcards", () => {
    // Unescaped, "a.tive" would match "active". Escaped, it matches nothing.
    assert.equal(matchesStatusWord("Active", "a.tive"), false);
    assert.doesNotThrow(() => matchesStatusWord("status (pending)", "(pending"));
  });
});
