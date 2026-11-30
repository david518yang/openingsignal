import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countLeadsByArea } from "./coverage-live-counts";

describe("countLeadsByArea", () => {
  it("counts a shared ZIP in both areas and only recent rows as new", () => {
    const areas = [
      { id: "a", zipPoints: [{ zip: "90001" }, { zip: "90002" }] },
      { id: "b", zipPoints: [{ zip: "90002" }, { zip: "90003" }] },
    ];

    const counts = countLeadsByArea(
      areas,
      [
        { zip_code: "90001", first_display_eligible_at: "2026-10-20T00:00:00Z" },
        { zip_code: "90002-1234", first_display_eligible_at: "2026-10-27T00:00:00Z" },
        { zip_code: "90003", first_display_eligible_at: "2026-08-01T00:00:00Z" },
        { zip_code: "90003", first_display_eligible_at: null },
        { zip_code: "10001", first_display_eligible_at: "2026-10-27T00:00:00Z" },
        { zip_code: null, first_display_eligible_at: null },
      ],
      new Date("2026-10-28T12:00:00Z"),
    );

    assert.deepEqual(counts, {
      a: { visible: 2, new30: 2, asOf: "2026-10-28" },
      b: { visible: 3, new30: 1, asOf: "2026-10-28" },
    });
  });
});
