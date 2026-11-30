/** Keep database provenance separate from the source's own facts. A date on a
 * bundle must not silently become the date of every licence or permit in it. */
export interface EvidenceRecordMetadata {
  id: string;
  source: string | null;
  collected_at: string | null;
  event_date?: string | null;
  event_type?: string | null;
  event_date_certainty?: string | null;
}

export const EVIDENCE_DETAIL_SELECT =
  "id, restaurant_id, source, raw_data, collected_at, event_date, event_type, event_date_certainty";

/** retail_evidence_prod has no event_* columns; selecting them fails the whole query. */
export const RETAIL_EVIDENCE_DETAIL_SELECT = "id, restaurant_id, source, raw_data, collected_at";

export function attachEvidenceRecord(payload: unknown, row: EvidenceRecordMetadata): unknown {
  if (Array.isArray(payload)) {
    return payload.map((item) => attachEvidenceRecord(item, { ...row, event_date: null, event_type: null, event_date_certainty: null }));
  }

  if (!payload || typeof payload !== "object") return payload;
  const record = payload as Record<string, unknown>;

  const bundled = ["licenses", "active_licenses", "permits", "inspections", "facilities", "records", "articles"]
    .some((key) => Array.isArray(record[key]));

  return {
    ...record,
    collected_at: record.collected_at ?? row.collected_at,
    _evidence_record: {
      id: row.id, source: row.source, collected_at: row.collected_at,
      event_date: row.event_date ?? null, event_type: row.event_type ?? null,
      event_date_certainty: row.event_date_certainty ?? null,
      scope: bundled ? "bundle" : "item",
    },
  };
}
