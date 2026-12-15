import assert from "node:assert/strict";
import { test } from "node:test";
import type { CsvExportQuota } from "./csv-export-quota";
import { exportUsage } from "./csv-export-usage";

const quota = (limit: number | null, used: number, resetsAt = "2027-01-01T00:00:00+00:00"): CsvExportQuota => ({
  limit,
  used,
  remaining: limit === null ? null : Math.max(limit - used, 0),
  resets_at: resetsAt,
});

test("a spent cap is out, and saved leads are all over", () => {
  const usage = exportUsage(quota(100, 100), 12);

  assert.equal(usage.tone, "out");
  assert.equal(usage.usedFraction, 1);
  assert.equal(usage.savedFraction, 0);
  assert.equal(usage.overBy, 12);
});

test("more saved leads than are left is low, and the saved bar stops at the cap", () => {
  const usage = exportUsage(quota(100, 70), 45);

  assert.equal(usage.tone, "low");
  assert.equal(usage.overBy, 15);
  assert.equal(usage.usedFraction + usage.savedFraction, 1);
});

test("less than a fifth left is low even when the saved leads fit", () => {
  assert.equal(exportUsage(quota(250, 210), 5).tone, "low");
});

test("plenty left is ok", () => {
  const usage = exportUsage(quota(100, 12), 30);

  assert.equal(usage.tone, "ok");
  assert.equal(usage.remaining, 88);
  assert.equal(usage.usedFraction, 0.12);
  assert.equal(usage.savedFraction, 0.3);
  assert.equal(usage.overBy, 0);
  assert.equal(usage.resetsOn, "Jan 1");
});

test("no cap draws no fractions and nothing over", () => {
  const usage = exportUsage(quota(null, 400), 900);

  assert.equal(usage.tone, "uncapped");
  assert.equal(usage.usedFraction, 0);
  assert.equal(usage.overBy, 0);
});

test("a bad reset date leaves the reset text empty", () => {
  assert.equal(exportUsage(quota(100, 0, "soon"), 0).resetsOn, "");
});
