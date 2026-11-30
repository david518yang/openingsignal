import { PIN_CACHE_PAGE_SIZE } from "@/lib/lead-kind";

/** Read ID-ordered pin pages without rescanning earlier pages with OFFSET. */
export async function collectPinPages<T extends { id: string }>(
  fetchPage: (afterId: string | null, limit: number) => Promise<T[]>,
  initialPageSize = PIN_CACHE_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;
  let pageSize = initialPageSize;

  for (;;) {
    let page: T[];

    try {
      page = await fetchPage(afterId, pageSize);
    } catch (error) {
      // Retry the SAME cursor; never advance or keep a partial failed page.
      // Permission/schema errors must still fail immediately.
      if (!isPinStatementTimeout(error) || pageSize <= 125) throw error;
      pageSize = Math.max(125, Math.floor(pageSize / 2));
      continue;
    }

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

export function isPinStatementTimeout(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: string; message?: string };

  return code === "57014" || /statement timeout/i.test(message ?? "");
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

/** Scan disjoint UUID ranges with bounded concurrency, preserving ID order.
 * Only complete scans succeed; a failed range never yields partial rows. */
export async function collectPinPagesByIdRange<T extends { id: string }>(
  fetchPage: (
    afterId: string | null,
    limit: number,
    range: { gte: string | null; lt: string | null }
  ) => Promise<T[]>,
  ranges = 8,
  concurrency = 2,
): Promise<T[]> {
  const bounds = uuidRangeBounds(ranges);
  const parts: T[][] = new Array(bounds.length - 1);
  let next = 0;
  let failed = false;

  async function worker() {
    while (!failed && next < parts.length) {
      const index = next++;
      const range = { gte: bounds[index], lt: bounds[index + 1] };

      try {
        parts[index] = await collectPinPages<T>((afterId, limit) => fetchPage(afterId, limit, range));
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  }

  // Wait for every active worker to finish before rejecting, so a refresh
  // cannot leave old scans running alongside a new attempt.
  const results = await Promise.allSettled(
    Array.from({ length: Math.max(1, Math.min(parts.length, concurrency)) }, worker)
  );

  for (const result of results) if (result.status === "rejected") throw result.reason;

  return parts.flat();
}
