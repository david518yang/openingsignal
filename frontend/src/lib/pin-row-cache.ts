import { mergeNewestLeadRows, resolveVisibleLeadKind } from "@/lib/lead-kind";
import { sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";

export const PIN_CACHE_TTL_MS = 60_000;
export const PIN_CACHE_STALE_MAX_MS = 15 * 60_000;
type Table = "restaurants_prod" | "retail_leads_prod";
type Entry = { rows: PinRow[]; fetchedAt: number };

/** Cache each complete table independently. A cold retail failure cannot
 * break food-only requests or overwrite a last-good food snapshot.
 * Stale-while-revalidate: past the TTL a request gets the cached rows at once
 * and starts one background refresh; only a missing (or >15 min old) copy
 * blocks. Every table read, background or not, runs one at a time. */
export function createPinRowCache<Context = undefined>(
  load: (table: Table, context: Context | undefined) => Promise<PinRow[]>,
  clock = Date.now,
) {
  const entries = new Map<Table, Entry>();
  const inflight = new Map<Table, Promise<PinRow[]>>();
  let tail: Promise<unknown> = Promise.resolve();
  function refresh(table: Table, entry: Entry | undefined, context?: Context): Promise<PinRow[]> {
    const pending = inflight.get(table);
    if (pending) return pending;
    // Chain on the previous read so a background refresh never runs a second
    // concurrent scan on the Micro DB (2026-09-11 outage).
    const request = tail
      .then(() => load(table, context))
      .then(rows => {
        entries.set(table, { rows, fetchedAt: clock() });
        return rows;
      })
      .catch(error => {
        if (entry && clock() - entry.fetchedAt < PIN_CACHE_STALE_MAX_MS) return entry.rows;
        throw error;
      })
      .finally(() => { inflight.delete(table); });
    tail = request.catch(() => undefined);
    inflight.set(table, request);
    return request;
  }
  function getTable(table: Table, now: number, context?: Context): Promise<PinRow[]> {
    const entry = entries.get(table);
    const age = entry ? now - entry.fetchedAt : Infinity;
    if (entry && age < PIN_CACHE_TTL_MS) return Promise.resolve(entry.rows);
    if (entry && age < PIN_CACHE_STALE_MAX_MS) {
      // Next 14 has no `after`/waitUntil; on Vercel this refresh may freeze
      // with the instance and finish on its next request, which is fine.
      refresh(table, entry, context).catch(() => undefined);
      return Promise.resolve(entry.rows);
    }
    return refresh(table, entry, context);
  }
  return {
    async get(now = clock(), vertical?: string | null, context?: Context): Promise<PinRow[]> {
      // Retail also needs food-table store-format rows and duplicate UUID
      // precedence, so it still reads food. Keep table reads sequential.
      const food = await getTable("restaurants_prod", now, context);
      const retail = resolveVisibleLeadKind(vertical) === "food"
        ? []
        : await getTable("retail_leads_prod", now, context);
      return mergeNewestLeadRows(food, retail, sortNewestFirst);
    },
    reset() { entries.clear(); inflight.clear(); tail = Promise.resolve(); },
  };
}
