/**
 * Pure, dependency-free helpers for the pins routes: ordering, zip
 * filtering, and the in-memory twin of the SQL category filter. Kept apart
 * from restaurant-pins.ts (which imports the server-only Supabase client) so
 * they can be unit-tested under node:test.
 */
import {
  categoryKeys,
  matchesCategoryKeys,
  type LeadForCategory,
} from "@/lib/lead-category-filters";

export type PinRow = Record<string, unknown> & {
  id: string;
  zip_code?: string | null;
  created_at?: string | null;
  restaurant_type?: string | null;
  tags?: string[] | null;
  lead_kind?: "food" | "retail" | null;
  source_table?: "restaurants_prod" | "retail_leads_prod" | null;
  latest_official_filing_date?: string | null;
  signal_abc_license?: string | boolean | null;
  /** Pills this lead matches; see `withCategoryKeys`. */
  category_keys?: string[] | null;
};

/** Bound PostgREST URL size. Unusual or broad filters keep the complete scan
 * and the existing in-memory substring match. Only digits enter raw `or`. */
export function boundedPinZipScope(zips: readonly string[] = []): string[] {
  const scope = Array.from(new Set(zips.map(zip => zip.trim()).filter(Boolean))).sort();

  return scope.length <= 100 && scope.every(zip => /^\d{5}$/.test(zip)) ? scope : [];
}

/** Newest first, `created_at DESC NULLS LAST, id DESC` — the same order the
 *  list route uses, so pins and list agree on what "newest" means. */
export function sortNewestFirst<T extends PinRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const ta = a.created_at ? Date.parse(a.created_at) : NaN;
    const tb = b.created_at ? Date.parse(b.created_at) : NaN;
    const aNull = Number.isNaN(ta);
    const bNull = Number.isNaN(tb);

    if (aNull !== bNull) return aNull ? 1 : -1;

    if (!aNull && ta !== tb) return tb - ta;

    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

/**
 * Same semantics as the SQL it replaces: a row matches when its `zip_code`
 * equals one of the requested zips, or contains one (home-based businesses
 * store a comma-separated list such as "92646,92647"). The old route only
 * applied the contains-match for 20 or fewer zips because each LIKE was a
 * table scan; in memory it is free, so every territory gets the same rule.
 */
export function filterRowsByZip<T extends PinRow>(rows: T[], zips: string[]): T[] {
  const wanted = zips.map((z) => z.trim()).filter(Boolean);

  if (!wanted.length) return rows;
  const exact = new Set(wanted);

  return rows.filter((row) => {
    const zip = typeof row.zip_code === "string" ? row.zip_code : "";

    if (!zip) return false;

    if (exact.has(zip)) return true;

    return wanted.some((z) => zip.includes(z));
  });
}

/**
 * Attach `category_keys` (the list predicate's answer for every pill) to a
 * cached pin row. Food rows then drop the analysis fields read for it: no pin
 * consumer needs them, and they would multiply the pins payload.
 */
export function withCategoryKeys<T extends PinRow>(row: T, keepAnalysis: boolean): T {
  const category_keys = categoryKeys(row as LeadForCategory);

  return keepAnalysis
    ? { ...row, category_keys }
    : { ...row, category_keys, lead_analysis_json: null };
}

/**
 * Type, cuisine and operator pills over pin rows, with the same predicate the
 * list uses (`matchesCategoryFilters`). Rows without precomputed keys are
 * classified on the spot.
 */
export function filterRowsByCategory<T extends PinRow>(
  rows: T[],
  conceptType: string[],
  cuisine: string[],
  operator: string[] = []
): T[] {
  if (!conceptType.length && !cuisine.length && !operator.length) return rows;

  return rows.filter((row) =>
    matchesCategoryKeys(
      row.category_keys ?? categoryKeys(row as LeadForCategory),
      conceptType,
      cuisine,
      operator
    )
  );
}
