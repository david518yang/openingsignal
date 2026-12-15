import assert from "node:assert/strict";
import { test } from "node:test";
import { applyViewAsTier, parseViewAsTier, VIEW_AS_OPTIONS } from "@/lib/view-as-tier";

test("the setting lists Admin, Local, Regional, National and Enterprise", () => {
  assert.deepEqual(
    VIEW_AS_OPTIONS.map((option) => option.label),
    ["Admin", "Local", "Regional", "National", "Enterprise"]
  );
});

test("an admin sees the tier picked, and admin when nothing is picked", () => {
  assert.equal(applyViewAsTier("admin", "local"), "local");
  assert.equal(applyViewAsTier("admin", "team"), "team");
  assert.equal(applyViewAsTier("admin", null), "admin");
});

test("a non-admin account always sees its own tier", () => {
  assert.equal(applyViewAsTier("local", "national"), "local");
  assert.equal(applyViewAsTier("max", "admin"), "max");
  assert.equal(applyViewAsTier(null, "regional"), null);
});

test("stored values parse to a known option or nothing", () => {
  assert.equal(parseViewAsTier(" Regional "), "regional");
  assert.equal(parseViewAsTier("enterprise"), null);
  assert.equal(parseViewAsTier("max"), null);
  assert.equal(parseViewAsTier(null), null);
});
