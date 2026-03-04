import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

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

  const street =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;
  const isMultiZip = zip.includes(",");
  const addressParts = [street, city, state, ...(isMultiZip ? [] : [zip])].map(
    (p) => String(p || "").trim()
  );
  const computedAddress = addressParts.filter(Boolean).join(", ");

  return {
    id: row.id,
    lat,
    lon,
    restaurant_name: row.restaurant_name ?? row.dba_name ?? null,
    dba_name:
      row.dba_name ?? row.restaurant_name ?? row.business_name ?? null,
    llc_name:
      row.llc_name ?? row.business_entity_name ?? row.business_name ?? null,
    restaurant_type: row.restaurant_type ?? row.concept_type ?? null,
    address: computedAddress || street || null,
    zip_code: row.zip_code || zip || null,
    city: row.city ?? city ?? null,
    estimated_opening_start: row.estimated_opening_start ?? null,
    estimated_opening_end: row.estimated_opening_end ?? null,
    location_start_date:
      row.start_date ?? row.location_start_date ?? null,
    created_at: row.created_at ?? null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const zipCode = getMulti(searchParams, "zip_code");
    return handlePinsRequest(zipCode);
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
    
    return handlePinsRequest(zipCode);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

async function handlePinsRequest(zipCode: string[]) {
  // Fetch ALL restaurants with minimal columns, no pagination limit
  const supabaseServer = createServerClient();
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
    let query = supabaseServer
      .from("restaurants")
      .select("*", { count: "exact" })
      .order(orderBy, { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(10000);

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

  const pins = (result.data || []).map(normalizePinRow);

  // Extract zip code options for filters
  const zip_code_options = Array.from(
    new Set(
      pins.flatMap((r: any) => {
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
    total: result.count ?? pins.length,
    zip_code_options,
  });
}
