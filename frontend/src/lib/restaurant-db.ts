/** Shared list/detail columns. Every name here exists on both
 *  `restaurants_prod` and `retail_leads_prod` (707 / 635 DE). Coords are
 *  `latitude`/`longitude`. Do not add food-only columns such as
 *  `latest_official_filing_date` or `lead_status` to this list. */
const RESTAURANT_BASE_COLUMNS = [
  "id",
  "restaurant_name",
  "business_entity_name",
  "address",
  "city",
  "state",
  "zip_code",
  "latitude",
  "longitude",
  "address_details",
  "restaurant_type",
  "business_description",
  "business_type",
  "ownership_type",
  "business_model",
  "phone_numbers",
  "people",
  "emails",
  "created_at",
  "updated_at",
  "location_start_date",
  "opening_detected_at",
  "signals_updated_at",
  "analysis_generated_at",
  "operational_status",
  "analysis_pipeline_version",
  "tags",
  "signal_sos",
  "signal_health_inspection",
  "signal_abc_license",
  "signal_building_permit",
  "signal_business_license",
  "signal_grand_opening",
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
  "lead_analysis_json",
  "opening_estimate_json",
  "industry_opportunities_json",
  // Display metadata (computed by lead_display_metadata.py)
  "display_tier",
  "display_priority",
  "display_badges",
  "display_metadata_at",
];

/** Columns the detail panel needs beyond the list card. Instagram lives on
 *  `restaurants_prod`, not in evidence — omitting `instagram_handle` made
 *  DetailPanelInstagram return null even when the handle was stored. */
const RESTAURANT_DETAIL_EXTRA_COLUMNS = [
  "instagram_handle",
  "instagram_url",
  "instagram_handle_source",
  "instagram_handle_verified_at",
];

// Opportunities are used only by the detail panel. Keep contacts, signals,
// display priority and opening dates on every card for filtering and ranking.
export const RESTAURANT_LIST_COLUMNS = RESTAURANT_BASE_COLUMNS.filter(
  (column) => column !== "industry_opportunities_json"
);

export const RESTAURANT_DETAIL_COLUMNS = [
  ...RESTAURANT_BASE_COLUMNS,
  ...RESTAURANT_DETAIL_EXTRA_COLUMNS,
];

/**
 * A JSON column fetched as a few paths instead of the whole object.
 * PostgREST returns each path as its own aliased column; call
 * `reassembleProjectedJson` to rebuild the object the UI expects.
 */
export type JsonProjection = {
  column: string;
  paths: readonly (readonly string[])[];
  /** Column the paths are read from, when it differs from `column`. The
   *  aliases (and so the reassembled field) still use `column`. */
  source?: string;
  /** Read a compact source once. Reassembly still retains only `paths`. */
  readWhole?: boolean;
};

function projectionAlias(column: string, path: readonly string[]): string {
  return `${column}__${path.join("__")}`;
}

export function projectedJsonSelect({ column, paths, source = column, readWhole }: JsonProjection): string {
  if (readWhole) return `${column}:${source}`;

  return paths
    .map((path) => `${projectionAlias(column, path)}:${source}->${path.join("->")}`)
    .join(", ");
}

/** Rebuild each projected column in place and drop the alias columns. A
 *  column with no non-null path comes back as null. */
export function reassembleProjectedJson<T extends Record<string, unknown>>(
  row: T,
  projections: readonly JsonProjection[]
): T {
  const out: Record<string, unknown> = { ...row };

  for (const { column, paths, readWhole } of projections) {
    const compact = readWhole ? out[column] : undefined;
    let rebuilt: Record<string, unknown> | null = null;

    for (const path of paths) {
      const alias = projectionAlias(column, path);

      const value = readWhole
        ? path.reduce<unknown>((node, key) =>
            node && typeof node === "object"
              ? (node as Record<string, unknown>)[key]
              : undefined, compact)
        : out[alias];

      delete out[alias];

      if (value === null || value === undefined) continue;
      rebuilt ??= {};
      let node = rebuilt;
      path.forEach((segment, index) => {
        if (index === path.length - 1) {
          node[segment] = value;

          return;
        }

        const next = node[segment];
        node[segment] =
          next && typeof next === "object" ? next : {};
        node = node[segment] as Record<string, unknown>;
      });
    }

    out[column] = rebuilt;
  }

  return out as T;
}

