const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * "Recently added" = every customer-visible lead created within 7 days of the
 * newest one. Derived from the cached eligible set the pins route serves (see
 * restaurant-pins.ts), so a map load costs one database read for both instead
 * of the three separate queries the route used to issue.
 */
export function computeRecentlyAdded(
  rows: Array<{ id: string; created_at?: string | null }>
): { count: number; restaurant_ids: string[]; most_recent_date: string | null } {
  let mostRecentMs = Number.NEGATIVE_INFINITY;
  let mostRecentDate: string | null = null;
  const dated: Array<{ id: string; ms: number }> = [];

  for (const row of rows) {
    if (typeof row.created_at !== "string") continue;
    const ms = Date.parse(row.created_at);

    if (Number.isNaN(ms)) continue;
    dated.push({ id: row.id, ms });

    if (ms > mostRecentMs) {
      mostRecentMs = ms;
      mostRecentDate = row.created_at;
    }
  }

  if (mostRecentDate === null) {
    return { count: 0, restaurant_ids: [], most_recent_date: null };
  }

  const threshold = mostRecentMs - RECENT_WINDOW_MS;

  const restaurant_ids = dated
    .filter((r) => r.ms >= threshold)
    .sort((a, b) => b.ms - a.ms)
    .map((r) => r.id);

  return { count: restaurant_ids.length, restaurant_ids, most_recent_date: mostRecentDate };
}
