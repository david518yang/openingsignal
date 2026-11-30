import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareOfficialFilings,
  isFiledWithinDays,
  isOfficialFilingSort,
  officialFilingLabel,
} from "@/lib/official-filing-sort";

test("filing sort applies to unordered responses and ignores ingestion priority", () => {
  const rows = [
    { id: "a", latest_official_filing_date: null, created_at: "2026-09-04" },
    { id: "b", latest_official_filing_date: "2026-08-02" },
    { id: "c", latest_official_filing_date: "2026-09-02" },
    { id: "d", latest_official_filing_date: "2026-09-02" },
    { id: "e", latest_official_filing_date: "invalid" },
  ];

  assert.deepEqual(rows.sort(compareOfficialFilings).map(row => row.id), ["d", "c", "b", "e", "a"]);
});

test("undated leads follow even pre-1970 filings", () => {
  assert.ok(compareOfficialFilings({ id: "a" }, { id: "b", latest_official_filing_date: "1968-01-01" }) > 0);
});

test("the visible sort date uses UTC and honestly labels missing dates", () => {
  assert.equal(officialFilingLabel("2026-09-02"), "Official filing · Sep 2, 2026");
  assert.equal(officialFilingLabel(null), "No dated official filing");
  assert.equal(officialFilingLabel("invalid"), "No dated official filing");
});

test("Recently Updated is the official filing sort; Latest permit date remains an alias", () => {
  assert.equal(isOfficialFilingSort("recently_updated"), true);
  assert.equal(isOfficialFilingSort("latest_permit_date"), true);
  assert.equal(isOfficialFilingSort("lead_priority"), false);
});

test("Added this week keeps filings dated in the last 7 days only", () => {
  const now = Date.parse("2026-11-13T15:00:00Z");
  assert.equal(isFiledWithinDays("2026-11-13", 7, now), true);
  assert.equal(isFiledWithinDays("2026-11-06", 7, now), true);
  assert.equal(isFiledWithinDays("2026-11-05", 7, now), false);
  assert.equal(isFiledWithinDays("2026-11-14", 7, now), false);
  assert.equal(isFiledWithinDays(null, 7, now), false);
  assert.equal(isFiledWithinDays("invalid", 7, now), false);
});
