import { PIN_CACHE_PAGE_SIZE } from "@/lib/lead-kind";

/** Read ID-ordered pin pages without rescanning earlier pages with OFFSET. */
export async function collectPinPages<T extends { id: string }>(
  fetchPage: (afterId: string | null, limit: number) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    const page = await fetchPage(afterId, PIN_CACHE_PAGE_SIZE);
    // A server cap or changed page size can produce a short non-final page.
    // Only an empty response establishes the end of this table.
    if (page.length === 0) return rows;
    for (const row of page) {
      if (!row.id || (afterId !== null && row.id <= afterId)) {
        throw new Error("Pin page IDs must advance in ascending order");
      }
      afterId = row.id;
    }
    rows.push(...page);
  }
}

/** UUID bounds that split the id key space into `count` contiguous ranges by
 *  leading hex digit. `null` means unbounded. Range i is [bounds[i], bounds[i+1]). */
export function uuidRangeBounds(count: number): Array<string | null> {
  const hex = "0123456789abcdef";
  const n = Math.max(1, Math.min(16, Math.floor(count)));
  return Array.from({ length: n + 1 }, (_, i) =>
    i === 0 || i === n
      ? null
      : `${hex[Math.round((i * 16) / n)].padEnd(8, "0")}-0000-0000-0000-000000000000`
  );
}

/**
 * Same contract as `collectPinPages`, but scans `ranges` id ranges in
 * parallel and returns the rows in ascending id order. One sequential scan of
 * ~10k rows takes several seconds on the Micro instance; eight short scans
 * finish in about a third of that. Any failed range rejects the whole call.
 */
export async function collectPinPagesByIdRange<T extends { id: string }>(
  fetchPage: (
    afterId: string | null,
    limit: number,
    range: { gte: string | null; lt: string | null }
  ) => Promise<T[]>,
  ranges = 8,
): Promise<T[]> {
  const bounds = uuidRangeBounds(ranges);
  const parts = await Promise.all(
    bounds.slice(0, -1).map((gte, i) => {
      const range = { gte, lt: bounds[i + 1] };
      return collectPinPages<T>((afterId, limit) => fetchPage(afterId, limit, range));
    })
  );
  return parts.flat();
}
