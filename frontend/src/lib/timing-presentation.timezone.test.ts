import assert from "node:assert/strict";
import test from "node:test";
import type { Restaurant } from "./api";

// The module builds its formatter when it loads, so the time zone comes first.
process.env.TZ = "America/Los_Angeles";

test("the map popup names the month of the stored day for a customer in the US", async () => {
  const { formatPinOpeningDate } = await import("./timing-presentation");

  const lead = {
    id: "window-from-the-first",
    operational_status: "pre_open",
    estimated_opening_start: "2099-02-01",
    estimated_opening_end: "2099-03-31",
    opening_estimate_json: { primary_basis: "permit-based" },
  } as Restaurant;

  assert.equal(formatPinOpeningDate(lead), "Feb 2099");
});
