/**
 * Scrapers that write through the shared public-records helper wrap the record
 * they fetched:
 *
 *   { found: true, record: { application_id, status, received_date, ... },
 *     source_url, opening_signal, jurisdiction, quality_gate }
 *
 * The facts a reader wants sit inside `record`. Every hand-written evidence
 * card reads the top level, so these payloads render as a card with nothing on
 * it — 1,506 prod rows across `abc_licenses`, `planning`, `health_plan_check`,
 * `health_inspection`, `building_permits`, `business_license` and `fbn_filing`.
 *
 * Hoist `record` once, at the API boundary, so every downstream reader sees
 * flat fields. `collectBucketRecords` already merges this way for bucketed
 * cards; this gives the hand-written cards the same view.
 */
export function unwrapRecordEnvelope(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload.map(unwrapRecordEnvelope);
  if (!payload || typeof payload !== "object") return payload;
  const outer = payload as Record<string, unknown>;
  const inner = outer.record;
  if (!inner || typeof inner !== "object" || Array.isArray(inner)) return payload;
  const wrapper = { ...outer };
  delete wrapper.record;
  // The wrapper's keys are kept — they carry `source_url`, `jurisdiction` and
  // `opening_signal`. The record wins a collision, because it is the fetched
  // fact and the wrapper is only the envelope around it.
  return { ...wrapper, ...(inner as Record<string, unknown>) };
}
