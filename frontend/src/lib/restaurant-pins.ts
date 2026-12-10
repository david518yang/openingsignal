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
 * this cache reads food with the verified user's JWT and retail with the
 * service role, and tags each row with
 * `lead_kind`. Routes always narrow the cached union via
 * `resolveVisibleLeadKind`: food-only by default, food + retail for explicit
 * `vertical=all`, retail-only for `vertical=retail`. Store-format food rows
 * (`isRetailFormatRow`, e.g. grocery) count as retail, not food. Up to 100
 * valid ZIPs narrow the scan before reading JSON; broader/unusual filters
 * keep the complete-table scan. Cache each complete territory per table,
 * page by primary key (no count or recency sort), then apply category,
 * ordering, and counting in memory. Concurrent cold
 * requests share one fetch, and a failed refresh serves the last good copy
 * for a bounded window rather than a 500.
 */
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import {
  COMPACT_FOOD_PIN_CATEGORY_PROJECTION,
  COMPACT_PIN_JSON_PROJECTIONS,
  COMPACT_RETAIL_PIN_CATEGORY_PROJECTION,
  FOOD_PIN_CATEGORY_PROJECTION,
  PIN_JSON_PROJECTIONS,
  RESTAURANT_COMPACT_PIN_SELECT,
  RETAIL_PIN_CATEGORY_PROJECTION,
  projectedJsonSelect,
  RESTAURANT_PIN_SELECT,
  isMissingColumnDbError,
  reassembleProjectedJson,
} from "@/lib/restaurant-db";
import { createPinRowCache } from "@/lib/pin-row-cache";
import { collectPinPages, collectPinPagesByIdRange } from "@/lib/pin-pagination";
import { boundedPinZipScope, withCategoryKeys, type PinRow } from "@/lib/restaurant-pins-filters";

export {
  filterRowsByCategory,
  filterRowsByZip,
  sortNewestFirst,
  type PinRow,
} from "@/lib/restaurant-pins-filters";

export { PIN_CACHE_PAGE_SIZE, isLastPinPage, filterRowsByLeadKind } from "@/lib/lead-kind";

export { PIN_CACHE_TTL_MS, PIN_CACHE_STALE_MAX_MS } from "@/lib/pin-row-cache";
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
export const PIN_CACHE_SELECT = `${RESTAURANT_PIN_SELECT}, tags`;
export const FOOD_PIN_CACHE_SELECT = `${PIN_CACHE_SELECT}, latest_official_filing_date, ${projectedJsonSelect(FOOD_PIN_CATEGORY_PROJECTION)}`;
export const RETAIL_PIN_CACHE_SELECT = `${PIN_CACHE_SELECT}, retail_category, ${projectedJsonSelect(RETAIL_PIN_CATEGORY_PROJECTION)}`;
const COMPACT_PIN_CACHE_SELECT = `${RESTAURANT_COMPACT_PIN_SELECT}, tags`;
const COMPACT_FOOD_PIN_CACHE_SELECT = `${COMPACT_PIN_CACHE_SELECT}, latest_official_filing_date, ${projectedJsonSelect(COMPACT_FOOD_PIN_CATEGORY_PROJECTION)}`;
const COMPACT_RETAIL_PIN_CACHE_SELECT = `${COMPACT_PIN_CACHE_SELECT}, retail_category, ${projectedJsonSelect(COMPACT_RETAIL_PIN_CATEGORY_PROJECTION)}`;

type PinReadContext = { accessToken: string; zips: string[] };

// Tables whose database lacks the `zip5s` field; checked once per instance.
const zipIndexMissing = new Set<string>();

function isMissingZipIndex(error: { code?: string; message?: string }): boolean {
  return /zip5s/.test(error.message ?? "") || error.code === "42883";
}

// Process-wide probe: try compact `pin_zoning`/`list_analysis` first; if a database
// hasn't applied the migration yet (42703), fall back cleanly to path projection.
const compactPinSupported: Record<"restaurants_prod" | "retail_leads_prod", boolean> = {
  restaurants_prod: process.env.PIN_COMPACT_COLUMNS !== "0",
  retail_leads_prod: process.env.PIN_COMPACT_COLUMNS !== "0",
};

