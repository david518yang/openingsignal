import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPricingDemoUrl } from "./demo-links";

test("pricing demo link names the plan the prospect clicked", () => {
  const url = new URL(buildPricingDemoUrl("National"));

  assert.equal(url.toString(), "https://calendly.com/matt-openingsignal/openingsignal-demo-remote?plan=national");
});

test("each plan gets its own demo link", () => {
  assert.notEqual(buildPricingDemoUrl("Enterprise"), buildPricingDemoUrl("National"));
});
