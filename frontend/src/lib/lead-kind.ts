/**
 * Food vs retail on the map.
 *
 * `restaurants_prod` stays food-only (backend sync `allow_retail=False`).
 * Display-eligible `retail_leads_prod` is merged into the process-wide pin
 * cache and tagged with `lead_kind` / `source_table`, but every read path is
 * **food-only unless retail is explicitly selected** (`vertical=retail`,
 * admin-only). Paid / trial / customers never see retail pins, list rows,
 * detail, or hydrate. Shared UUIDs (same door in both tables) — food wins.
 */

export type LeadKind = "food" | "retail";
export type SourceTable = "restaurants_prod" | "retail_leads_prod";

/** Violet fill for retail pins — food pins keep lead-status colors. */
export const RETAIL_PIN_COLOR = "#7c3aed";

export function isLeadKind(value: unknown): value is LeadKind {
  return value === "food" || value === "retail";
}

export function sourceTableFor(kind: LeadKind): SourceTable {
  return kind === "retail" ? "retail_leads_prod" : "restaurants_prod";
}

export function isRetailLead(row: { lead_kind?: string | null } | null | undefined): boolean {
  return row?.lead_kind === "retail";
}

/** Same admin check as exclusive `vertical=retail`. */
export function canAccessRetailLeads(tier: string | null | undefined): boolean {
  return typeof tier === "string" && tier.trim().toLowerCase() === "admin";
}

/**
 * Retail only shows when retail is selected: `vertical=retail` (admin-only)
 * is retail-only; everything else — unset, `food`, unknown values, any
 * non-admin — is food-only. There is no food+retail union view. Never
 * returns null, so `filterRowsByLeadKind` always narrows the cached union.
 */
export function resolveVisibleLeadKind(
  vertical: string | null | undefined,
  isAdmin: boolean
): LeadKind {
  return vertical === "retail" && isAdmin ? "retail" : "food";
}

export function filterRowsByLeadKind<T extends { lead_kind?: LeadKind | string | null }>(
  rows: T[],
  kind: LeadKind | null | undefined
): T[] {
  if (kind !== "food" && kind !== "retail") return rows;
  return rows.filter((row) => row.lead_kind === kind);
}

export function visibleLeadRowsForAccess<
  T extends { lead_kind?: LeadKind | string | null },
>(
  rows: T[],
  opts: { vertical?: string | null; isAdmin: boolean }
): T[] {
  return filterRowsByLeadKind(
    rows,
    resolveVisibleLeadKind(opts.vertical, opts.isAdmin)
  );
}

export function tagLeadSource<T extends Record<string, unknown>>(
  row: T,
  kind: LeadKind
): T & { lead_kind: LeadKind; source_table: SourceTable } {
  return {
    ...row,
    lead_kind: kind,
    source_table: sourceTableFor(kind),
  };
}

export type MergeableLead = {
  id: string;
  created_at?: string | null;
  lead_kind?: LeadKind | string | null;
};

/**
 * Tag, drop retail copies of a food UUID, then newest-first.
 * Same `created_at DESC NULLS LAST, id DESC` as the list/pin sort.
 */
export function mergeNewestLeadRows<T extends MergeableLead>(
  food: T[],
  retail: T[],
  sortNewestFirst: (rows: T[]) => T[]
): T[] {
  const foodIds = new Set(food.map((row) => String(row.id)));
  const taggedFood = food.map((row) => tagLeadSource(row as T & Record<string, unknown>, "food")) as T[];
  const taggedRetail = retail
    .filter((row) => !foodIds.has(String(row.id)))
    .map((row) => tagLeadSource(row as T & Record<string, unknown>, "retail")) as T[];
  return sortNewestFirst([...taggedFood, ...taggedRetail]);
}

/**
 * PostgREST `max_rows` is 1000. A full-size page is not EOF — only a short
 * page (or an empty one) is. Same rule as #159 for both food and retail.
 */
export const PIN_CACHE_PAGE_SIZE = 1000;

export function isLastPinPage(
  pageLength: number,
  pageSize: number = PIN_CACHE_PAGE_SIZE
): boolean {
  return pageLength === 0 || pageLength < pageSize;
}
