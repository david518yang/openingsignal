import { mergeNewestLeadRows, resolveVisibleLeadKind } from "@/lib/lead-kind";
import { sortNewestFirst, type PinRow } from "@/lib/restaurant-pins-filters";

export const PIN_CACHE_TTL_MS = 60_000;
export const PIN_CACHE_STALE_MAX_MS = 15 * 60_000;

type Table = "restaurants_prod" | "retail_leads_prod";

type Entry = { rows: PinRow[]; fetchedAt: number; mergedFoodOnly?: PinRow[] };

/** Cache each complete table and territory independently. A cold retail failure cannot
 * break food-only requests or overwrite a last-good food snapshot.
 * Stale-while-revalidate: past the TTL a request gets the cached rows at once
 * and starts one background refresh; only a missing (or >15 min old) copy
 * blocks. Every table read, background or not, runs one at a time. */
export function createPinRowCache<Context = undefined>(
  load: (table: Table, context: Context | undefined) => Promise<PinRow[]>,
  clock = Date.now,
  scopeOf: (context: Context | undefined) => string = () => "",
) {
  const entries = new Map<string, Entry>();
  const inflight = new Map<string, Promise<PinRow[]>>();
  let tail: Promise<unknown> = Promise.resolve();
  const cacheKey = (table: Table, context?: Context) => `${table}:${scopeOf(context)}`;

  function refresh(table: Table, entry: Entry | undefined, context?: Context): Promise<PinRow[]> {
    const key = cacheKey(table, context);
    const pending = inflight.get(key);

    if (pending) return pending;

    // Chain on the previous read so a background refresh never runs a second
    // concurrent scan on the Micro DB (2026-09-11 outage).
    const request = tail
      .then(() => load(table, context))
      .then(rows => {
        entries.delete(key);
        entries.set(key, { rows, fetchedAt: clock() });

        // Territory keys must not grow without limit on a warm instance.
        while (entries.size > 32) entries.delete(entries.keys().next().value!);

        return rows;
      })
      .catch(error => {
        if (entry && clock() - entry.fetchedAt < PIN_CACHE_STALE_MAX_MS) return entry.rows;
        throw error;
      })
      .finally(() => { inflight.delete(key); });

    tail = request.catch(() => undefined);
    inflight.set(key, request);

    return request;
  }

  function getTable(table: Table, now: number, context?: Context): Promise<PinRow[]> {
    const entry = entries.get(cacheKey(table, context));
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

      if (resolveVisibleLeadKind(vertical) === "food") {
        const entry = entries.get(cacheKey("restaurants_prod", context));

        if (entry && entry.rows === food) {
          if (!entry.mergedFoodOnly) {
            entry.mergedFoodOnly = mergeNewestLeadRows(food, [], sortNewestFirst);
          }

          return entry.mergedFoodOnly;
        }

        return mergeNewestLeadRows(food, [], sortNewestFirst);
      }

      const retail = await getTable("retail_leads_prod", now, context);

      return mergeNewestLeadRows(food, retail, sortNewestFirst);
    },
    reset() { entries.clear(); inflight.clear(); tail = Promise.resolve(); },
  };
}
