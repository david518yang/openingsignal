import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPricingDemoUrl } from "./demo-links";

test("pricing demo link names the plan the prospect clicked", () => {
  const url = new URL(buildPricingDemoUrl("National"));

  assert.equal(url.origin + url.pathname, "https://calendly.com/matt-openingsignal/openingsignal-demo-remote");
  assert.equal(url.searchParams.get("utm_medium"), "pricing");
  assert.equal(url.searchParams.get("utm_content"), "national");
});

test("each plan gets its own demo link", () => {
  assert.notEqual(buildPricingDemoUrl("Enterprise"), buildPricingDemoUrl("National"));
});
