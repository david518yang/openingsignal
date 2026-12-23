import assert from "node:assert/strict";
import { test } from "node:test";
import {
  METRO_PLAN_LIMITS,
  monthlyEnrichmentLimit,
  nextMetroPlan,
  parsePlanTier,
} from "@/lib/plan-limits";
import { resolveZipLimit, resolveZipLimitPolicy } from "@/lib/zip-limits";

test("metro plans: 1, 5 and unlimited metros", () => {
  assert.equal(METRO_PLAN_LIMITS.local.metros, 1);
  assert.equal(METRO_PLAN_LIMITS.regional.metros, 5);
  assert.equal(METRO_PLAN_LIMITS.national.metros, Infinity);
});

test("enrichment caps: Local 10, Regional 50, National 100", () => {
  assert.equal(monthlyEnrichmentLimit("local"), 10);
  assert.equal(monthlyEnrichmentLimit("regional"), 50);
  assert.equal(monthlyEnrichmentLimit("national"), 100);
});

test("old plans keep their enrichment caps", () => {
  assert.equal(monthlyEnrichmentLimit("pro"), 10);
  assert.equal(monthlyEnrichmentLimit("basic"), 10);
  assert.equal(monthlyEnrichmentLimit("trial"), 10);
  assert.equal(monthlyEnrichmentLimit("max"), 30);
  assert.equal(monthlyEnrichmentLimit("team"), 15);
  assert.equal(monthlyEnrichmentLimit("free"), 5);
  assert.equal(monthlyEnrichmentLimit(null), 5);
  assert.equal(monthlyEnrichmentLimit("admin"), Infinity);
  assert.equal(monthlyEnrichmentLimit("max", { hasTeam: true }), 15);
  assert.equal(monthlyEnrichmentLimit("pro", { unlimited: true }), Infinity);
  assert.equal(monthlyEnrichmentLimit("local", { unlimited: true }), Infinity);
});

test("old plans keep their ZIP caps and basis", () => {
  assert.deepEqual(resolveZipLimitPolicy({ tier: "pro" }), { limit: 30, basis: "lifetime", tier: "pro" });
  assert.deepEqual(resolveZipLimitPolicy({ tier: "max" }), { limit: Infinity, basis: "current", tier: "max" });
  assert.equal(resolveZipLimit({ tier: "basic" }), 30);
  assert.equal(resolveZipLimit({ tier: "trial" }), 10);
});

test("metro plans have no ZIP count cap; the metro cap applies instead", () => {
  assert.deepEqual(resolveZipLimitPolicy({ tier: "local" }), { limit: Infinity, basis: "lifetime", tier: "local" });
  assert.deepEqual(resolveZipLimitPolicy({ tier: " Regional " }), { limit: Infinity, basis: "lifetime", tier: "regional" });
  assert.deepEqual(resolveZipLimitPolicy({ tier: "national" }), { limit: Infinity, basis: "current", tier: "national" });
  // A team does not lift the metro cap; the server lifts it for a current Enterprise team.
  assert.equal(resolveZipLimitPolicy({ tier: "local", hasTeam: true }).tier, "local");
  assert.equal(resolveZipLimitPolicy({ tier: "pro", hasTeam: true }).tier, "team");
});

test("plan keys parse case-insensitively and reject unknown values", () => {
  assert.equal(parsePlanTier(" LOCAL "), "local");
  assert.equal(parsePlanTier("enterprise"), null);
  assert.equal(parsePlanTier(null), null);
  assert.equal(nextMetroPlan("local"), "regional");
  assert.equal(nextMetroPlan("regional"), "national");
  assert.equal(nextMetroPlan("national"), null);
});
