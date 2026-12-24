import assert from "node:assert/strict";
import { mock, test } from "node:test";

mock.module("server-only", { namedExports: {} });

const { mergeEvidenceRows } = await import("../src/lib/restaurant-evidence-server.ts");

const pending = { inspection_date: "1900-01-01T00:00:00.000", source_event_date: "1900-01-01T00:00:00+00:00", grade: null };
const visit = { inspection_date: "2026-11-05T00:00:00.000", source_event_date: "2026-11-05T00:00:00+00:00", grade: "A" };

const row = (id, collected_at, raw_data) =>
  ({ id, restaurant_id: "r", source: "health_inspection", collected_at, raw_data });

// Shape of New York's register row on On Lab (edb84945).
const register = {
  source: "nyc_dohmh",
  facility_name: "ON LAB",
  last_inspection_date: "1900-01-01T00:00:00.000",
  first_inspection_date: "1900-01-01T00:00:00.000",
  source_event_date: "1900-01-01T00:00:00+00:00",
};

test("a place New York has not inspected yet has no inspection row", () => {
  const permit = { id: "2", restaurant_id: "r", source: "health_permit", collected_at: "2026-12-08", raw_data: { status: "Pending" } };

  for (const raw of [{ ...register, inspections: [pending] }, register]) {
    assert.deepEqual(Object.keys(mergeEvidenceRows([row("1", "2026-12-08", raw), permit])), ["health_permit"]);
  }
});

// Mandato Fruits & Grocery (296b9412): the register is all that we have, and it is a true early signal.
test("the only row of a card stays, without the placeholder day", () => {
  const merged = mergeEvidenceRows([row("1", "2026-12-08", { ...register, inspections: [pending] })]);

  assert.equal(merged.health_inspection.facility_name, "ON LAB");
  assert.doesNotMatch(JSON.stringify(merged), /1900/);
});

test("a real visit stays when the placeholder goes", () => {
  const same = mergeEvidenceRows([row("1", "2026-12-08", { ...register, inspections: [pending, visit] })]);
  assert.deepEqual(JSON.parse(JSON.stringify(same)).health_inspection.inspections, [visit]);

  const older = mergeEvidenceRows([
    row("2", "2026-12-08", { ...register, inspections: [pending] }),
    row("1", "2026-11-06", { source: "nyc_dohmh", inspections: [visit] }),
  ]);

  assert.deepEqual(JSON.parse(JSON.stringify(older)).health_inspection.inspections, [visit]);
});