async function fetchEligibleRowsFrom(
  table: "restaurants_prod" | "retail_leads_prod",
  select: string,
  compactSelect: string,
  context: PinReadContext | undefined,
): Promise<PinRow[]> {
  if (!context?.accessToken) throw new Error("A verified map session is required");

  // Food RLS is authenticated -> true, so every verified user sees the same
  // eligible set. Only retail needs privileged access. Never cache user state.
  const supabase = table === "restaurants_prod"
    ? createServerClient(context.accessToken)
    : createServiceRoleClient();

  const retail = table === "retail_leads_prod";

  const runScan = async (activeSelect: string) => {
    const fetchPage = async (
      afterId: string | null,
      limit: number,
      range: { gte: string | null; lt: string | null } = { gte: null, lt: null },
    ): Promise<PinRow[]> => {
      let query = supabase
        .from(table)
        .select(activeSelect)
        .eq("display_eligible", true)
        .order("id", { ascending: true })
        .limit(limit);

      if (afterId !== null) query = query.gt("id", afterId);
      else if (range.gte !== null) query = query.gte("id", range.gte);

      if (range.lt !== null) query = query.lt("id", range.lt);
      const useZipIndex = context.zips.length > 0 && !zipIndexMissing.has(table);

      if (useZipIndex) {
        // `zip5s` is a computed field over a GIN index (migration
        // 20261125120000_lead_zip_index.sql): reads only the territory's rows.
        query = query.overlaps("zip5s", context.zips);
      } else if (context.zips.length) {
        // Same substring rule as filterRowsByZip, including comma-separated and
        // ZIP+4 values. No count or created_at sort: only matching JSON is read.
        query = query.or(context.zips.map(zip => `zip_code.like.*${zip}*`).join(","));
      }

      const { data, error } = await query;

      if (error && useZipIndex && isMissingZipIndex(error)) {
        // The migration has not run on this database yet: use the LIKE filter.
        zipIndexMissing.add(table);

        return fetchPage(afterId, limit, range);
      }

      if (error) throw error;

      return (data ?? []) as unknown as PinRow[];
    };

    return context.zips.length
      ? await collectPinPages(fetchPage)
      : await collectPinPagesByIdRange(fetchPage);
  };

  if (compactPinSupported[table]) {
    try {
      const rows = await runScan(compactSelect);

      const compactProjections = [
        ...COMPACT_PIN_JSON_PROJECTIONS,
        retail ? COMPACT_RETAIL_PIN_CATEGORY_PROJECTION : COMPACT_FOOD_PIN_CATEGORY_PROJECTION,
      ];

      return rows.map((row) => withCategoryKeys(reassembleProjectedJson(row, compactProjections), retail));
    } catch (error) {
      if (!isMissingColumnDbError(error)) throw error;
      compactPinSupported[table] = false;
    }
  }

  const rows = await runScan(select);

  const projections = [
    ...PIN_JSON_PROJECTIONS,
    retail ? RETAIL_PIN_CATEGORY_PROJECTION : FOOD_PIN_CATEGORY_PROJECTION,
  ];

  // Classify once per cache fill; routes then filter on `category_keys`.
  return rows.map((row) => withCategoryKeys(reassembleProjectedJson(row, projections), retail));
}

const cache = createPinRowCache<PinReadContext>((table, context) => fetchEligibleRowsFrom(
  table,
  table === "restaurants_prod" ? FOOD_PIN_CACHE_SELECT : RETAIL_PIN_CACHE_SELECT,
  table === "restaurants_prod" ? COMPACT_FOOD_PIN_CACHE_SELECT : COMPACT_RETAIL_PIN_CACHE_SELECT,
  context,
), Date.now, context => JSON.stringify(context?.zips ?? []));

/** Read the complete eligible territory needed by this vertical. Routes still apply
 * access, vertical, territory, category and ordering rules before returning. */
export async function getEligiblePinRows(accessToken: string, now = Date.now(), vertical?: string | null, zips?: string[]): Promise<PinRow[]> {
  if (!accessToken) throw new Error("A verified map session is required");

  return cache.get(now, vertical, { accessToken, zips: boundedPinZipScope(zips) });
}

/** Test seam. */
export function resetPinRowCache(): void {
  cache.reset();
  zipIndexMissing.clear();
  compactPinSupported.restaurants_prod = process.env.PIN_COMPACT_COLUMNS !== "0";
  compactPinSupported.retail_leads_prod = process.env.PIN_COMPACT_COLUMNS !== "0";
}
