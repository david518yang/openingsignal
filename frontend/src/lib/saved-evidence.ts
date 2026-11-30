import { unwrapEvidenceEnvelopes } from "./evidence-envelope";

/** Read known saved envelopes; never hoist search candidates or lead_context. */
export function savedEvidenceRecords(value: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 12 || value == null) return [];

  if (typeof value === "string") {
    try { return savedEvidenceRecords(JSON.parse(value), depth + 1); }
    catch { return []; }
  }

  if (Array.isArray(value)) return value.flatMap((item) => savedEvidenceRecords(item, depth + 1));

  if (typeof value !== "object") return [];
  const outer = value as Record<string, unknown>;

  if (outer.revoked_at) return [];

  if (outer.raw_data != null) {
    const { raw_data, ...metadata } = outer;

    return savedEvidenceRecords(raw_data, depth + 1).map((record) => ({ ...metadata, ...record }));
  }

  const flat = unwrapEvidenceEnvelopes(outer) as Record<string, unknown>;

  if (flat.revoked_at) return [];

  return flat === outer ? [flat] : savedEvidenceRecords(flat, depth + 1);
}
