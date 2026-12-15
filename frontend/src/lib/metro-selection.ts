import type { MetroSummary } from "@/lib/metros";

/**
 * Add or remove a metro from the picker's selection. Adding past `limit`
 * does nothing; the picker disables those rows too.
 */
export function toggleMetroSelection(
  selected: readonly string[],
  id: string,
  limit: number
): string[] {
  if (selected.includes(id)) return selected.filter((value) => value !== id);

  if (selected.length >= limit) return [...selected];

  return [...selected, id];
}

/** Metros whose name, market or id contains every word of the query. */
export function searchMetros(
  metros: readonly MetroSummary[],
  query: string
): MetroSummary[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (words.length === 0) return [...metros];

  return metros.filter((metro) => {
    const haystack = `${metro.name} ${metro.market} ${metro.id}`.toLowerCase();

    return words.every((word) => haystack.includes(word));
  });
}

/** The ZIPs the user keeps: every ZIP of the picked metros minus the unticked ones. */
export function keptZips(
  metroZipList: readonly string[],
  unticked: ReadonlySet<string>
): string[] {
  return metroZipList.filter((zip) => !unticked.has(zip));
}
