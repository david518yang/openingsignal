import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizePublicOrigin } from "./utils";

describe("normalizePublicOrigin", () => {
  it("strips trailing slashes from production app URLs", () => {
    assert.equal(
      normalizePublicOrigin("https://www.openingsignal.com/"),
      "https://www.openingsignal.com"
    );
    assert.equal(
      normalizePublicOrigin("https://www.openingsignal.com//"),
      "https://www.openingsignal.com"
    );
  });

  it("leaves origins without a trailing slash unchanged", () => {
    assert.equal(
      normalizePublicOrigin("https://www.openingsignal.com"),
      "https://www.openingsignal.com"
    );
  });

  it("treats empty values as an empty origin", () => {
    assert.equal(normalizePublicOrigin(""), "");
    assert.equal(normalizePublicOrigin("   "), "");
    assert.equal(normalizePublicOrigin(null), "");
    assert.equal(normalizePublicOrigin(undefined), "");
  });
});
