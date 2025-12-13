import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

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

function normalizeRestaurantRow(row: any) {
  const lat = toNumberOrNull(row.lat ?? row.latitude);
  const lon = toNumberOrNull(row.lon ?? row.longitude);

  const street =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;

  const addressParts = [street, city, zip].map((p) => String(p || "").trim());
  const address = addressParts.filter(Boolean).join(", ");

  return {
    ...row,
    // Canonical fields expected by the UI
    llc_name: row.llc_name ?? row.business_name ?? row.businessName ?? null,
    dba_name: row.dba_name ?? row.business_name ?? row.businessName ?? null,
    address: (row.address || address || null) as string | null,
    zip_code: (row.zip_code || zip || null) as string | null,
    start_date:
      row.start_date ??
      row.location_start_date ??
      row.locationStartDate ??
      null,
    latest_permit_date: row.latest_permit_date ?? row.permit_issue_date ?? null,
    lat,
    lon,
    // Normalize score fields to numbers where possible
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
  };
}

function buildConfidenceOr(confidenceFilters: string[]): string | null {
  if (!confidenceFilters.length) return null;

  const clauses: string[] = [];

  for (const raw of confidenceFilters) {
    const v = raw.trim();
    if (!v) continue;

    // Named buckets used by the UI.
    if (v.toLowerCase() === "high") {
      clauses.push("confidence_score.gte.90");
      continue;
    }
    if (v.toLowerCase() === "medium") {
      clauses.push("and(confidence_score.gte.70,confidence_score.lt.90)");
      continue;
    }
    if (v.toLowerCase() === "low") {
      clauses.push("confidence_score.lt.70");
      continue;
    }

    // Generic "min-max" buckets (e.g. "90-100")
    const m = v.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
    if (m) {
      const min = Number(m[1]);
      const max = Number(m[2]);
      if (Number.isFinite(min) && Number.isFinite(max)) {
        clauses.push(
          `and(confidence_score.gte.${min},confidence_score.lte.${max})`
        );
        continue;
      }
    }
  }

  if (!clauses.length) return null;
  return clauses.join(",");
}

async function runRestaurantsQueryWithFallback(opts: {
  from: number;
  to: number;
  confidence: string[];
  conceptType: string[];
  alcoholStatus: string[];
  zipCode: string[];
}) {
  const orderCandidates = [
    "location_start_date",
    "created_at",
    "updated_at",
    "start_date",
    "id",
  ];

  for (const orderBy of orderCandidates) {
    let query = supabaseServer
      .from("restaurants")
      .select("*", { count: "exact" })
      .order(orderBy, { ascending: false, nullsFirst: false })
      .range(opts.from, opts.to);

    // Confidence filter is derived from numeric confidence_score in this schema.
    const confidenceOr = buildConfidenceOr(opts.confidence);
    if (confidenceOr) query = query.or(confidenceOr);
    if (opts.conceptType.length) query = query.in("concept_type", opts.conceptType);
    if (opts.alcoholStatus.length)
      query = query.in("alcohol_license_status", opts.alcoholStatus);
    if (opts.zipCode.length) query = query.in("zip_code", opts.zipCode);

    const result = await query;
    if (!result.error) {
      return { ...result, order_by: orderBy as string };
    }

    // If the column doesn't exist, try the next candidate; otherwise fail fast.
    const msg = result.error.message || "";
    if (msg.includes(`column restaurants.${orderBy} does not exist`)) {
      continue;
    }
    return { ...result, order_by: orderBy as string };
  }

  // Should never happen; `id` should exist.
  return {
    data: null,
    count: null,
    error: { message: "No valid ordering column found for restaurants query" } as any,
    order_by: "unknown",
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const confidence = getMulti(searchParams, "confidence");
    const conceptType = getMulti(searchParams, "concept_type");
    const alcoholStatus = getMulti(searchParams, "alcohol_status");
    const zipCode = getMulti(searchParams, "zip_code");

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const perPage = Math.min(
      5000,
      Math.max(1, parseInt(searchParams.get("per_page") || "50", 10))
    );
    const from = (page - 1) * perPage;
    const to = from + perPage - 1;

    const { data: restaurants, error, count } =
      await runRestaurantsQueryWithFallback({
        from,
        to,
        confidence,
        conceptType,
        alcoholStatus,
        zipCode,
      });
    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    const normalizedRestaurants = (restaurants || []).map(normalizeRestaurantRow);

    // Filter options: keep the existing UI contract (confidence + zip),
    // but base confidence on numeric confidence_score buckets.
    const filters = {
      confidence_options: ["High", "Medium", "Low"],
      concept_type_options: [],
      alcohol_status_options: [],
      zip_code_options: Array.from(
        new Set(
          normalizedRestaurants
            .map((r: any) => r.zip_code as string | null | undefined)
            .map((z) => (z ?? "").trim())
            .filter((z) => z.length > 0)
        )
      ).sort(),
    };

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    return NextResponse.json({
      restaurants: normalizedRestaurants,
      total,
      page,
      per_page: perPage,
      total_pages: totalPages,
      filters,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}


