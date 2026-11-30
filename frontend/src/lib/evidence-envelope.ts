/**
 * Scrapers wrap the thing they fetched inside a named envelope, and the facts a
 * reader wants sit one level down:
 *
 *   { found: true, record: { application_id, status, received_date }, source_url }
 *   { maps_found: true, recon: { has_website, rating, social_media[] } }
 *
 * Every hand-written evidence card reads the top level, so these payloads draw a
 * card with nothing on it. Measured across all 30,477 prod evidence rows, five
 * distinct envelope keys carry facts that nothing in the frontend ever reads.
 *
 * Hoist them once, at the API boundary, so every downstream reader sees flat
 * fields. `collectBucketRecords` already merges `record` this way for bucketed
 * cards; this gives every card the same view of every envelope.
 */

/**
 * Envelopes whose contents are evidence about the business.
 *
 * Deliberately an allowlist, not "any nested object". Three nested keys carry
 * facts and are still excluded, because hoisting them would put something on a
 * customer card that has not earned the place:
 *
 * - `lead_context` (1,523 rows) is a copy of our own lead row — name, address,
 *   operational_status. Printing it back would read as corroboration when it is
 *   only the query we asked with.
 * - `google_maps_match` (128 rows) and `serper_place` (22 rows) are candidate
 *   matches from a name search that have not passed the geo gate. A wrong-Maps
 *   match is a known failure mode; promoting one to evidence would launder it.
 *
 * `extraction`, `maps` and `latest_inspection` are omitted for the opposite
 * reason — their cards already read them where they sit.
 */
const EVIDENCE_ENVELOPE_KEYS = [
  // The shared public-records helper's wrapper. 1,442 rows, 8 sources.
  "record",
  // web_presence's web-recon block: website, rating, review count, socials.
  "recon",
  // The business's own site: url, title, emails, phones, ordering platforms.
  "website_scrape",
  // Verbatim source rows kept beside a parsed summary.
  "raw_abc_row",
  "primary_permit",
  "business_registration",
] as const;

/**
 * Fields inside an envelope that describe how we decided, not what we found.
 *
 * `recon.reasoning` is a paragraph of model prose ("Multiple strong signals:
 * active Yelp listing…"). It is internal analysis, and customer evidence must
 * not carry it, so it does not come up with the facts around it.
 */
const INTERNAL_ENVELOPE_FIELDS = new Set([
  "reasoning",
  "confidence",
  "status_votes",
  "_derived_from",
  "classifier_failed",
  "relevant_count",
  "total_count",
]);

function hoistableFields(
  inner: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(inner)) {
    if (INTERNAL_ENVELOPE_FIELDS.has(key)) continue;
    out[key] = value;
  }

  return out;
}

/**
 * Flatten every known evidence envelope in a payload.
 *
 * The wrapper's own keys survive — they carry `source_url`, `jurisdiction` and
 * `opening_signal`. The envelope wins a collision, because it holds the fetched
 * fact and the wrapper is only what it arrived in.
 */
export function unwrapEvidenceEnvelopes(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload.map(unwrapEvidenceEnvelopes);

  if (!payload || typeof payload !== "object") return payload;

  const outer = payload as Record<string, unknown>;
  let flattened: Record<string, unknown> | null = null;

  for (const key of EVIDENCE_ENVELOPE_KEYS) {
    const inner = outer[key];

    if (!inner || typeof inner !== "object" || Array.isArray(inner)) continue;
    const base: Record<string, unknown> = flattened ?? { ...outer };
    delete base[key];
    flattened = { ...base, ...hoistableFields(inner as Record<string, unknown>) };
  }

  return flattened ?? payload;
}

/** Previous name, kept so existing call sites and tests read unambiguously. */
export const unwrapRecordEnvelope = unwrapEvidenceEnvelopes;
