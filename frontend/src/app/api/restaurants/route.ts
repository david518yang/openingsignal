import { contactQuality } from "@/lib/contact-quality";
import { NextRequest, NextResponse } from "next/server";
import { compareOfficialFilings, isOfficialFilingSort } from "@/lib/official-filing-sort";
import type { createServiceRoleClient } from "@/lib/supabase-server";
import { isResidentialLead, type ZoningBearing } from "@/lib/residential-zoning";
import {
  COMPACT_LIST_JSON_PROJECTIONS,
  LIST_JSON_PROJECTIONS,
  RESTAURANT_COMPACT_LIST_SELECT,
  RESTAURANT_LIST_SELECT,
  isMissingColumnDbError,
  reassembleProjectedJson,
} from "@/lib/restaurant-db";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { filterPublicTags, deriveLeadSource, deriveLeadPressTag } from "@/lib/restaurant-tags";
import { formatDisplayAddress } from "@/lib/location-quality";
import {
  formatRestaurantSignalLabel,
  hasAlcoholLicenseSignal,
} from "@/lib/restaurant-signals";
import { collectHeldPersonContacts, collectNormalizedPersonContacts } from "@/lib/person-contacts";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { leadVerticalForAccess } from "@/lib/retail-access";
import { filterRowsToPlan } from "@/lib/plan-zip-scope";
import {
  filterRowsByCategory,
  filterRowsByLeadKind,
  filterRowsByZip,
  getEligiblePinRows,
  sortNewestFirst,
  type PinRow,
} from "@/lib/restaurant-pins";
import {
  resolveVisibleLeadKind,
  tagLeadSource,
  type LeadKind,
} from "@/lib/lead-kind";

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

  // `restaurants_prod` has no `evidence` column — evidence lives in
  // `restaurant_evidence_prod` and is loaded by the detail/hydrate routes.
  // The list contributes `people` alone; evidence-derived contacts arrive
  // when visible cards are prefetched or the detail panel hydrates.
  const people = collectNormalizedPersonContacts({
    people: (row as any)?.people,
    emails: row.emails,
    phone_numbers: row.phone_numbers,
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
    // Held people (architect, landlord, agent service, prior tenant) are not
    // outreach contacts, but the panel lists them apart so they do not vanish.
    held_people: collectHeldPersonContacts({ people: row.people }),
    owner_from_filing: contactQuality({people: row.people}).ownerFromFiling,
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
    lead_kind: row.lead_kind === "retail" ? "retail" : "food",
    source_table:
      row.source_table === "retail_leads_prod" || row.lead_kind === "retail"
        ? "retail_leads_prod"
        : "restaurants_prod",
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

const LIST_ID_CHUNK = 200;

function filterRowsByAlcohol<T extends PinRow>(rows: T[], alcoholStatus: string[]): T[] {
  if (!alcoholStatus.length) return rows;
  const wanted = new Set(alcoholStatus);

  return rows.filter((row) => wanted.has(String(row.signal_abc_license ?? "")));
}

const compactListSupported: Record<"restaurants_prod" | "retail_leads_prod", boolean> = {
  restaurants_prod: process.env.PIN_COMPACT_COLUMNS !== "0",
  retail_leads_prod: process.env.PIN_COMPACT_COLUMNS !== "0",
};

async function fetchListRowsByIds(opts: {
  /** Service role, after the plan gate: lead tables are closed to user tokens. */
  leads: ReturnType<typeof createServiceRoleClient>;
  foodIds: string[];
  retailIds: string[];
  latestFiling: boolean;
}): Promise<Array<Record<string, unknown> & { id: string | number; lead_kind?: LeadKind }>> {
  const foodSelect = opts.latestFiling
    ? `${RESTAURANT_LIST_SELECT}, latest_official_filing_date`
    : RESTAURANT_LIST_SELECT;

  const compactFoodSelect = opts.latestFiling
    ? `${RESTAURANT_COMPACT_LIST_SELECT}, latest_official_filing_date`
    : RESTAURANT_COMPACT_LIST_SELECT;

  const load = async (
    table: "restaurants_prod" | "retail_leads_prod",
    select: string,
    compactSelect: string,
    ids: string[]
  ) => {
    const chunks: string[][] = [];

    for (let i = 0; i < ids.length; i += LIST_ID_CHUNK) {
      chunks.push(ids.slice(i, i + LIST_ID_CHUNK));
    }

    const runChunks = async (activeSelect: string) => {
      // Chunks are independent; run them together instead of one after another.
      const pages = await Promise.all(
        chunks.map(async (chunk) => {
          const { data, error } = await opts.leads
            .from(table)
            .select(activeSelect)
            .in("id", chunk)
            .eq("display_eligible", true);

          if (error) throw error;

          return ((data ?? []) as unknown) as Array<Record<string, unknown> & { id: string | number }>;
        })
      );

      return pages.flat();
    };

    if (compactListSupported[table]) {
      try {
        const flat = await runChunks(compactSelect);

        return flat.map((row) => reassembleProjectedJson(row, COMPACT_LIST_JSON_PROJECTIONS));
      } catch (error) {
        if (!isMissingColumnDbError(error)) {
          throw new Error(error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error));
        }

        compactListSupported[table] = false;
      }
    }

    try {
      const flat = await runChunks(select);

      return flat.map((row) => reassembleProjectedJson(row, LIST_JSON_PROJECTIONS));
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error));
    }
  };

  const [food, retail] = await Promise.all([
    opts.foodIds.length
      ? load("restaurants_prod", foodSelect, compactFoodSelect, opts.foodIds)
      : Promise.resolve([]),
    opts.retailIds.length
      ? load("retail_leads_prod", RESTAURANT_LIST_SELECT, RESTAURANT_COMPACT_LIST_SELECT, opts.retailIds)
      : Promise.resolve([]),
  ]);

  return [
    ...food.map((row) => tagLeadSource(row, "food")),
    ...retail.map((row) => tagLeadSource(row, "retail")),
  ];
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const confidence = getMulti(searchParams, "confidence");
    const conceptType = getMulti(searchParams, "concept_type");
    const cuisine = getMulti(searchParams, "cuisine");
    const alcoholStatus = getMulti(searchParams, "alcohol_status");
    const zipCode = getMulti(searchParams, "zip_code");
    const vertical = searchParams.get("vertical")?.trim().toLowerCase() || null;

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));

    const perPage = Math.min(
      5000,
      Math.max(1, parseInt(searchParams.get("per_page") || "50", 10))
    );

    const sortBy = searchParams.get("sort_by")?.trim().toLowerCase() || null;
    const includeUserState = searchParams.get("include_user_state") !== "false";

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      cuisine,
      alcoholStatus,
      zipCode,
      isOfficialFilingSort(sortBy),
      vertical,
      undefined,
      sortBy,
      includeUserState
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
    const cuisine = Array.isArray(body.cuisine) ? body.cuisine : (body.cuisine ? [body.cuisine] : []);
    const alcoholStatus = Array.isArray(body.alcohol_status) ? body.alcohol_status : (body.alcohol_status ? [body.alcohol_status] : []);
    const zipCode = Array.isArray(body.zip_code) ? body.zip_code : (body.zip_code ? [body.zip_code] : []);
    const vertical = typeof body.vertical === "string" ? body.vertical.trim().toLowerCase() : null;

    const page = Math.max(1, parseInt(body.page || "1", 10));

    const perPage = Math.min(
      5000,
      Math.max(1, parseInt(body.per_page || "50", 10))
    );

    // Optional row offset; overrides `page`. The list loads rows 0-49 first,
    // then 50-999 with offset 50, so the pair covers the same rows as page 1.
    const offset = Number.isInteger(body.offset) && body.offset >= 0 ? body.offset : undefined;

    const sortBy = typeof body.sort_by === "string" ? body.sort_by.trim().toLowerCase() : null;
    const includeUserState = body.include_user_state !== false;

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      cuisine,
      alcoholStatus,
      zipCode,
      isOfficialFilingSort(sortBy),
      vertical,
      offset,
      sortBy,
      includeUserState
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
  cuisine: string[],
  alcoholStatus: string[],
  zipCode: string[],
  latestFiling: boolean,
  requestedVertical?: string | null,
  offset?: number,
  sortBy?: string | null,
  includeUserState = true
) {
  const from = offset ?? (page - 1) * perPage;
  const to = from + perPage - 1;

  const access = await requireRestaurantMapAccess(request);

  if (!access.ok) return access.response;

  // Retail is admin-only; a non-admin's retail request gets the food feed.
  const vertical = leadVerticalForAccess(access, requestedVertical);

  if (vertical === "retail" && latestFiling) {
    return NextResponse.json(
      { error: "Recently updated sorting is available for restaurant leads" },
      { status: 400 }
    );
  }

  const token = access.token;

  // The user's saved/pipeline state does not depend on the lead rows; start
  // it now so it overlaps the pin and row loads. Wave-2 pagination calls that
  // already loaded user state on wave 1 can pass `include_user_state: false`.
  const supabaseAuth = access.supabase;

  const userStatePromise = includeUserState
    ? Promise.all([
        supabaseAuth
          .from("user_restaurant_pipeline")
          .select("restaurant_id, pipeline_stage, updated_at")
          .eq("user_id", access.user.id),
        supabaseAuth
          .from("user_saved_restaurants")
          .select("restaurant_id, created_at")
          .eq("user_id", access.user.id),
      ])
    : Promise.resolve([{ data: null }, { data: null }]);

  let pinRows: PinRow[];

  try {
    pinRows = await getEligiblePinRows(token, Date.now(), vertical, zipCode);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load restaurants" },
      { status: 500 }
    );
  }

  const leadKind = resolveVisibleLeadKind(vertical);

  let matched = filterRowsToPlan(
    filterRowsByZip(
      filterRowsByAlcohol(
        filterRowsByCategory(filterRowsByLeadKind(pinRows, leadKind), conceptType, cuisine),
        alcoholStatus
      ),
      zipCode
    ),
    access.zipScope
  );

  if (latestFiling) {
    matched = [...matched].sort(compareOfficialFilings);
  } else if (sortBy === "lead_priority") {
    matched = [...matched].sort((a, b) => {
      const pa = typeof a.display_priority === "number" ? a.display_priority : Number.POSITIVE_INFINITY;
      const pb = typeof b.display_priority === "number" ? b.display_priority : Number.POSITIVE_INFINITY;

      if (pa !== pb) return pa - pb;
      const ta = a.created_at ? Date.parse(a.created_at) : 0;
      const tb = b.created_at ? Date.parse(b.created_at) : 0;

      return tb - ta;
    });
  } else {
    matched = sortNewestFirst(matched);
  }

  const total = matched.length;

  // The list hides residential leads by default. Counting them here lets the
  // first page show the exact default count before the rest of the list loads.
  const nonResidentialTotal = matched.filter(
    // Pin rows carry the address_details paths isResidentialLead reads.
    (row) => !isResidentialLead(row as ZoningBearing)
  ).length;

  const pagePins = matched.slice(from, to + 1);

  const foodIds = pagePins
    .filter((row) => row.lead_kind !== "retail")
    .map((row) => String(row.id));

  const retailIds = pagePins
    .filter((row) => row.lead_kind === "retail")
    .map((row) => String(row.id));

  let restaurants: Array<Record<string, unknown> & { id: string | number }>;

  try {
    const fetched = await fetchListRowsByIds({
      leads: access.leads,
      foodIds,
      retailIds,
      latestFiling,
    });

    const byId = new Map(fetched.map((row) => [String(row.id), row]));
    restaurants = pagePins.map((pin) => {
      const full = byId.get(String(pin.id));
      const kind: LeadKind = pin.lead_kind === "retail" ? "retail" : "food";

      return full
        ? tagLeadSource(full, kind)
        : tagLeadSource(pin as PinRow & Record<string, unknown>, kind);
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load restaurants" },
      { status: 500 }
    );
  }

  let pipelineMap = new Map<string, { pipeline_stage: string; updated_at: string }>();
  let savedMap = new Map<string, string>();
  const [{ data: pipelineData }, { data: savedData }] = await userStatePromise;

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

  const normalizedRestaurants = (restaurants || []).map((row) =>
    normalizeRestaurantRow(row, pipelineMap, savedMap)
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

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return NextResponse.json({
    restaurants: normalizedRestaurants,
    total,
    non_residential_total: nonResidentialTotal,
    page,
    per_page: perPage,
    total_pages: totalPages,
    filters,
    ...(includeUserState
      ? {
          user_state: {
            pipeline: Object.fromEntries(pipelineMap),
            saved: Object.fromEntries(savedMap),
          },
        }
      : {}),
  });
}