/** Backend-only keys in `lead_analysis_json` / `opening_estimate_json`. No UI
 *  code reads them, and together they are most of each column's size. */
const INTERNAL_ANALYSIS_KEYS = ["_internal_notes", "business_license_web_admission"];

export function withoutInternalAnalysisKeys<T>(json: T): T {
  if (!json || typeof json !== "object" || Array.isArray(json)) return json;
  const record = json as Record<string, unknown>;

  if (!INTERNAL_ANALYSIS_KEYS.some((key) => key in record)) return json;
  const out = { ...record };

  for (const key of INTERNAL_ANALYSIS_KEYS) delete out[key];

  return out as T;
}

/** `lead_analysis_json` keys the list card, filters and sort read
 *  (lead-category-filters, signal-strength, RestaurantCardCompact). The full
 *  column is mostly `_internal_notes` (LLM input), which the UI never reads.
 *  Hydrate and detail return the whole object. */
export const LIST_LEAD_ANALYSIS_KEYS = [
  "establishment_type_label",
  "establishment_type",
  "alcohol_program",
  "alcohol_detail",
  "scale_scope",
  "operator_profile",
  "retail_category",
  "retail_subcategory",
  "instagram",
  "facebook",
  "yelp",
  "website",
] as const;

const keyPaths = (keys: readonly string[]) => keys.map((key) => [key]);

/**
 * The `opening_estimate_json` keys the backend writes today, out of the
 * wider set the date helpers accept (OPENING_ESTIMATE_READ_KEYS). Each `->`
 * path makes Postgres decompress the whole value again, so projecting all
 * ~40 accepted aliases timed out the pin scan. Prod check, 2026-10-05:
 *
 *   select key, count(*) from restaurants_prod,
 *     jsonb_object_keys(opening_estimate_json) key
 *   where display_eligible group by key;
 *
 * Add a key here when the backend starts writing another alias.
 */
export const LIST_OPENING_ESTIMATE_KEYS = [
  "lead_status",
  "already_open",
  "confidence",
  "primary_basis",
  "estimate_range_start",
  "estimate_range_end",
  "opening_date",
  "estimated_opening_start",
  "estimated_opening_end",
  "opening_window",
  "source",
  "date",
  "signal",
] as const;

export const OPENING_ESTIMATE_PROJECTION: JsonProjection = {
  column: "opening_estimate_json",
  paths: keyPaths(LIST_OPENING_ESTIMATE_KEYS),
  // Both prod tables maintain this compact copy with set_pin_estimate().
  // Reading 13 paths from the large original repeatedly detoasts its JSON.
  // Keep an opt-out for databases that have not installed the backend migration.
  source: process.env.PIN_ESTIMATE_COLUMN === "0" ? "opening_estimate_json" : "pin_estimate",
  readWhole: process.env.PIN_ESTIMATE_COLUMN !== "0",
};

export const ADDRESS_FILTER_PROJECTION: JsonProjection = {
  column: "address_details",
  paths: [
    ["land_use", "verdict", "site_kind"],
    ["zoning", "is_residential"],
    ["zoning", "classification"],
  ],
};

export const LIST_JSON_PROJECTIONS: readonly JsonProjection[] = [
  { column: "lead_analysis_json", paths: keyPaths(LIST_LEAD_ANALYSIS_KEYS) },
  OPENING_ESTIMATE_PROJECTION,
  ADDRESS_FILTER_PROJECTION,
];

/** The two fields `isResidentialLead` reads. The full `zoning` and
 *  `land_use` blocks are about 600 bytes per lead. */
export const PIN_JSON_PROJECTIONS: readonly JsonProjection[] = [
  OPENING_ESTIMATE_PROJECTION,
  ADDRESS_FILTER_PROJECTION,
];

/** `lead_analysis_json` keys the Type and Operator pills read
 *  (lead-category-filters.ts). The pins cache classifies each row with them
 *  once; food rows drop them again before any response. */
const CATEGORY_ANALYSIS_KEYS = [
  "establishment_type_label",
  "establishment_type",
  "alcohol_program",
  "alcohol_detail",
  "scale_scope",
  "operator_profile",
] as const;

export const FOOD_PIN_CATEGORY_PROJECTION: JsonProjection = {
  column: "lead_analysis_json",
  paths: keyPaths(CATEGORY_ANALYSIS_KEYS),
};

