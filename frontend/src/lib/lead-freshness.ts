import type { Restaurant } from "@/lib/api";

type FreshnessFields = Pick<
  Restaurant,
  "analysis_generated_at" | "latest_official_filing_date" | "signals_updated_at" | "updated_at"
>;

/**
 * When we last learned something about a lead: its newest signal, brief or official filing.
 *
 * `updated_at` also moves when a sync or a cleanup touches the row, so it counts
 * only when the lead has none of the three. A day that is still to come is a typing
 * error in a filing, not news.
 */
export function leadFreshness(lead: FreshnessFields, now = new Date()): string | null {
  let newest: string | null = null;
  let newestAt = -Infinity;

  for (const value of [lead.signals_updated_at, lead.analysis_generated_at, lead.latest_official_filing_date]) {
    const at = value ? Date.parse(value) : Number.NaN;

    if (value && at <= now.getTime() && at > newestAt) {
      newest = value;
      newestAt = at;
    }
  }

  return newest ?? lead.updated_at ?? null;
}
