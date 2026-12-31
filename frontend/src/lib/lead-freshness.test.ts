import assert from "node:assert/strict";
import test from "node:test";
import { leadFreshness } from "./lead-freshness";

const now = new Date("2026-12-31T12:00:00Z");
const updated_at = "2026-12-30T00:00:00Z";

test("the newest signal, brief or filing wins over a row sync", () => {
  const signals_updated_at = "2026-11-02T00:00:00Z";
  const analysis_generated_at = "2026-11-09T00:00:00Z";
  const latest_official_filing_date = "2026-11-20";

  assert.equal(leadFreshness({ updated_at, signals_updated_at }, now), signals_updated_at);
  assert.equal(leadFreshness({ updated_at, signals_updated_at, analysis_generated_at }, now), analysis_generated_at);
  assert.equal(
    leadFreshness({ updated_at, signals_updated_at, analysis_generated_at, latest_official_filing_date }, now),
    latest_official_filing_date
  );
});

test("a day to come, a broken day and a missing day do not count", () => {
  for (const latest_official_filing_date of ["2027-02-01", "not a day", "", null]) {
    assert.equal(leadFreshness({ updated_at, latest_official_filing_date }, now), updated_at);
  }

  assert.equal(leadFreshness({}, now), null);
});
