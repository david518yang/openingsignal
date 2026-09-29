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
