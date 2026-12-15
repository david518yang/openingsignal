import assert from "node:assert/strict";
import { test } from "node:test";
import {
  csvExportErrorMessage,
  parseCsvExportQuota,
  quotaAllowsExport,
  quotaRemainingText,
} from "./csv-export-quota";

const quota = (limit: number | null, used: number) =>
  JSON.stringify({ limit, used, remaining: limit === null ? null : Math.max(limit - used, 0), resets_at: "2027-01-01T00:00:00+00:00" });

test("Local has no export, Regional and National show what is left", () => {
  assert.equal(quotaAllowsExport(parseCsvExportQuota(quota(0, 0))), false);
  assert.equal(quotaRemainingText(parseCsvExportQuota(quota(100, 12))), "88 left this month");
  assert.equal(quotaRemainingText(parseCsvExportQuota(quota(250, 250))), "0 left this month");
  assert.equal(quotaAllowsExport(parseCsvExportQuota(quota(250, 250))), true);
});

test("uncapped plans export with no remaining text", () => {
  const parsed = parseCsvExportQuota(quota(null, 40));

  assert.equal(quotaAllowsExport(parsed), true);
  assert.equal(quotaRemainingText(parsed), "");
});

test("a missing or malformed quota hides the button", () => {
  assert.equal(quotaAllowsExport(parseCsvExportQuota("not json")), false);
  assert.equal(quotaAllowsExport(parseCsvExportQuota(JSON.stringify({ limit: "100" }))), false);
});

test("export errors explain the cap and the saved-only rule", () => {
  const over = JSON.stringify({ code: "export_quota_exceeded", remaining: 3, limit: 100, used: 97, requested_new: 10 });

  assert.match(csvExportErrorMessage(403, over), /3 leads left to export this month/);
  assert.match(csvExportErrorMessage(403, JSON.stringify({ code: "export_not_saved" })), /Only saved leads/);
  assert.match(csvExportErrorMessage(403, JSON.stringify({ code: "export_not_in_plan" })), /Upgrade to Regional/);
  assert.equal(csvExportErrorMessage(500, "<html>"), "Could not export CSV. Try again in a moment.");
});