/** Retail map filtering needs the same identity labels as the card classifier. */
export const RETAIL_PIN_CATEGORY_PROJECTION: JsonProjection = {
  column: "lead_analysis_json",
  paths: keyPaths([...CATEGORY_ANALYSIS_KEYS, "retail_category", "retail_subcategory"]),
};

/** Compact materialized counterparts (`pin_zoning`, `list_analysis`) created by
 *  migration `20261210120000_performance_indexes_and_rpc.sql`. Reading each
 *  compact column once avoids 10x TOAST detoasts of `lead_analysis_json` and
 *  3x detoasts of `address_details`. Routes try these first and fall back to
 *  the path-projected selects if a database hasn't applied the migration yet. */
export const COMPACT_ADDRESS_FILTER_PROJECTION: JsonProjection = {
  ...ADDRESS_FILTER_PROJECTION,
  source: "pin_zoning",
  readWhole: true,
};

export const COMPACT_LEAD_ANALYSIS_PROJECTION: JsonProjection = {
  column: "lead_analysis_json",
  paths: keyPaths(LIST_LEAD_ANALYSIS_KEYS),
  source: "list_analysis",
  readWhole: true,
};

export const COMPACT_FOOD_PIN_CATEGORY_PROJECTION: JsonProjection = {
  column: "lead_analysis_json",
  paths: keyPaths(CATEGORY_ANALYSIS_KEYS),
  source: "list_analysis",
  readWhole: true,
};

export const COMPACT_RETAIL_PIN_CATEGORY_PROJECTION: JsonProjection = {
  column: "lead_analysis_json",
  paths: keyPaths([...CATEGORY_ANALYSIS_KEYS, "retail_category", "retail_subcategory"]),
  source: "list_analysis",
  readWhole: true,
};

export const COMPACT_LIST_JSON_PROJECTIONS: readonly JsonProjection[] = [
  COMPACT_LEAD_ANALYSIS_PROJECTION,
  OPENING_ESTIMATE_PROJECTION,
  COMPACT_ADDRESS_FILTER_PROJECTION,
];

export const COMPACT_PIN_JSON_PROJECTIONS: readonly JsonProjection[] = [
  OPENING_ESTIMATE_PROJECTION,
  COMPACT_ADDRESS_FILTER_PROJECTION,
];

const PROJECTED_LIST_COLUMNS = new Set(LIST_JSON_PROJECTIONS.map((p) => p.column));

export const RESTAURANT_LIST_SELECT = [
  ...RESTAURANT_LIST_COLUMNS.filter((column) => !PROJECTED_LIST_COLUMNS.has(column)),
  ...LIST_JSON_PROJECTIONS.map(projectedJsonSelect),
].join(", ");

export const RESTAURANT_COMPACT_LIST_SELECT = [
  ...RESTAURANT_LIST_COLUMNS.filter((column) => !PROJECTED_LIST_COLUMNS.has(column)),
  ...COMPACT_LIST_JSON_PROJECTIONS.map(projectedJsonSelect),
].join(", ");

const PIN_BASE_COLUMNS = [
  "id",
  "restaurant_name",
  "business_entity_name",
  "address",
  "city",
  "state",
  "zip_code",
  "latitude",
  "longitude",
  "location_start_date",
  "created_at",
  "operational_status",
  "restaurant_type",
  "signal_sos",
  "signal_health_inspection",
  "signal_abc_license",
  "signal_building_permit",
  "signal_business_license",
  "signal_grand_opening",
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
  "display_priority",
] as const;

export const RESTAURANT_PIN_SELECT = [
  ...PIN_BASE_COLUMNS,
  // Needed by the residential filter, which is on by default. Without it a
  // pin carries no zoning and every residential lead stays on the map even
  // when the list has correctly hidden it. `address_details` and
  // `opening_estimate_json` arrive projected; see PIN_JSON_PROJECTIONS.
  ...PIN_JSON_PROJECTIONS.map(projectedJsonSelect),
].join(", ");

export const RESTAURANT_COMPACT_PIN_SELECT = [
  ...PIN_BASE_COLUMNS,
  ...COMPACT_PIN_JSON_PROJECTIONS.map(projectedJsonSelect),
].join(", ");

export function isMissingColumnDbError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: string; message?: string };

  return (
    code === "42703" ||
    code === "PGRST204" ||
    /column .* does not exist/i.test(message ?? "")
  );
}

export const RESTAURANT_DETAIL_SELECT = RESTAURANT_DETAIL_COLUMNS.join(", ");
