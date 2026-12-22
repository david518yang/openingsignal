/** Food is the default; vertical=all explicitly includes eligible retail.
 * Route callers must first verify current map access, and pass a non-admin's
 * vertical through `leadVerticalForAccess` (retail lists are admin-only).
 * Shared UUIDs prefer food.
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

/** Only an explicit selection includes retail in the eligible cached union. */
export function resolveVisibleLeadKind(
  vertical: string | null | undefined
): LeadKind | null {
  if (vertical === "all") return null;

  return vertical === "retail" ? "retail" : "food";
}

type LeadKindRow = {
  lead_kind?: LeadKind | string | null;
  restaurant_type?: string | null;
  tags?: readonly string[] | null;
};

/** Store rows (grocery, liquor, market) filed in restaurants_prod. */
export const RETAIL_FORMAT_RESTAURANT_TYPE = "food_market";

const RETAIL_FORMAT_TYPES = new Set([RETAIL_FORMAT_RESTAURANT_TYPE]);
const RETAIL_FORMAT_TAGS = new Set(["vertical:retail", "hybrid_retail"]);
const RETAIL_FORMAT_TAG_PREFIXES = ["pipeline:retail_", "transferred_to_retail:"];

/**
 * A `restaurants_prod` row that is really a store (grocery, liquor, market)
 * or was filed by a retail source. It stays food for source-table lookups,
 * but the food/retail toggle shows it under retail.
 */
export function isRetailFormatRow(row: LeadKindRow | null | undefined): boolean {
  if (!row) return false;

  const type = typeof row.restaurant_type === "string"
    ? row.restaurant_type.trim().toLowerCase()
    : "";

  if (RETAIL_FORMAT_TYPES.has(type)) return true;

  if (!Array.isArray(row.tags)) return false;

  return row.tags.some(
    (tag) =>
      typeof tag === "string" &&
      (RETAIL_FORMAT_TAGS.has(tag) ||
        RETAIL_FORMAT_TAG_PREFIXES.some((prefix) => tag.startsWith(prefix)))
  );
}

type RetailDisplayRow = LeadKindRow & { retail_format?: boolean | null };

/**
 * Display only: pin color, legend, and the Retail badge. True for retail
 * leads and for store-format food rows. Pins drop `tags`, so the pins route
 * sends `retail_format` instead. Use `isRetailLead` to pick a source table.
 */
export function isRetailDisplay(row: RetailDisplayRow | null | undefined): boolean {
  if (!row) return false;

  return isRetailLead(row) || row.retail_format === true || isRetailFormatRow(row);
}

/** Which side of the food/retail toggle a row shows on. */
export function visibleLeadKindOf(row: LeadKindRow): LeadKind {
  return row.lead_kind === "retail" || isRetailFormatRow(row) ? "retail" : "food";
}

export function filterRowsByLeadKind<T extends LeadKindRow>(
  rows: T[],
  kind: LeadKind | null | undefined
): T[] {
  if (kind !== "food" && kind !== "retail") return rows;

  return rows.filter((row) => visibleLeadKindOf(row) === kind);
}

export function visibleLeadRowsForAccess<T extends LeadKindRow>(
  rows: T[],
  opts: { vertical?: string | null }
): T[] {
  return filterRowsByLeadKind(
    rows,
    resolveVisibleLeadKind(opts.vertical)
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

  const taggedRetail = retail.flatMap((row) =>
    foodIds.has(String(row.id))
      ? []
      : [tagLeadSource(row as T & Record<string, unknown>, "retail")],
  ) as T[];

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
