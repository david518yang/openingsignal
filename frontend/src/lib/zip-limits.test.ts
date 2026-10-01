import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveZipLimit } from "./zip-limits";

test("max tier has no unique ZIP cap", () => {
  assert.equal(resolveZipLimit({ tier: "max" }), Infinity);
  assert.equal(resolveZipLimit({ tier: " MAX " }), Infinity);
});

test("pro and basic keep their unique ZIP caps", () => {
  assert.equal(resolveZipLimit({ tier: "pro" }), 30);
  assert.equal(resolveZipLimit({ tier: "basic" }), 30);
});

test("trialing accounts keep the trial cap regardless of tier", () => {
  assert.equal(
    resolveZipLimit({ tier: "max", subscriptionStatus: "trialing" }),
    10,
  );
});
