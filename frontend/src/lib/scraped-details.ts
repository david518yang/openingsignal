/**
 * Everything the scraper found that the card above did not say.
 *
 * A card shows the four or five fields that matter to a rep skimming a lead.
 * The payload behind it routinely holds twenty — census tract, parcel number,
 * applicant mailing address, the agency's own status codes. Those are real,
 * checkable facts, and until now the only way to read them was to query the
 * evidence table by hand.
 *
 * Pure, so the suppression rules can be unit tested without mounting React.
 */

/** Bookkeeping about the fetch, not facts about the business. */
const INTERNAL_KEYS = new Set([
  "found",
  "source",
  "source_key",
  "source_url",
  "source_portal",
  "source_dataset",
  "evidence_source",
  "collected_at",
  "scraped_at",
  "fetched_at",
  "checked_at",
  "extracted_at",
  "extracted_via",
  "schema_version",
  "taxonomy_version",
  "quality_gate",
  "freshness_state",
  "next_check_at",
  "revoked_at",
  "revoked_reason",
  "discovered_via",
  "_source_of_truth",
  "_restored_at",
  "_date_fields_extracted_at",
  "raw",
  "raw_row",
  "raw_data",
  "html",
  "geometry",
  "georeference",
  "embedding",
  // Search-and-attribution plumbing. The web passes record every query they
  // ran, every candidate they weighed and every candidate they threw away;
  // none of it is a fact about the business. `per_query` alone is set on 2,357
  // web_presence rows, and expanding one printed the scraper's own worklog.
  "per_query",
  "search_metadata",
  "search_queries",
  "queries",
  "query",
  "from_query",
  "result_count",
  "web_results_count",
  "search_quality_score",
  "relevance_filtered",
  "relevance_dropped",
  "relevance_score",
  "website_candidates",
  "rejected_website_candidates",
  "instagram_candidates",
  "rejected_instagram_candidates",
  "candidates",
  "recon",
  "deep_search",
  "classified",
  "page_contents_lens",
  "freshness_audit_run",
  "freshness_tagged_at",
  "stale_reason",
  "maps_found",
  "provider",
  "providers",
  "llm_model",
  "parser",
  "match_type",
  "fallback_match",
  "relevance_decision",
  "_abc_relevance",
  // Page dumps. These hold the scraped article body or the site's own
  // navigation markdown — "[](https://…) 95 ° 0 Saved * Home" — which is
  // markup, not prose, and never belongs on a card.
  "markdown_excerpt",
  "page_contents",
  "page_text",
  "text",
  "body",
  "content",
  "snippet",
  "excerpt",
]);

/** Keys whose value is machine plumbing even when the name looks meaningful. */
function isInternalKey(key: string): boolean {
  if (key.startsWith("_")) return true;
  if (INTERNAL_KEYS.has(key)) return true;
  if (key.endsWith("_is_explicit")) return true;
  if (key.endsWith("_source_field")) return true;
  if (key.endsWith("_date_field")) return true;
  if (key.endsWith("_inferred_from")) return true;
  if (key.endsWith("_basis")) return true;
  // `best_instagram_url`, `best_website_url` and friends are the resolved
  // outputs of the attribution pass — already rendered as links by the card
  // or the Instagram module, so a repeat here is noise.
  if (key.startsWith("best_")) return true;
  if (key.startsWith("rejected_")) return true;
  if (key.endsWith("_candidates")) return true;
  if (key.endsWith("_confidence")) return true;
  return false;
}

function formatLabel(key: string): string {
  const spaced = key.replace(/[_-]+/g, " ").trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]|$)/;

function formatScalar(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toLocaleString("en-US") : null;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lowered = trimmed.toLowerCase();
  if (lowered === "null" || lowered === "undefined" || lowered === "none") {
    return null;
  }
  // Dates arrive in a dozen shapes; show the day, drop the clock noise.
  if (ISO_DATE.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
    }
  }
  return trimmed;
}

/** One row's worth of value, however deeply the portal nested it. */
function formatValue(value: unknown, depth = 0): string | null {
  const scalar = formatScalar(value);
  if (scalar !== null) return scalar;
  if (Array.isArray(value)) {
    if (depth > 1) return `${value.length} items`;
    const parts = value
      .map((entry) => formatValue(entry, depth + 1))
      .filter((part): part is string => Boolean(part));
    if (parts.length === 0) return null;
    return parts.slice(0, 8).join(", ") + (parts.length > 8 ? ` (+${parts.length - 8} more)` : "");
  }
  if (value && typeof value === "object") {
    if (depth > 1) return null;
    const parts = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !isInternalKey(key))
      .map(([key, entry]) => {
        const formatted = formatValue(entry, depth + 1);
        return formatted ? `${formatLabel(key)}: ${formatted}` : null;
      })
      .filter((part): part is string => Boolean(part));
    if (parts.length === 0) return null;
    return parts.slice(0, 6).join(" · ");
  }
  return null;
}

/** Values already printed on the card, normalized for comparison. */
function normalizeForComparison(value: string): string {
  return value.toLowerCase().replace(/[\s,._#-]+/g, "");
}

export interface ScrapedDetailRow {
  key: string;
  label: string;
  value: string;
  url: string | null;
}

/** The remainder of the record, as rows. Pure, so the suppression rules can be
 *  unit tested without mounting React. */
export function scrapedDetailRows(
  record: unknown,
  shown: readonly string[] = [],
  shownValues: readonly (string | null | undefined)[] = []
): ScrapedDetailRow[] {
  if (!record || typeof record !== "object" || Array.isArray(record)) return [];
  const shownKeys = new Set(shown.map((key) => key.toLowerCase()));
  const printed = new Set(
    shownValues
      .filter((value): value is string => Boolean(value))
      .map(normalizeForComparison)
  );
  const out: ScrapedDetailRow[] = [];
  const seen = new Set<string>();

  for (const [key, value] of Object.entries(record as Record<string, unknown>)) {
    if (isInternalKey(key)) continue;
    if (shownKeys.has(key.toLowerCase())) continue;
    const formatted = formatValue(value);
    if (!formatted) continue;
    const comparable = normalizeForComparison(formatted);
    if (printed.has(comparable)) continue;
    // The same fact under two spellings — `address` and `premise_address` —
    // is one fact.
    if (seen.has(comparable)) continue;
    seen.add(comparable);
    const url =
      typeof value === "string" && /^https?:\/\//i.test(value.trim())
        ? value.trim()
        : null;
    out.push({ key, label: formatLabel(key), value: formatted, url });
  }
  return out;
}

