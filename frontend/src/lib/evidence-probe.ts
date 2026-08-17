/**
 * Telling a researched fact from a probe that found nothing.
 *
 * The detail panel counts evidence by merged source key but renders only the
 * sources that have something to say. A lead therefore showed "9 evidence
 * sources" and drew three. On a sampled San Diego lead, 10 of its 16 evidence
 * rows were `found: false` — Yelp, TikTok, delivery-menu, bio-link and ABC
 * probes that all came back empty.
 *
 * An absence is legitimate pipeline bookkeeping: it records that we looked, and
 * it stops us paying to look again. It is not something a rep can open and
 * check, and per LEAD_TRIAGE_RULES an absence is never evidence for or against
 * a lead. So it is dropped before the merge, and the count matches the panel.
 */

/**
 * Keys that only describe the lookup itself. A payload made of nothing but
 * these plus `found: false` researched nothing.
 */
const NEGATIVE_PROBE_BOOKKEEPING_KEYS = new Set([
  "found",
  "reason",
  "checked_at",
  "collected_at",
  "status",
  "message",
  "processing_time",
  "count",
  "agency",
  "portal",
  "module",
  "probe",
  "web_presence_checked",
  "query",
  "queries",
  "_method",
  "provider_ok",
  "score",
  "score_floor",
  "coverage",
  "cost_usd",
  "detail",
  "error",
  "attempted_at",
  "retry_cooldown_days",
  "next_check_at",
  "source",
]);

/**
 * True when the payload says `found: false` and carries no researched fact.
 *
 * A payload that reports `found: false` but still holds something real — a
 * non-empty results list, a licence record, an address — is kept: the source
 * did produce something a rep can look at.
 */
export function isEmptyNegativeProbePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  if (record.found !== false) return false;

  for (const [key, value] of Object.entries(record)) {
    if (NEGATIVE_PROBE_BOOKKEEPING_KEYS.has(key)) continue;
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length > 0) return false;
      continue;
    }
    if (typeof value === "object") {
      if (Object.keys(value as Record<string, unknown>).length > 0) return false;
      continue;
    }
    if (typeof value === "string" && value.trim() === "") continue;
    // A researched fact survived the bookkeeping filter — not an empty probe.
    return false;
  }
  return true;
}
