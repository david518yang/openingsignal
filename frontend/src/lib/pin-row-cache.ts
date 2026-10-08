import { mergeNewestLeadRows, resolveVisibleLeadKind } from "@/lib/lead-kind";
import { sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";

export const PIN_CACHE_TTL_MS = 60_000;
export const PIN_CACHE_STALE_MAX_MS = 15 * 60_000;
type Table = "restaurants_prod" | "retail_leads_prod";
type Entry = { rows: PinRow[]; fetchedAt: number };

/** Cache each complete table independently. A cold retail failure cannot
 * break food-only requests or overwrite a last-good food snapshot. */
export function createPinRowCache(load: (table: Table) => Promise<PinRow[]>, clock = Date.now) {
  const entries = new Map<Table, Entry>();
  const inflight = new Map<Table, Promise<PinRow[]>>();
  function getTable(table: Table, now: number): Promise<PinRow[]> {
    const entry = entries.get(table);
    if (entry && now - entry.fetchedAt < PIN_CACHE_TTL_MS) return Promise.resolve(entry.rows);
    const pending = inflight.get(table);
    if (pending) return pending;
    const request = load(table)
      .then(rows => {
        entries.set(table, { rows, fetchedAt: clock() });
        return rows;
      })
      .catch(error => {
        if (entry && clock() - entry.fetchedAt < PIN_CACHE_STALE_MAX_MS) return entry.rows;
        throw error;
      })
      .finally(() => { inflight.delete(table); });
    inflight.set(table, request);
    return request;
  }
  return {
    async get(now = clock(), vertical?: string | null): Promise<PinRow[]> {
      // Retail also needs food-table store-format rows and duplicate UUID
      // precedence, so it still reads food. Keep table reads sequential.
      const food = await getTable("restaurants_prod", now);
      const retail = resolveVisibleLeadKind(vertical) === "food"
        ? []
        : await getTable("retail_leads_prod", now);
      return mergeNewestLeadRows(food, retail, sortNewestFirst);
    },
    reset() { entries.clear(); inflight.clear(); },
  };
}
