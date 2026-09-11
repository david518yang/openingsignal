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
 * The rows are identical for every signed-in user (the RLS policy on
 * `restaurants_prod` is `authenticated -> true`; the only filter is
 * `display_eligible`). So fetch the eligible set once per warm instance,
 * page it by primary key (no sort spill), and do zip, category, ordering,
 * and counting in memory. Concurrent cold requests share one fetch, and a
 * failed refresh serves the last good copy for a bounded window rather than
 * a 500.
 */
import { createServiceRoleClient } from "@/lib/supabase-server";
import { RESTAURANT_PIN_SELECT } from "@/lib/restaurant-db";
import { sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";

export {
  filterRowsByCategory,
  filterRowsByZip,
  sortNewestFirst,
  type PinRow,
} from "@/lib/restaurant-pins-filters";

export const PIN_CACHE_TTL_MS = 60_000;
/** How long a stale copy may be served when a refresh fails. */
export const PIN_CACHE_STALE_MAX_MS = 15 * 60_000;
/**
 * PostgREST's default `max_rows` is 1000. Asking for more comes back as a
 * silent short page with no error. Prod 2026-09-11: 8,738 display_eligible
 * rows; the 16 South Bay zips have 82 DE / 81 with coords; only 8 of those
 * 82 sit in the first 1,000 IDs. A pager that treats a short page as EOF
 * therefore plots a handful of pins while `/api/restaurants` (SQL zip
 * filter) still lists ~73. Page at 1000 and advance by rows actually
 * returned so a cap cannot look like the last page.
 */
const PAGE_SIZE = 1000;

/** The pin columns plus the two the SQL category filter used to read
 *  without selecting (`applyCategoryFilters` filtered on them server-side). */
export const PIN_CACHE_SELECT = `${RESTAURANT_PIN_SELECT}, restaurant_type, tags`;

type CacheEntry = { rows: PinRow[]; fetchedAt: number };

let entry: CacheEntry | null = null;
let inflight: Promise<PinRow[]> | null = null;

async function fetchAllEligiblePinRows(): Promise<PinRow[]> {
  const supabase = createServiceRoleClient();
  const rows: PinRow[] = [];
  for (let from = 0; ; ) {
    const { data, error } = await supabase
      .from("restaurants_prod")
      .select(PIN_CACHE_SELECT)
      .eq("display_eligible", true)
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as unknown as PinRow[];
    if (page.length === 0) break;
    rows.push(...page);
    from += page.length;
    // Real last page is shorter than a full request. Do not treat a
    // max_rows-capped page as EOF — that is why PAGE_SIZE must stay <= 1000.
    if (page.length < PAGE_SIZE) break;
  }
  return sortNewestFirst(rows);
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
