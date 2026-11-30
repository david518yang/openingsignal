import assert from "node:assert/strict";
import { test } from "node:test";
import { savedEvidenceRecords } from "./saved-evidence";

test("reads plain, JSON, array, row, and nested known envelopes", () => {
  const value = { url: "https://cafe.example/location" };

  for (const payload of [value, JSON.stringify(value), [value], {raw_data: value}, {record: value}, {recon: {website_scrape: value}}, {raw_data: JSON.stringify([value])}]) {
    assert.equal(savedEvidenceRecords(payload)[0]?.url, value.url);
  }
});

test("keeps row provenance, filters revoked children, and does not hoist candidates", () => {
  const result = savedEvidenceRecords([
    {source: "website", collected_at: "2026-09-01", raw_data: {record: {url: "https://cafe.example"}}},
    {record: {revoked_at: "2026-09-01", url: "https://old.example"}},
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].source, "website");
  assert.equal(result[0].collected_at, "2026-09-01");
  const unknown = {lead_context: {url: "https://candidate.example"}, future_section: {url: "https://future.example"}};
  assert.deepEqual(savedEvidenceRecords(unknown), [unknown]);
  assert.deepEqual(savedEvidenceRecords('{bad json'), []);
});
