import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { collectBucketRecords } from "../evidenceSourceBuckets";
import { healthRowFacts, healthVisitType } from "../healthRowFacts";

const facts = (payload: Record<string, unknown>) => collectBucketRecords(payload).map(healthRowFacts);

// Shapes of prod rows. "Pre-opening" and "first" were our words, not the department's.
describe("healthRowFacts", () => {
  test("Sugar and Sweets (9e99e36f): the county's type and day, not our sentence", () => {
    assert.deepEqual(facts({
      opening_signal: "King County pre-opening educational inspection 2026-08-27",
      record: { inspection_type: "Educational Inspection", inspection_result: "Complete", inspection_date: "2026-08-27T00:00:00.000" },
    }), ["Educational Inspection on Aug 27, 2026"]);
  });

  test("Sublime Wine (05457381): both real days stay", () => {
    assert.deepEqual(facts({
      opening_signal: "Cincinnati health inspection feed shows first inspection for Sublime Wine, LLC on 2026-06-30",
      first_inspection_date: "2026-06-30",
      latest_inspection_date: "2026-10-26",
    }), ["Health inspection on Jun 30, 2026 and Oct 26, 2026"]);
  });

  test("Taqueria El Noa Noa (8513c01e): the real day, not 1970-01-01", () => {
    assert.deepEqual(facts({
      opening_signal: "Santa Clara County food facility inspection on 1970-01-01",
      source_events: [{ date: "1970-01-01", type: "inspection" }],
      latest_inspection: { date: "20260615", type: "ROUTINE INSPECTION" },
    }), ["Routine inspection on Jun 15, 2026"]);
  });

  test("Shinka (15746115): only the newest visit of the register's list", () => {
    assert.deepEqual(facts({
      latest_inspection: { inspectionDate: "2026-10-14T00:00:00.000Z", inspectionType: "Retail Food" },
      permit_history: [
        { date: "October 14, 2026", purpose: "Routine", inspection_type: "Retail Food" },
        { date: "November 25, 2025", purpose: "Reinspection", inspection_type: "Retail Food" },
      ],
    }), ["Retail Food inspection on Oct 14, 2026"]);
  });

  test("a permit that waits for its inspection is no visit", () => {
    const waiting = {
      opening_signal: "NYC DOHMH new food service permit pending initial inspection; dated 2026-12-03",
      inspection_type: "Pre-permit (Non-operational) / Pending Initial Inspection",
      inspection_date: "1900-01-01T00:00:00.000",
    };

    assert.equal(healthVisitType(waiting), null);
    assert.equal(healthRowFacts(waiting), null);
  });
});
