import { test } from "node:test";
import assert from "node:assert/strict";
import { attachEvidenceRecord, EVIDENCE_DETAIL_SELECT } from "@/lib/evidence-record";
import { flattenObjectArrayField } from "@/lib/evidence-flatten";

const row = { id: "proof-1", source: "abc_licenses", collected_at: "2026-09-04", event_date: "2026-09-15", event_type: "hearing", event_date_certainty: "exact" };

test("detail projection preserves typed database event separately from source dates", () => {
  assert.match(EVIDENCE_DETAIL_SELECT, /event_date, event_type, event_date_certainty/);
  const result = attachEvidenceRecord({ source_event_date: "2026-08-01" }, row) as any;
  assert.equal(result.source_event_date, "2026-08-01");
  assert.equal(result._evidence_record.event_date, "2026-09-15");
  assert.equal(result._evidence_record.event_type, "hearing");
  assert.equal(result._evidence_record.scope, "item");
});

test("a bundle date remains provenance and never overwrites its different child dates", () => {
  const raw = { licenses: [{ issue_date: "2026-05-01" }, { hearing_date: "2026-09-12" }] };
  const projected = attachEvidenceRecord(raw, row);
  const flat = flattenObjectArrayField([projected], "licenses", ["_evidence_record"]) as any[];
  assert.equal(flat[0].issue_date, "2026-05-01");
  assert.equal(flat[0].source_event_date, undefined);
  assert.equal(flat[1].hearing_date, "2026-09-12");
  assert.equal(flat[0]._evidence_record.scope, "bundle");
  assert.equal((raw.licenses[0] as any)._evidence_record, undefined);
});

test("array payload does not assign its parent date to individual records", () => {
  const projected = attachEvidenceRecord([{ name: "A" }, { name: "B" }], row) as any[];
  assert.equal(projected[0]._evidence_record.event_date, null);
  assert.equal(projected[1]._evidence_record.id, "proof-1");
});
