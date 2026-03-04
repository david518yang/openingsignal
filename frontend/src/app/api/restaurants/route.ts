import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";

interface RestaurantEvidenceRow {
  restaurant_id: string;
  source: string | null;
  raw_data: unknown;
  collected_at: string | null;
}

function canonicalEvidenceSource(source: string): string {
  if (source === "health_inspections") return "health_inspection";
  return source;
}

const SINGLETON_EVIDENCE_SOURCES = new Set([
  "business_license",
  "cub_entitlement",
  "plan_check",
  "ca_sos",
  "google_maps",
  "health_inspection",
  "web_presence",
  "web_research",
  "social_media",
  "opening_analysis",
  "sources",
]);

const MULTI_EVIDENCE_SOURCES = new Set(["abc_key_people"]);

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

function parseJsonSafe(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function sortEvidenceRowsByCollectedAtDesc(
  rows: RestaurantEvidenceRow[]
): RestaurantEvidenceRow[] {
  return [...rows].sort((a, b) => {
    const at = a.collected_at ? new Date(a.collected_at).getTime() : -Infinity;
    const bt = b.collected_at ? new Date(b.collected_at).getTime() : -Infinity;
    return bt - at;
  });
}

function mergeEvidenceRows(
  rows: RestaurantEvidenceRow[]
): Record<string, unknown> | null {
  if (!rows.length) return null;

  const grouped = new Map<string, unknown[]>();
  const sortedRows = sortEvidenceRowsByCollectedAtDesc(rows);

  for (const row of sortedRows) {
    const source = canonicalEvidenceSource(String(row.source ?? "").trim());
    if (!source) continue;

    const parsed = parseJsonSafe(row.raw_data) ?? row.raw_data ?? null;
    if (parsed === null) continue;

    const existing = grouped.get(source) ?? [];
    existing.push(parsed);
    grouped.set(source, existing);
  }

  if (grouped.size === 0) return null;

  const merged: Record<string, unknown> = {};
  const flattenObjectArrayField = (
    payloads: unknown[],
    field: string
  ): unknown[] => {
    const out: unknown[] = [];
    for (const payload of payloads) {
      if (Array.isArray(payload)) {
        out.push(...payload);
        continue;
      }
      if (!payload || typeof payload !== "object") continue;
      const value = (payload as Record<string, unknown>)[field];
      if (Array.isArray(value)) {
        out.push(...value);
      }
    }
    return out;
  };

  grouped.forEach((payloads, source) => {
    if (payloads.length === 0) return;

    if (source === "abc_licenses") {
      merged[source] = flattenObjectArrayField(payloads, "licenses");
      return;
    }

    if (source === "building_permits") {
      merged[source] = flattenObjectArrayField(payloads, "permits");
      return;
    }

    if (SINGLETON_EVIDENCE_SOURCES.has(source)) {
      merged[source] = payloads[0];
      return;
    }

    if (MULTI_EVIDENCE_SOURCES.has(source)) {
      merged[source] = payloads;
      return;
    }

    merged[source] = payloads.length === 1 ? payloads[0] : payloads;
  });

  return Object.keys(merged).length > 0 ? merged : null;
}

function normalizeRestaurantRow(
  row: any,
  pipelineMap?: Map<string, { pipeline_stage: string; updated_at: string }>,
  savedMap?: Map<string, string>,
  evidenceOverride?: unknown
) {
  // Get user-specific pipeline status if available
  const userPipeline = pipelineMap?.get(String(row.id));
  const savedAt = savedMap?.get(String(row.id)) ?? null;
  // Some schemas store coordinates as strings in `latitude`/`longitude`.
  // Older schemas used `lat`/`lon`—guard with optional access.
  const lat = toNumberOrNull((row as any)?.lat ?? row.latitude);
  const lon = toNumberOrNull((row as any)?.lon ?? row.longitude);

  // New Supabase schema uses `address` (street only), `city`, `state`, `zip_code`,
  // plus `restaurant_name`, `business_entity_name`, `restaurant_type`,
  // and coordinates as `latitude`/`longitude` (often strings).
  const street =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;

  // For home-based businesses (comma-separated zip codes), exclude zip from the
  // computed address to avoid displaying the raw "92646,92647,92648,92649" string.
  const isMultiZip = zip.includes(",");
  const addressParts = [street, city, state, ...(isMultiZip ? [] : [zip])].map(
    (p) => String(p || "").trim()
  );
  const computedAddress = addressParts.filter(Boolean).join(", ");

  // For list requests we now select `evidence`/`people` by default.
  // Preserve `undefined` (not loaded) vs `null` (loaded but empty).
  const evidenceRaw =
    evidenceOverride === undefined ? (row as any)?.evidence : evidenceOverride;
  const peopleRaw = (row as any)?.people;
  const evidence = parseJsonSafe(evidenceRaw) ?? evidenceRaw ?? null;
  const people = parseJsonSafe(peopleRaw) ?? peopleRaw ?? null;
  const emails = parseJsonSafe(row.emails);
  const phoneNumbers = Array.isArray(row.phone_numbers)
    ? row.phone_numbers
    : row.phone_numbers ?? [];

  // Parse SOS JSONB fields
  const authorizedEmployees = parseJsonSafe(row.authorized_employees) ?? row.authorized_employees ?? [];
  const sosOrganizers = parseJsonSafe(row.sos_organizers) ?? row.sos_organizers ?? [];
  const openingEstimateJson = parseJsonSafe(row.opening_estimate_json) ?? row.opening_estimate_json ?? null;
  const leadAnalysisJson = parseJsonSafe(row.lead_analysis_json) ?? row.lead_analysis_json ?? null;
  const industryOpportunitiesJson = parseJsonSafe(row.industry_opportunities_json) ?? row.industry_opportunities_json ?? null;
  const legacyEstimate = deriveLegacyOpeningEstimate(row, openingEstimateJson);

  const abcLicenses = Array.isArray((evidence as any)?.abc_licenses)
    ? (evidence as any).abc_licenses
    : [];
  const buildingPermits = Array.isArray((evidence as any)?.building_permits)
    ? (evidence as any).building_permits
    : [];

  const latestPermit =
    buildingPermits
      .map((p: any) => {
        const d = p?.permit_issue_date ?? p?.issue_date ?? p?.date ?? null;
        const ts = d ? new Date(d).getTime() : NaN;
        return { p, ts };
      })
      .filter((x: any) => Number.isFinite(x.ts))
      .sort((a: any, b: any) => b.ts - a.ts)[0]?.p ?? null;

  return {
    ...row,
    // Canonical fields expected by the UI
    llc_name:
      row.llc_name ??
      row.business_entity_name ??
      row.business_name ??
      row.businessName ??
      null,
    dba_name:
      row.dba_name ??
      row.restaurant_name ??
      row.business_name ??
      row.businessName ??
      null,
    concept_type: row.concept_type ?? row.restaurant_type ?? null,
    address: (computedAddress || street || null) as string | null,
    zip_code: (row.zip_code || zip || null) as string | null,
    city: row.city ?? city ?? null,
    state: row.state ?? state ?? null,
    restaurant_name: row.restaurant_name ?? row.dba_name ?? null,
    business_entity_name:
      row.business_entity_name ?? row.llc_name ?? row.business_name ?? null,
    restaurant_type: row.restaurant_type ?? row.concept_type ?? null,
    start_date:
      row.start_date ??
      row.location_start_date ??
      row.locationStartDate ??
      null,
    // Derived helpers from the new `evidence` blob
    evidence,
    people,
    emails: Array.isArray(emails) ? emails : [],
    phone_numbers: phoneNumbers,
    has_alcohol_license:
      typeof row.has_alcohol_license === "boolean"
        ? row.has_alcohol_license
        : abcLicenses.length > 0,
    alcohol_license_details:
      Array.isArray(row.alcohol_license_details) && row.alcohol_license_details.length
        ? row.alcohol_license_details
        : abcLicenses,
    alcohol_license_status:
      row.alcohol_license_status ??
      (abcLicenses.length > 0 ? "Active" : "None"),
    latest_permit_date:
      row.latest_permit_date ??
      row.permit_issue_date ??
      latestPermit?.permit_issue_date ??
      latestPermit?.issue_date ??
      null,
    latest_permit_type:
      row.latest_permit_type ??
      latestPermit?.permit_type ??
      latestPermit?.permit_category ??
      null,
    latest_permit_desc:
      row.latest_permit_desc ??
      latestPermit?.work_description ??
      latestPermit?.description ??
      null,
    building_permit_number:
      row.building_permit_number ??
      latestPermit?.permit_number ??
      latestPermit?.permit_id ??
      null,
    lat,
    lon,
    // Normalize score fields to numbers where possible
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
    // SOS data fields - ensure they're properly parsed
    authorized_employees: authorizedEmployees,
    sos_organizers: sosOrganizers,
    opening_estimate_json: openingEstimateJson,
    lead_analysis_json: leadAnalysisJson,
    industry_opportunities_json: industryOpportunitiesJson,
    estimated_opening_start: legacyEstimate.estimated_opening_start,
    estimated_opening_end: legacyEstimate.estimated_opening_end,
    opening_estimate_method: legacyEstimate.opening_estimate_method,
    analysis_pipeline_version: row.analysis_pipeline_version ?? null,
    analysis_generated_at: row.analysis_generated_at ?? null,
    // Pipeline stage - use per-user status if available, otherwise default to 'new'
    pipeline_stage: userPipeline?.pipeline_stage ?? 'new',
    pipeline_stage_updated_at: userPipeline?.updated_at ?? null,
    // Saved state - per-user
    is_saved: Boolean(savedAt),
    saved_at: savedAt,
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
  // Use wildcard select to be resilient to schema differences.
  // The normalization function will handle missing fields with defaults.
  const orderCandidates = [
    "location_start_date",
    "created_at",
    "updated_at",
    "start_date",
    "id",
  ];

  for (const orderBy of orderCandidates) {
    const supabaseServer = createServerClient();
    let query = supabaseServer
      .from("restaurants")
      .select("*", { count: "exact" })
      .order(orderBy, { ascending: false, nullsFirst: false })
      // Ensure stable pagination: ordering by a non-unique column (e.g. confidence_score)
      // can cause duplicates/missing rows across pages without a deterministic tie-breaker.
      .order("id", { ascending: false })
      .range(opts.from, opts.to);

    // Confidence filter disabled - column may not exist in all schemas
    // const confidenceOr = buildConfidenceOr(opts.confidence);
    // if (confidenceOr) query = query.or(confidenceOr);
    if (opts.conceptType.length) query = query.in("concept_type", opts.conceptType);
    if (opts.alcoholStatus.length)
      query = query.in("alcohol_license_status", opts.alcoholStatus);
    if (opts.zipCode.length) {
      // Two-part strategy for zip filtering:
      // 1) .in() for exact matches — fast, uses index on zip_code column
      // 2) .like() for home-based businesses whose zip_code is comma-separated
      //    (e.g. "92646,92647,92648,92649"). We use a simple LIKE %zip% pattern
      //    to catch these rows. The .in() already handles exact matches, so
      //    any overlap from LIKE is harmless (OR deduplicates).
      const inClause = `zip_code.in.(${opts.zipCode.join(",")})`;
      const likeClauses = opts.zipCode.map(
        z => `zip_code.like.%${z}%`
      );
      query = query.or([inClause, ...likeClauses].join(","));
    }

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

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      alcoholStatus,
      zipCode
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

    const confidence = Array.isArray(body.confidence) ? body.confidence : (body.confidence ? [body.confidence] : []);
    const conceptType = Array.isArray(body.concept_type) ? body.concept_type : (body.concept_type ? [body.concept_type] : []);
    const alcoholStatus = Array.isArray(body.alcohol_status) ? body.alcohol_status : (body.alcohol_status ? [body.alcohol_status] : []);
    const zipCode = Array.isArray(body.zip_code) ? body.zip_code : (body.zip_code ? [body.zip_code] : []);

    const page = Math.max(1, parseInt(body.page || "1", 10));
    const perPage = Math.min(
      5000,
      Math.max(1, parseInt(body.per_page || "50", 10))
    );

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      alcoholStatus,
      zipCode
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

async function handleRestaurantsRequest(
  request: NextRequest,
  page: number,
  perPage: number,
  confidence: string[],
  conceptType: string[],
  alcoholStatus: string[],
  zipCode: string[]
) {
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

  // Get auth token and fetch user's pipeline statuses
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  let pipelineMap = new Map<string, { pipeline_stage: string; updated_at: string }>();
  let savedMap = new Map<string, string>();

  if (token) {
    const supabaseAuth = createServerClient(token);
    const { data: { user } } = await supabaseAuth.auth.getUser(token);
    if (user) {
      const [{ data: pipelineData }, { data: savedData }] = await Promise.all([
        supabaseAuth
          .from('user_restaurant_pipeline')
          .select('restaurant_id, pipeline_stage, updated_at')
          .eq('user_id', user.id),
        supabaseAuth
          .from('user_saved_restaurants')
          .select('restaurant_id, created_at')
          .eq('user_id', user.id),
      ]);

      if (pipelineData) {
        pipelineMap = new Map(
          pipelineData.map(p => [p.restaurant_id, { pipeline_stage: p.pipeline_stage, updated_at: p.updated_at }])
        );
      }

      if (savedData) {
        savedMap = new Map(
          savedData.flatMap((s: any) => {
            const restaurantId = String(s?.restaurant_id ?? "");
            const createdAt =
              typeof s?.created_at === "string" ? s.created_at : null;
            if (!restaurantId || !createdAt) return [];
            return [[restaurantId, createdAt] as [string, string]];
          })
        );
      }
    }
  }

  const evidenceByRestaurant = new Map<string, Record<string, unknown> | null>();
  if ((restaurants || []).length > 0) {
    const restaurantIds = (restaurants || []).map((row: any) => String(row.id));
    const supabaseServer = createServerClient();
    const chunkSize = 200;
    const allEvidenceRows: RestaurantEvidenceRow[] = [];
    let evidenceError: unknown = null;

    for (let i = 0; i < restaurantIds.length; i += chunkSize) {
      const chunk = restaurantIds.slice(i, i + chunkSize);
      const { data, error } = await supabaseServer
        .from("restaurant_evidence")
        .select("restaurant_id, source, raw_data, collected_at")
        .in("restaurant_id", chunk)
        .order("collected_at", { ascending: false, nullsFirst: false });
      if (error) {
        evidenceError = error;
        break;
      }
      allEvidenceRows.push(...((data as RestaurantEvidenceRow[] | null) ?? []));
    }

    if (evidenceError) {
      console.warn(
        "[restaurants] Failed to load restaurant_evidence for list response; falling back to row.evidence",
        evidenceError
      );
    } else {
      const grouped = new Map<string, RestaurantEvidenceRow[]>();
      for (const row of allEvidenceRows) {
        const restaurantId = String(row.restaurant_id || "").trim();
        if (!restaurantId) continue;
        const list = grouped.get(restaurantId) ?? [];
        list.push(row);
        grouped.set(restaurantId, list);
      }
      grouped.forEach((rows, restaurantId) => {
        evidenceByRestaurant.set(restaurantId, mergeEvidenceRows(rows));
      });
    }
  }

  const normalizedRestaurants = (restaurants || []).map((row) =>
    normalizeRestaurantRow(
      row,
      pipelineMap,
      savedMap,
      evidenceByRestaurant.get(String((row as any).id)) ?? undefined
    )
  );

  // Filter options: keep the existing UI contract (confidence + zip),
  // but base confidence on numeric confidence_score buckets.
  const filters = {
    confidence_options: ["High", "Medium", "Low"],
    concept_type_options: [],
    alcohol_status_options: [],
    zip_code_options: Array.from(
      new Set(
        normalizedRestaurants
          .flatMap((r: any) => {
            const raw = (r.zip_code as string | null | undefined ?? "").trim();
            if (!raw) return [];
            // Split comma-separated zip codes (home-based businesses) into individual values
            return raw.split(",").map((z: string) => z.trim()).filter((z: string) => z.length > 0);
          })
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
}
