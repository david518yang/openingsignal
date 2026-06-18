import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { RESTAURANT_LIST_SELECT } from "@/lib/restaurant-db";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { filterPublicTags, deriveLeadSource, deriveLeadPressTag } from "@/lib/restaurant-tags";
import { formatDisplayAddress } from "@/lib/location-quality";
import {
  formatRestaurantSignalLabel,
  hasAlcoholLicenseSignal,
} from "@/lib/restaurant-signals";
import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";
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
    console.warn("[restaurants] Failed to load profile tier:", profileError.message);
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

/** Safely coerce any DB value into an array. Handles null, undefined, JSON strings, arrays, objects. */
function safeArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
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

function normalizeRestaurantRow(
  row: any,
  pipelineMap?: Map<string, { pipeline_stage: string; updated_at: string }>,
  savedMap?: Map<string, string>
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
  const rawStreet =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;
  const computedAddress = formatDisplayAddress(rawStreet, city, state, zip);

  // Normalize all array/JSON fields from DB — any of these can be null, a JSON string, or already parsed
  const emails = safeArray(row.emails);
  const phoneNumbers = normalizePhoneNumbers(row.phone_numbers);
  const people = collectNormalizedPersonContacts({
    people: (row as any)?.people,
    evidence: row.evidence,
  });
  // Hide internal system/provenance tags from the user-facing API. See
  // src/lib/restaurant-tags.ts for the full hide list.
  const tags = filterPublicTags(row.tags);
  const lead_source = deriveLeadSource(row.tags);
  const lead_press_tag = deriveLeadPressTag(row.tags);

  const openingEstimateJson = parseJsonSafe(row.opening_estimate_json) ?? row.opening_estimate_json ?? null;
  const leadAnalysisJson = parseJsonSafe(row.lead_analysis_json) ?? row.lead_analysis_json ?? null;
  const industryOpportunitiesJson = parseJsonSafe(row.industry_opportunities_json) ?? row.industry_opportunities_json ?? null;
  const legacyEstimate = deriveLegacyOpeningEstimate(row, openingEstimateJson);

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
    address: computedAddress as string | null,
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
    people,
    emails: Array.isArray(emails) ? emails : [],
    phone_numbers: phoneNumbers,
    tags,
    lead_source,
    lead_press_tag,
    has_alcohol_license:
      typeof row.has_alcohol_license === "boolean"
        ? row.has_alcohol_license
        : hasAlcoholLicenseSignal(row.signal_abc_license),
    alcohol_license_details: Array.isArray(row.alcohol_license_details) ? row.alcohol_license_details : [],
    alcohol_license_status:
      row.alcohol_license_status ??
      formatRestaurantSignalLabel(row.signal_abc_license) ??
      "None",
    latest_permit_date: row.latest_permit_date ?? row.permit_issue_date ?? null,
    latest_permit_type: row.latest_permit_type ?? null,
    latest_permit_desc: row.latest_permit_desc ?? null,
    building_permit_number: row.building_permit_number ?? null,
    lat,
    lon,
    // Normalize score fields to numbers where possible
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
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

function compareNullableDesc(a: unknown, b: unknown): number {
  const aPresent = a !== null && a !== undefined && String(a).length > 0;
  const bPresent = b !== null && b !== undefined && String(b).length > 0;

  if (aPresent && !bPresent) return -1;
  if (!aPresent && bPresent) return 1;
  if (!aPresent && !bPresent) return 0;

  if (typeof a === "number" && typeof b === "number") {
    return b - a;
  }

  const aString = String(a);
  const bString = String(b);
  if (aString > bString) return -1;
  if (aString < bString) return 1;
  return 0;
}

function compareRowsByOrder(
  orderBy: string,
  a: Record<string, unknown>,
  b: Record<string, unknown>
): number {
  const primary = compareNullableDesc(a[orderBy], b[orderBy]);
  if (primary !== 0) return primary;
  return compareNullableDesc(a.id, b.id);
}

function buildFilters(normalizedRestaurants: any[]) {
  return {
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
}

function buildRestaurantsResponse(
  normalizedRestaurants: any[],
  total: number,
  page: number,
  perPage: number
) {
  return NextResponse.json({
    restaurants: normalizedRestaurants,
    total,
    page,
    per_page: perPage,
    total_pages: Math.max(1, Math.ceil(total / perPage)),
    filters: buildFilters(normalizedRestaurants),
  });
}

async function runRestaurantsQueryWithFallback(opts: {
  tableName?: string;
  from: number;
  to: number;
  confidence: string[];
  conceptType: string[];
  alcoholStatus: string[];
  zipCode: string[];
  token?: string;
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
    // Forward the user's JWT so the request runs as `authenticated` against
    // RLS — without a token we'd hit Postgres as `anon` and the new
    // restaurants_prod policy would return zero rows.
    const supabaseServer = createServerClient(opts.token);
    const tableName = opts.tableName ?? "restaurants_prod";
    let query = supabaseServer
      .from(tableName)
      .select(RESTAURANT_LIST_SELECT, { count: "exact" })
      .eq("display_eligible", true)
      .order(orderBy, { ascending: false, nullsFirst: false })
      // Ensure stable pagination: ordering by a non-unique column (e.g. confidence_score)
      // can cause duplicates/missing rows across pages without a deterministic tie-breaker.
      .order("id", { ascending: false })
      .range(opts.from, opts.to);

    // Confidence filter disabled - column may not exist in all schemas
    // const confidenceOr = buildConfidenceOr(opts.confidence);
    // if (confidenceOr) query = query.or(confidenceOr);
    if (opts.conceptType.length) query = query.in("restaurant_type", opts.conceptType);
    if (opts.alcoholStatus.length)
      query = query.in("signal_abc_license", opts.alcoholStatus);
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
    if (
      msg.includes(`column restaurants.${orderBy} does not exist`) ||
      msg.includes(`column ${tableName}.${orderBy} does not exist`)
    ) {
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

async function runMergedRestaurantsQueriesWithFallback(opts: {
  tables: LeadTableConfig[];
  from: number;
  to: number;
  confidence: string[];
  conceptType: string[];
  alcoholStatus: string[];
  zipCode: string[];
  token?: string;
}) {
  const results = await Promise.all(
    opts.tables.map((table) =>
      runRestaurantsQueryWithFallback({
        tableName: table.name,
        from: 0,
        to: opts.to,
        confidence: opts.confidence,
        conceptType: opts.conceptType,
        alcoholStatus: opts.alcoholStatus,
        zipCode: opts.zipCode,
        token: opts.token,
      })
    )
  );

  const errored = results.find((result) => result.error);
  if (errored?.error) {
    return {
      data: null,
      count: null,
      error: errored.error,
      order_by: errored.order_by as string,
    };
  }

  const orderBy = (results[0]?.order_by as string | undefined) ?? "id";
  const rows = results.flatMap((result, index) => {
    const table = opts.tables[index];
    return (result.data || []).map((row: any) => ({
      ...row,
      vertical: table.vertical,
    }));
  });

  rows.sort((a, b) => compareRowsByOrder(orderBy, a, b));

  return {
    data: rows.slice(opts.from, opts.to + 1),
    count: results.reduce((sum, result) => sum + (result.count ?? 0), 0),
    error: null,
    order_by: orderBy,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const confidence = getMulti(searchParams, "confidence");
    const conceptType = getMulti(searchParams, "concept_type");
    const alcoholStatus = getMulti(searchParams, "alcohol_status");
    const zipCode = getMulti(searchParams, "zip_code");
    const verticals = getMulti(searchParams, "vertical");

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
      zipCode,
      verticals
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
    const { searchParams } = new URL(request.url);
    const body = await request.json();

    const confidence = Array.isArray(body.confidence) ? body.confidence : (body.confidence ? [body.confidence] : []);
    const conceptType = Array.isArray(body.concept_type) ? body.concept_type : (body.concept_type ? [body.concept_type] : []);
    const alcoholStatus = Array.isArray(body.alcohol_status) ? body.alcohol_status : (body.alcohol_status ? [body.alcohol_status] : []);
    const zipCode = Array.isArray(body.zip_code) ? body.zip_code : (body.zip_code ? [body.zip_code] : []);
    const queryVerticals = getMulti(searchParams, "vertical");
    const verticals = queryVerticals.length > 0 ? queryVerticals : getBodyArray(body.vertical);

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
      zipCode,
      verticals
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
  zipCode: string[],
  verticals: string[] = []
) {
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const wantRetail = verticals.includes("retail");
  const requestSession = wantRetail ? await getRequestSession(token) : null;
  const isAdmin = normalizeTier(requestSession?.tier) === "admin";
  const tables = getLeadTables(verticals, isAdmin);

  if (tables.length === 0) {
    return buildRestaurantsResponse([], 0, page, perPage);
  }

  const shouldUseLegacyFoodQuery =
    tables.length === 1 && tables[0].vertical === "food";

  const { data: restaurants, error, count } = shouldUseLegacyFoodQuery
    ? await runRestaurantsQueryWithFallback({
      from,
      to,
      confidence,
      conceptType,
      alcoholStatus,
      zipCode,
      token,
    })
    : await runMergedRestaurantsQueriesWithFallback({
      tables,
      from,
      to,
      confidence,
      conceptType,
      alcoholStatus,
      zipCode,
      token,
    });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  // Reuse the already-extracted token to fetch user's pipeline statuses.
  let pipelineMap = new Map<string, { pipeline_stage: string; updated_at: string }>();
  let savedMap = new Map<string, string>();

  if (token) {
    const supabaseAuth = createServerClient(token);
    let userId = requestSession?.userId ?? null;

    if (!userId) {
      const { data: { user } } = await supabaseAuth.auth.getUser(token);
      userId = user?.id ?? null;
    }

    if (userId) {
      const [{ data: pipelineData }, { data: savedData }] = await Promise.all([
        supabaseAuth
          .from('user_restaurant_pipeline')
          .select('restaurant_id, pipeline_stage, updated_at')
          .eq('user_id', userId),
        supabaseAuth
          .from('user_saved_restaurants')
          .select('restaurant_id, created_at')
          .eq('user_id', userId),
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

  const normalizedRestaurants = (restaurants || []).map((row) =>
    normalizeRestaurantRow(row, pipelineMap, savedMap)
  );

  const total = count ?? 0;
  return buildRestaurantsResponse(normalizedRestaurants, total, page, perPage);
}
