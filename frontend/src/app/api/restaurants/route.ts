import { contactQuality } from "@/lib/contact-quality";
import { NextRequest, NextResponse } from "next/server";
import { compareOfficialFilings, isOfficialFilingSort } from "@/lib/official-filing-sort";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { RESTAURANT_LIST_SELECT } from "@/lib/restaurant-db";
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
import { mergeEvidenceRows, type RestaurantEvidenceRow } from "@/lib/restaurant-evidence-server";
import { EVIDENCE_DETAIL_SELECT } from "@/lib/evidence-record";
import {
  collectWebsiteEvidencePages,
  withVerifiedWebsiteUrls,
} from "@/lib/list-website-provenance";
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
const WEBSITE_EVIDENCE_SOURCES = ["web_research", "web_presence", "google_maps"];

/**
 * Hydrate one compact, page-bounded field for the card's contact label. This
 * uses the same evidence merge path as the detail route, but never sends raw
 * evidence to the list response.
 */
async function addVerifiedWebsiteUrls(
  rows: Array<Record<string, unknown> & { id: string | number; lead_kind?: LeadKind }>,
  token: string,
): Promise<Array<Record<string, unknown> & { id: string | number; lead_kind?: LeadKind }>> {
  const byKind = {
    food: rows.filter((row) => row.lead_kind !== "retail").map((row) => String(row.id)),
    retail: rows.filter((row) => row.lead_kind === "retail").map((row) => String(row.id)),
  };
  const evidenceByLead = new Map<string, RestaurantEvidenceRow[]>();

  const load = async (
    client: ReturnType<typeof createServerClient>,
    table: "restaurant_evidence_prod" | "retail_evidence_prod",
    ids: string[],
  ) => {
    for (let index = 0; index < ids.length; index += LIST_ID_CHUNK) {
      const pages = await collectWebsiteEvidencePages(async (from, to) => {
        const { data, error } = await client
          .from(table)
          .select(EVIDENCE_DETAIL_SELECT)
          .in("restaurant_id", ids.slice(index, index + LIST_ID_CHUNK))
          .in("source", WEBSITE_EVIDENCE_SOURCES)
          .is("raw_data->>revoked_at", null)
          .order("collected_at", { ascending: false, nullsFirst: false })
          .order("id", { ascending: true })
          .range(from, to);
        if (error) throw new Error(error.message);
        return (data ?? []) as unknown as RestaurantEvidenceRow[];
      });
      for (const row of pages) {
        const id = String(row.restaurant_id ?? "");
        if (!id) continue;
        const values = evidenceByLead.get(id) ?? [];
        values.push(row);
        evidenceByLead.set(id, values);
      }
    }
  };

  try {
    await Promise.all([
      byKind.food.length
        ? load(createServerClient(token), "restaurant_evidence_prod", byKind.food)
        : Promise.resolve(),
      byKind.retail.length
        ? load(createServiceRoleClient(), "retail_evidence_prod", byKind.retail)
        : Promise.resolve(),
    ]);
  } catch (error) {
    // Contact display remains neutral when optional provenance hydration fails.
    console.warn("[restaurants] Failed to load verified website provenance", error);
    return rows;
  }

  const mergedEvidenceByLead = new Map(
    Array.from(evidenceByLead, ([id, evidence]) => [id, mergeEvidenceRows(evidence)]),
  );
  return withVerifiedWebsiteUrls(rows, mergedEvidenceByLead);
}

function filterRowsByAlcohol<T extends PinRow>(rows: T[], alcoholStatus: string[]): T[] {
  if (!alcoholStatus.length) return rows;
  const wanted = new Set(alcoholStatus);
  return rows.filter((row) => wanted.has(String(row.signal_abc_license ?? "")));
}

async function fetchListRowsByIds(opts: {
  token: string;
  foodIds: string[];
  retailIds: string[];
  latestFiling: boolean;
}): Promise<Array<Record<string, unknown> & { id: string | number; lead_kind?: LeadKind }>> {
  const foodSelect = opts.latestFiling
    ? `${RESTAURANT_LIST_SELECT}, latest_official_filing_date`
    : RESTAURANT_LIST_SELECT;
  const foodClient = createServerClient(opts.token);
  const retailClient = createServiceRoleClient();

  const load = async (
    client: ReturnType<typeof createServerClient>,
    table: "restaurants_prod" | "retail_leads_prod",
    select: string,
    ids: string[]
  ) => {
    const rows: Array<Record<string, unknown> & { id: string | number }> = [];
    for (let i = 0; i < ids.length; i += LIST_ID_CHUNK) {
      const chunk = ids.slice(i, i + LIST_ID_CHUNK);
      const { data, error } = await client
        .from(table)
        .select(select)
        .in("id", chunk)
        .eq("display_eligible", true);
      if (error) throw new Error(error.message);
      rows.push(...(((data ?? []) as unknown) as typeof rows));
    }
    return rows;
  };

  const [food, retail] = await Promise.all([
    opts.foodIds.length
      ? load(foodClient, "restaurants_prod", foodSelect, opts.foodIds)
      : Promise.resolve([]),
    opts.retailIds.length
      ? load(retailClient, "retail_leads_prod", RESTAURANT_LIST_SELECT, opts.retailIds)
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

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      cuisine,
      alcoholStatus,
      zipCode,
      isOfficialFilingSort(searchParams.get("sort_by")),
      vertical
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

    return handleRestaurantsRequest(
      request,
      page,
      perPage,
      confidence,
      conceptType,
      cuisine,
      alcoholStatus,
      zipCode,
      isOfficialFilingSort(body.sort_by),
      vertical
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
  vertical?: string | null
) {
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const access = await requireRestaurantMapAccess(request);
  if (!access.ok) return access.response;


  // Retail is included only when explicitly requested after map access verification.

  if (vertical === "retail" && latestFiling) {
    return NextResponse.json(
      { error: "Recently updated sorting is available for restaurant leads" },
      { status: 400 }
    );
  }

  const token = access.token;

  let pinRows: PinRow[];
  try {
    pinRows = await getEligiblePinRows();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load restaurants" },
      { status: 500 }
    );
  }

  const leadKind = resolveVisibleLeadKind(vertical);
  let matched = filterRowsByZip(
    filterRowsByAlcohol(
      filterRowsByCategory(filterRowsByLeadKind(pinRows, leadKind), conceptType, cuisine),
      alcoholStatus
    ),
    zipCode
  );
  matched = latestFiling
    ? [...matched].sort(compareOfficialFilings)
    : sortNewestFirst(matched);

  const total = matched.length;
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
      token,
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

  // Reuse the already-extracted token to fetch user's pipeline statuses.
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

  restaurants = await addVerifiedWebsiteUrls(restaurants, token);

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
    page,
    per_page: perPage,
    total_pages: totalPages,
    filters,
  });
}
