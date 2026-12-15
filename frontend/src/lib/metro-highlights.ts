import highlightRecords from "./metro-highlights.generated.json";
import { searchMetros, toggleMetroSelection } from "@/lib/metro-selection";
import type { MetroSummary } from "@/lib/metros";

/**
 * Picker view data: metros in lead-density order (most leads first) and each
 * metro's main ZIPs. The data is metro-highlights.generated.json
 * (scripts/generate-metro-highlights.mjs); the maps are public/metro-maps/
 * (scripts/generate-metro-maps.mjs).
 */
interface MetroHighlight {
  id: string;
  mainZips: string[];
}

// SAFETY: written by scripts/generate-metro-highlights.mjs; metro-highlights.test.ts
// checks it covers every metro.
const HIGHLIGHTS = highlightRecords as MetroHighlight[];

const RANK = new Map(HIGHLIGHTS.map((entry, index) => [entry.id, index]));
const MAIN_ZIPS = new Map(HIGHLIGHTS.map((entry) => [entry.id, entry.mainZips]));

/** How many metros the open search shows before the user types. */
export const DEFAULT_SUGGESTIONS = 8;

export function highlightedMetroIds(): string[] {
  return HIGHLIGHTS.map((entry) => entry.id);
}

/** Metros sorted by lead density; unknown metros keep their order at the end. */
export function byDensity(metros: readonly MetroSummary[]): MetroSummary[] {
  const rankOf = (id: string) => RANK.get(id) ?? Number.MAX_SAFE_INTEGER;

  return [...metros].sort((a, b) => rankOf(a.id) - rankOf(b.id));
}

/**
 * What the open search lists: the densest metros before any text, then every
 * match for the query, densest first. Metros already picked are left out.
 */
export function metroSuggestions(
  metros: readonly MetroSummary[],
  query: string,
  picked: readonly string[] = []
): MetroSummary[] {
  const skip = new Set(picked);
  const ordered = byDensity(metros.filter((metro) => !skip.has(metro.id)));

  if (query.trim().length === 0) return ordered.slice(0, DEFAULT_SUGGESTIONS);

  return searchMetros(ordered, query);
}

/** The metro's main ZIPs, most leads first. */
export function mainZips(id: string): readonly string[] {
  return MAIN_ZIPS.get(id) ?? [];
}

/** How many main ZIPs a picker row shows. */
export const SHOWN_ZIPS = 4;

/** "90069, 90046 …": the first main ZIPs, with an ellipsis when the metro has more. */
export function mainZipsText(id: string, totalZips: number): string {
  const zips = mainZips(id).slice(0, SHOWN_ZIPS);

  return zips.length < totalZips ? `${zips.join(", ")} …` : zips.join(", ");
}

export function metroMapSrc(id: string, size: "sm" | "lg"): string {
  return `/metro-maps/${id}-${size}.png`;
}

/**
 * Pick a metro from the search. A one-metro plan swaps its metro; larger
 * plans add until the limit.
 */
export function pickMetro(selected: readonly string[], id: string, limit: number): string[] {
  if (limit === 1) return selected.includes(id) ? [...selected] : [id];

  if (selected.includes(id)) return [...selected];

  return toggleMetroSelection(selected, id, limit);
}
