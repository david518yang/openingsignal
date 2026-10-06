/**
 * Shared, process-wide cache of the customer-visible pin rows.
 *
 * Why this exists (2026-09-11 outage): every map load ran the pins query
 * against Supabase with the user's zip codes expanded into
 * `zip_code IN (...) OR zip_code LIKE '%z%' OR ...` plus PostgREST's
 * `count: "exact"`, which scans `restaurants_prod` twice per request and
 * spills its sort to disk on a Micro instance (work_mem is 3.5 MB). Under
 * batch-lane load that query hit the 8 s `authenticated` statement timeout
 * and the map showed nothing.
 *
 * Food rows are identical for every signed-in user (the RLS policy on
 * `restaurants_prod` is `authenticated -> true`; the only filter is
 * `display_eligible`). `retail_leads_prod` has no authenticated policy, so
 * this cache reads both tables with the service role and tags each row with
 * `lead_kind`. Routes always narrow the cached union via
 * `resolveVisibleLeadKind`: food-only by default, food + retail for explicit
 * `vertical=all`, retail-only for `vertical=retail`. Store-format food rows
 * (`isRetailFormatRow`, e.g. grocery) count as retail, not food. Fetch each
 * eligible set once per warm instance, page by primary key (no sort spill),
 * and do zip, category, ordering, and counting in memory. Concurrent cold
 * requests share one fetch, and a failed refresh serves the last good copy
 * for a bounded window rather than a 500.
 */
import { createServiceRoleClient } from "@/lib/supabase-server";
import {
  PIN_JSON_PROJECTIONS,
  RESTAURANT_PIN_SELECT,
  reassembleProjectedJson,
} from "@/lib/restaurant-db";
import { mergeNewestLeadRows } from "@/lib/lead-kind";
import { collectPinPagesByIdRange } from "@/lib/pin-pagination";
import { sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";

export {
  filterRowsByCategory,
  filterRowsByZip,
  sortNewestFirst,
  type PinRow,
} from "@/lib/restaurant-pins-filters";
export { PIN_CACHE_PAGE_SIZE, isLastPinPage, filterRowsByLeadKind } from "@/lib/lead-kind";

export const PIN_CACHE_TTL_MS = 60_000;
/** How long a stale copy may be served when a refresh fails. */
export const PIN_CACHE_STALE_MAX_MS = 15 * 60_000;
/*
 * PostgREST's default `max_rows` is 1000. Asking for more comes back as a
 * silent short page with no error. Prod 2026-09-11: 8,738 display_eligible
 * food rows plus 635 retail; the 16 South Bay zips have 82 DE / 81 with
 * coords; only 8 of those 82 sit in the first 1,000 IDs. A pager that
 * treats a short page as EOF therefore plots a handful of pins while
 * `/api/restaurants` still lists ~73. Page each table at 1000 and advance
 * by the last ID actually returned; only an empty page ends the scan.
 */

/** Shared pin columns — all exist on both `restaurants_prod` and
 *  `retail_leads_prod` (id, restaurant_name, address, zip_code, city, state,
 *  latitude/longitude, display_eligible filter, operational_status,
 *  opening_estimate_json, tags, signals_*, address_details). Coords are
 *  `latitude`/`longitude`; do not select a `lat`/`lng` column.
 *  `latest_official_filing_date` is food-only. */
export const PIN_CACHE_SELECT = `${RESTAURANT_PIN_SELECT}, restaurant_type, tags`;
export const FOOD_PIN_CACHE_SELECT = `${PIN_CACHE_SELECT}, latest_official_filing_date`;
export const RETAIL_PIN_CACHE_SELECT = PIN_CACHE_SELECT;

type CacheEntry = { rows: PinRow[]; fetchedAt: number };

let entry: CacheEntry | null = null;
let inflight: Promise<PinRow[]> | null = null;

async function fetchEligibleRowsFrom(
  table: "restaurants_prod" | "retail_leads_prod",
  select: string
): Promise<PinRow[]> {
  const supabase = createServiceRoleClient();
  const rows = await collectPinPagesByIdRange<PinRow>(async (afterId, limit, range) => {
    let query = supabase
      .from(table)
      .select(select)
      .eq("display_eligible", true)
      .order("id", { ascending: true })
      .limit(limit);
    if (afterId !== null) query = query.gt("id", afterId);
    else if (range.gte !== null) query = query.gte("id", range.gte);
    if (range.lt !== null) query = query.lt("id", range.lt);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as PinRow[];
  });
  return rows.map((row) => reassembleProjectedJson(row, PIN_JSON_PROJECTIONS));
}

async function fetchAllEligiblePinRows(): Promise<PinRow[]> {
  const [food, retail] = await Promise.all([
    fetchEligibleRowsFrom("restaurants_prod", FOOD_PIN_CACHE_SELECT),
    fetchEligibleRowsFrom("retail_leads_prod", RETAIL_PIN_CACHE_SELECT),
  ]);
  return mergeNewestLeadRows(food, retail, sortNewestFirst);
}

/**
 * Returns the eligible pin rows, newest first. Serves from cache inside the
 * TTL, dedupes concurrent refreshes, and falls back to a stale copy (up to
 * PIN_CACHE_STALE_MAX_MS old) when the refresh fails.
 */
export async function getEligiblePinRows(now: number = Date.now()): Promise<PinRow[]> {
  if (entry && now - entry.fetchedAt < PIN_CACHE_TTL_MS) return entry.rows;
  if (inflight) return inflight;

  inflight = fetchAllEligiblePinRows()
    .then((rows) => {
      entry = { rows, fetchedAt: Date.now() };
      return rows;
    })
    .catch((err) => {
      if (entry && Date.now() - entry.fetchedAt < PIN_CACHE_STALE_MAX_MS) {
        return entry.rows;
      }
      throw err;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Test seam. */
export function resetPinRowCache(): void {
  entry = null;
  inflight = null;
}
