import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { RESTAURANT_PIN_SELECT } from "@/lib/restaurant-db";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { formatDisplayAddress, hasStreetAddress } from "@/lib/location-quality";
import { normalizeTier } from "@/lib/zip-limits";

type LeadVertical = "food" | "retail";
type LeadTableConfig = { name: string; vertical: LeadVertical };
type RequestSession = { userId: string; tier: unknown } | null;

function getMulti(searchParams: URLSearchParams, key: string): string[] {
  return searchParams
    .getAll(key)
    .map((v) => v.trim())
    .filter(Boolean);
}

function getBodyArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((v) => String(v ?? "").trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

async function getRequestSession(token?: string): Promise<RequestSession> {
  if (!token) return null;

  const supabaseAuth = createServerClient(token);
  const {
    data: { user },
    error: authError,
  } = await supabaseAuth.auth.getUser(token);

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabaseAuth
    .from("profiles")
    .select("tier")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    console.warn("[restaurant-pins] Failed to load profile tier:", profileError.message);
  }

  return {
    userId: user.id,
    tier: profile?.tier ?? null,
  };
}

function getLeadTables(
  verticals: string[],
  isAdmin: boolean
): LeadTableConfig[] {
  const tables: LeadTableConfig[] = [];
  const wantRetail = verticals.includes("retail");

  if (verticals.length === 0 || verticals.includes("food")) {
    tables.push({ name: "restaurants_prod", vertical: "food" });
  }

  if (wantRetail && isAdmin) {
    tables.push({ name: "retail_leads_prod", vertical: "retail" });
  }

  return tables;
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
    vertical: row.vertical ?? "food",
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
    const verticals = getMulti(searchParams, "vertical");
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    return handlePinsRequest(zipCode, verticals, token);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const body = await request.json();
    const zipCode = Array.isArray(body.zip_code)
      ? body.zip_code
      : (body.zip_code ? [body.zip_code] : []);
    const queryVerticals = getMulti(searchParams, "vertical");
    const verticals =
      queryVerticals.length > 0 ? queryVerticals : getBodyArray(body.vertical);

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    return handlePinsRequest(zipCode, verticals, token);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

async function runPinsQueryWithFallback(opts: {
  tableName: string;
  zipCode: string[];
  token?: string;
}) {
  // Try ordering by common columns, fall back as needed
  const orderCandidates = [
    "location_start_date",
    "created_at",
    "updated_at",
    "start_date",
    "id",
  ];

  let result: any = null;
  for (const orderBy of orderCandidates) {
    // Forward the user's JWT so the request runs as `authenticated` against
    // RLS — without it, restaurants_prod returns zero rows.
    const supabaseServer = createServerClient(opts.token);
    let query = supabaseServer
      .from(opts.tableName)
      .select(RESTAURANT_PIN_SELECT, { count: "exact" })
      .eq("display_eligible", true)
      .order(orderBy, { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(10000);

    if (opts.zipCode.length) {
      if (opts.zipCode.length > 20) {
        // If there are many zip codes, only use IN clause to prevent timeout from excessive LIKE clauses
        query = query.in("zip_code", opts.zipCode);
      } else {
        const inClause = `zip_code.in.(${opts.zipCode.join(",")})`;
        const likeClauses = opts.zipCode.map((z) => `zip_code.like.%${z}%`);
        query = query.or([inClause, ...likeClauses].join(","));
      }
    }

    result = await query;
    if (!result.error) break;
    const msg = result.error.message || "";
    if (
      !msg.includes(`column restaurants.${orderBy} does not exist`) &&
      !msg.includes(`column ${opts.tableName}.${orderBy} does not exist`)
    ) {
      break;
    }
  }

  return result;
}

async function handlePinsRequest(
  zipCode: string[],
  verticals: string[] = [],
  token?: string
) {
  const wantRetail = verticals.includes("retail");
  const requestSession = wantRetail ? await getRequestSession(token) : null;
  const isAdmin = normalizeTier(requestSession?.tier) === "admin";
  const tables = getLeadTables(verticals, isAdmin);

  if (tables.length === 0) {
    return NextResponse.json({
      pins: [],
      total: 0,
      zip_code_options: [],
    });
  }

  const results = await Promise.all(
    tables.map((table) =>
      runPinsQueryWithFallback({
        tableName: table.name,
        zipCode,
        token,
      })
    )
  );

  const result = results.find((item) => item?.error) ?? results[0];
  if (result?.error) {
    return NextResponse.json(
      { error: result.error.message },
      { status: 500 }
    );
  }

  const rows = results.flatMap((item, index) => {
    const table = tables[index];
    return (item?.data || []).map((row: any) => ({
      ...row,
      vertical: table.vertical,
    }));
  });
  const normalizedRows = rows.map(normalizePinRow);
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
    total: results.reduce(
      (sum, item) => sum + (item?.count ?? item?.data?.length ?? 0),
      0
    ),
    zip_code_options,
  });
}
