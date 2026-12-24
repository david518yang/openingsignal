import { NextRequest, NextResponse } from "next/server";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { formatDisplayAddress, hasStreetAddress } from "@/lib/location-quality";
import {
  filterRowsByCategory,
  filterRowsByLeadKind,
  filterRowsByZip,
  getEligiblePinRows,
} from "@/lib/restaurant-pins";
import { isRetailFormatRow, resolveVisibleLeadKind } from "@/lib/lead-kind";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { leadVerticalForAccess } from "@/lib/retail-access";
import { filterRowsToPlan, type PlanZipScope } from "@/lib/plan-zip-scope";
import { toPublicLead } from "@/lib/public-lead";
import { matchesRetailFilter } from "@/lib/retail-subcategory";
import { computeRecentlyAdded } from "@/lib/recently-added";

function getMulti(searchParams: URLSearchParams, key: string): string[] {
  return searchParams
    .getAll(key)
    .map((v) => v.trim())
    .filter(Boolean);
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;

  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  if (typeof value === "string") {
    const n = Number(value);

    return Number.isFinite(n) ? n : null;
  }

  return null;
}

function normalizePinRow(row: any) {
  const lat = toNumberOrNull(row?.lat ?? row.latitude);
  const lon = toNumberOrNull(row?.lon ?? row.longitude);

  const rawStreet =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;

  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;
  const hasMappableAddress = hasStreetAddress(rawStreet, city, state, zip);
  const computedAddress = formatDisplayAddress(rawStreet, city, state, zip);

  const legacyEstimate = deriveLegacyOpeningEstimate(
    row,
    row.opening_estimate_json ?? null
  );

  return {
    id: row.id,
    lat: hasMappableAddress ? lat : null,
    lon: hasMappableAddress ? lon : null,
    restaurant_name: row.restaurant_name ?? row.dba_name ?? null,
    dba_name:
      row.dba_name ?? row.restaurant_name ?? row.business_name ?? null,
    llc_name:
      row.llc_name ?? row.business_entity_name ?? row.business_name ?? null,
    restaurant_type: row.restaurant_type ?? row.concept_type ?? null,
    retail_category: row.retail_category ?? null,
    lead_analysis_json: row.lead_analysis_json ?? null,
    category_keys: Array.isArray(row.category_keys) ? row.category_keys : null,
    address: computedAddress,
    zip_code: row.zip_code || zip || null,
    city: row.city ?? city ?? null,
    state: row.state ?? state ?? null,
    // `toPublicLead` reads the home labels here to keep a home lead's street back.
    tags: row.tags ?? null,
    estimated_opening_start: legacyEstimate.estimated_opening_start,
    estimated_opening_end: legacyEstimate.estimated_opening_end,
    location_start_date:
      row.start_date ?? row.location_start_date ?? null,
    created_at: row.created_at ?? null,
    operational_status: row.operational_status ?? null,
    opening_estimate_json: row.opening_estimate_json ?? null,
    signal_sos: row.signal_sos ?? null,
    signal_health_inspection: row.signal_health_inspection ?? null,
    signal_abc_license: row.signal_abc_license ?? null,
    signal_building_permit: row.signal_building_permit ?? null,
    signal_business_license: row.signal_business_license ?? null,
    signal_grand_opening: row.signal_grand_opening ?? null,
    signal_web_presence: row.signal_web_presence ?? null,
    signal_instagram: row.signal_instagram ?? null,
    signal_facebook: row.signal_facebook ?? null,
    signal_yelp: row.signal_yelp ?? null,
    signal_website: row.signal_website ?? null,
    address_details: row.address_details ?? null,
    lead_kind: row.lead_kind === "retail" ? "retail" : "food",
    retail_format: isRetailFormatRow(row),
    source_table:
      row.source_table === "retail_leads_prod" || row.lead_kind === "retail"
        ? "retail_leads_prod"
        : "restaurants_prod",
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const zipCode = getMulti(searchParams, "zip_code");
    const conceptType = getMulti(searchParams, "concept_type");
    const cuisine = getMulti(searchParams, "cuisine");
    const vertical = searchParams.get("vertical")?.trim().toLowerCase() || null;
    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    return handlePinsRequest(
      zipCode,
      conceptType,
      cuisine,
      leadVerticalForAccess(access, vertical),
      access.token,
      access.zipScope
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const zipCode = Array.isArray(body.zip_code)
      ? body.zip_code
      : (body.zip_code ? [body.zip_code] : []);

    const conceptType = Array.isArray(body.concept_type)
      ? body.concept_type
      : (body.concept_type ? [body.concept_type] : []);

    const cuisine = Array.isArray(body.cuisine)
      ? body.cuisine
      : (body.cuisine ? [body.cuisine] : []);

    const vertical = typeof body.vertical === "string" ? body.vertical.trim().toLowerCase() : null;

    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    return handlePinsRequest(
      zipCode,
      conceptType,
      cuisine,
      leadVerticalForAccess(access, vertical),
      access.token,
      access.zipScope
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// Memoize serialized JSON payloads per cached `rows` array identity.
// Keyed by WeakMap<rows> so whenever the underlying pin cache refreshes or
// resets, old payloads are GC'd automatically. Always checked AFTER
// `requireRestaurantMapAccess` succeeds so denied sessions never see cached data.
const serializedPinsCache = new WeakMap<object, Map<string, string>>();

async function handlePinsRequest(
  zipCode: string[],
  conceptType: string[],
  cuisine: string[],
  vertical: string | null | undefined,
  accessToken: string,
  zipScope: PlanZipScope | null,
) {
  // Eligible rows are cached per table; food requests skip retail. Responses
  // are food-only by default; `vertical=all` includes retail for admins only
  // (callers pass `leadVerticalForAccess`). Concept-type / cuisine pills are a separate
  // axis and never widen lead_kind.
  let rows;

  try {
    rows = await getEligiblePinRows(accessToken, Date.now(), vertical, zipCode);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load pins" },
      { status: 500 }
    );
  }

  const leadKind = resolveVisibleLeadKind(vertical);
  const filterKey = JSON.stringify({ leadKind, zipCode, conceptType, cuisine, plan: zipScope?.metroIds ?? null });
  let byFilter = serializedPinsCache.get(rows);
  const cachedJson = byFilter?.get(filterKey);

  if (cachedJson) {
    return new NextResponse(cachedJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
      },
    });
  }

  const matched = filterRowsToPlan(
    filterRowsByZip(
      filterRowsByCategory(filterRowsByLeadKind(rows, leadKind), conceptType, cuisine),
      zipCode
    ),
    zipScope
  ).filter((row) => matchesRetailFilter(row, []));

  const normalizedRows = matched.map(normalizePinRow);

  const pins = normalizedRows.filter(
    (pin: any) => pin.lat != null && pin.lon != null
  ).map(toPublicLead);

  // Extract zip code options for filters
  const zip_code_options = Array.from(
    new Set(
      normalizedRows.flatMap((r: any) => {
        const raw = (r.zip_code || "").trim();

        if (!raw) return [];

        return raw
          .split(",")
          .map((z: string) => z.trim())
          .filter((z: string) => z.length > 0);
      })
    )
  ).sort() as string[];

  const payload = JSON.stringify({
    pins,
    total: normalizedRows.length,
    zip_code_options,
    recently_added: computeRecentlyAdded(matched),
  });

  if (!byFilter) {
    byFilter = new Map<string, string>();
    serializedPinsCache.set(rows, byFilter);
  }

  if (byFilter.size < 32) {
    byFilter.set(filterKey, payload);
  }

  return new NextResponse(payload, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
    },
  });
}
