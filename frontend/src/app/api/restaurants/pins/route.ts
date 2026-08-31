import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { RESTAURANT_PIN_SELECT } from "@/lib/restaurant-db";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { formatDisplayAddress, hasStreetAddress } from "@/lib/location-quality";
import { applyCategoryFilters } from "@/lib/lead-category-filters";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";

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
    address: computedAddress,
    zip_code: row.zip_code || zip || null,
    city: row.city ?? city ?? null,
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
    if (vertical === "retail" && access.tier !== "admin") {
      return NextResponse.json({ error: "Retail leads are admin-only" }, { status: 403 });
    }

    return handlePinsRequest(zipCode, conceptType, cuisine, access.token, vertical);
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
    if (vertical === "retail" && access.tier !== "admin") {
      return NextResponse.json({ error: "Retail leads are admin-only" }, { status: 403 });
    }

    return handlePinsRequest(zipCode, conceptType, cuisine, access.token, vertical);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

async function handlePinsRequest(
  zipCode: string[],
  conceptType: string[],
  cuisine: string[],
  token: string,
  vertical?: string | null
) {
  // Admin-only retail mode: dedicated retail prod table, service-role client
  // (retail_leads_prod has no `authenticated` RLS policy; the admin gate ran
  // in the route handlers above).
  const isRetail = vertical === "retail";
  const tableName = isRetail ? "retail_leads_prod" : "restaurants_prod";
  // Fetch ALL restaurants with minimal columns, no pagination limit.
  // Forward the user's JWT so the request runs as `authenticated` against
  // RLS — without it, restaurants_prod returns zero rows.
  const supabaseServer = isRetail
    ? createServiceRoleClient()
    : createServerClient(token);
  // Try ordering by common columns, fall back as needed.
  // Same ordering as the list route, and for the same reason (2026-08-11):
  // `location_start_date` is NULL on 85% of pre-opens, and leading with it
  // pushes them all behind the dated rows. Pins cap at 10,000 against ~6,150
  // eligible leads so nothing is dropped today, but the moment that cap binds
  // it would drop the pre-opens first — the leads the product exists to surface.
  const orderCandidates = [
    "created_at",
    "location_start_date",
    "updated_at",
    "start_date",
    "id",
  ];

  let result: any = null;
  for (const orderBy of orderCandidates) {
    let query = supabaseServer
      .from(tableName)
      .select(isRetail ? "*" : RESTAURANT_PIN_SELECT, { count: "exact" })
      .eq("display_eligible", true)
      .order(orderBy, { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(10000);

    query = applyCategoryFilters(query, conceptType, cuisine);
    if (zipCode.length) {
      if (zipCode.length > 20) {
        // If there are many zip codes, only use IN clause to prevent timeout from excessive LIKE clauses
        query = query.in("zip_code", zipCode);
      } else {
        const inClause = `zip_code.in.(${zipCode.join(",")})`;
        const likeClauses = zipCode.map((z) => `zip_code.like.%${z}%`);
        query = query.or([inClause, ...likeClauses].join(","));
      }
    }

    result = await query;
    if (!result.error) break;
    const msg = result.error.message || "";
    if (!msg.includes(`column restaurants.${orderBy} does not exist`)) break;
  }

  if (result?.error) {
    return NextResponse.json(
      { error: result.error.message },
      { status: 500 }
    );
  }

  const normalizedRows = (result.data || []).map(normalizePinRow);
  const pins = normalizedRows.filter(
    (pin: any) => pin.lat != null && pin.lon != null
  );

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

  return NextResponse.json({
    pins,
    total: result.count ?? normalizedRows.length,
    zip_code_options,
  });
}
