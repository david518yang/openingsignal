import type { RestaurantEmail, RestaurantPhoneNumber } from "@/lib/restaurant-contacts";
import type { SavedContactPhone } from "@/lib/contact-enrichment-access";
import { InactiveLeadError, parseInactiveLeadNotice } from "@/lib/inactive-lead";

// The app no longer depends on an external backend base URL.
// All API calls should target Next.js Route Handlers (same-origin).
const API_URL = "";

export interface OpeningEstimateJson {
  estimate_range_start: string | null;
  estimate_range_end: string | null;
  confidence: string;
  primary_basis: string | null;
  reasoning: string;
  risk_factors: string[];
  already_open: boolean;
  lead_status?: string;
  lead_status_reason?: string;
  manual_lock?: boolean;
}

export interface LeadAnalysisCase {
  case_type: "CUB" | "RBPA" | "MPA" | "SPPC" | "ZV" | "MCUP" | string;
  status: string;
  interpretation: string;
}

export interface LeadAnalysisJson {
  establishment_type: string;
  establishment_type_label: string;
  scale_scope: string;
  scale_scope_label: string;
  development_stage: string;
  investment_level: string;
  alcohol_program: string;
  alcohol_detail: string | null;
  prior_location_use: string;
  operator_experience: string;
  web_presence: string;
  entitlement_cases: LeadAnalysisCase[];
  notable_flags: string[];
  brief: string;
  /** Concept axis: cuisine + menu concept ids with the tier that decided them. */
  concept?: LeadConcept | null;
  /** Scale axis: operator scale / ownership / expansion, with basis. */
  operator_profile?: LeadOperatorProfile | null;
}

export interface LeadConcept {
  cuisine: string[];
  concepts: string[];
  basis: string;
  confidence: string;
  sources?: Array<Record<string, unknown>>;
  version?: string;
}

export interface LeadOperatorProfile {
  operator_scale: string;
  ownership_model: string;
  expansion_kind: string;
  basis: string;
  confidence: string;
  evidence?: string[];
  other_site_count?: number;
  version?: string;
}

export interface IndustryOpportunity {
  industry: string;
  industry_label: string;
  signal_strength: "strong" | "moderate";
  timing: "in_window" | "approaching" | "too_early" | "ongoing";
  timing_label: string;
  reason: string;
}

export interface IndustryOpportunitiesJson {
  opportunities: IndustryOpportunity[];
  total_strong: number;
  total_moderate: number;
  lead_summary: string;
}

export type PhoneNumberRecord = RestaurantPhoneNumber;

export type MediaFeedSignalType =
  | "coming_soon"
  | "soft_opening"
  | "grand_opening"
  | "now_open"
  | "expansion"
  | "relocation";

export interface MediaFeedExtraction {
  restaurant_name?: string | null;
  address?: string | null;
  city?: string | null;
  zip_code?: string | null;
  neighborhood?: string | null;
  signal_type?: MediaFeedSignalType | null;
  opening_date_estimate?: string | null;
  cuisine_type?: string | null;
  chef_or_owner?: string | null;
  confidence?: number | null;
  key_excerpt?: string | null;
}

export interface MediaFeedEvidence {
  feed_source?: string | null;
  feed_type?: string | null;
  article_url?: string | null;
  article_title?: string | null;
  article_published_at?: string | null;
  fetched_at?: string | null;
  llm_model?: string | null;
  extraction?: MediaFeedExtraction | null;
}

export interface LeadPhoto {
  id: string;
  source: string;                  // 'instagram_community_feed' | 'instagram_analysis' | 'loopnet:primary_photo' | 'street_view' | 'yelp_listing' | 'manual'
  public_url: string;
  photo_type?: string | null;      // 'storefront' | 'sign' | 'coming_soon_sign' | 'interior' | 'exterior' | 'food' | 'menu' | 'street_view' | ...
  is_primary?: boolean | null;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
  taken_at?: string | null;
  source_url?: string | null;
  source_url_expires_at?: string | null;
  collected_at?: string | null;
}

export interface Restaurant {
  owner_from_filing?: boolean;
  id: string | number; // UUID from Supabase or hash from CSV
  // New schema fields (Supabase)
  restaurant_name?: string;
  emails?: RestaurantEmail[] | null;
  signal_web_presence?: boolean | null;
  signal_instagram?: boolean | null;
  signal_yelp?: boolean | null;
  signal_facebook?: boolean | null;
  signal_website?: boolean | null;
  business_entity_name?: string;
  restaurant_type?: string;
  city?: string;
  state?: string;
  location_start_date?: string;
  phone_numbers?: Array<string | PhoneNumberRecord>;
  /** Accepted, same-location canonical website used only for channel provenance. */
  verified_website_url?: string | null;
  /** Every accepted, same-location operator site; a contact page may live on a second domain. */
  verified_website_urls?: string[] | null;
  people?: unknown;
  /** People held from outreach (architect, landlord, agent service, prior tenant), shown apart from `people`. */
  held_people?: unknown;
  reasoning?: string | null;
  created_at?: string;
  updated_at?: string;
  opening_detected_at?: string | null;
  signals_updated_at?: string | null;
  operational_status?: string | null;

  // Split prompt outputs
  opening_estimate_json?: OpeningEstimateJson | null;
  lead_analysis_json?: LeadAnalysisJson | null;
  industry_opportunities_json?: IndustryOpportunitiesJson | null;
  analysis_pipeline_version?: string | null;
  analysis_generated_at?: string | null;

  // SOS data fields (detail comes from evidence.ca_sos; scoring uses signal_sos)
  business_description?: string; // SOS purpose statement
  signal_sos?: string | boolean | null;
  signal_health_inspection?: string | boolean | null;
  signal_abc_license?: string | boolean | null;
  signal_building_permit?: string | boolean | null;
  signal_business_license?: string | boolean | null;
  signal_grand_opening?: boolean | null;

  // Legacy/canonical fields (kept for backward compatibility across the UI)
  dba_name?: string;
  llc_name?: string;
  address?: string;
  zip_code?: string;
  start_date?: string;
  confidence?: string;
  confidence_score?: number; // Numerical score 0-100
  source_count?: number; // Number of data sources
  concept_type?: string;
  alcohol_license_status?: string;
  alcohol_license_details?: unknown[];
  latest_permit_date?: string;
  // MAX of explicit official filing/application/issue dates from evidence.
  latest_official_filing_date?: string | null;
  latest_permit_type?: string;
  latest_permit_desc?: string;
  full_permit_desc?: string;
  lat?: number;
  lon?: number;
  evidence?: unknown;
  // Set after /api/restaurants/:id or /api/restaurants/hydrate merges evidence.
  evidence_hydrated?: boolean;
  // Photos curated by scripts/utils/photo_storage.py (Supabase Storage URLs).
  // Always sorted by is_primary DESC, collected_at DESC at the API layer.
  photos?: LeadPhoto[] | null;
  // Candidate account; explicit source/evidence determines verified presentation.
  instagram_handle?: string | null;
  instagram_url?: string | null;
  instagram_handle_source?: string | null;
  instagram_handle_verified_at?: string | null;
  sos_search_results?: BusinessSearchResult;
  has_alcohol_license?: boolean;
  building_permit_number?: string;
  construction_valuation?: number; // Construction value for scoring

  // Address details (zoning info)
  address_details?: {
    zoning?: {
      is_residential: boolean;
      classification: string; // "residential" | "commercial" | "mixed_use" | "industrial" | "manufacturing" | "agriculture" | "non_commercial" | "other" | "unknown"
      source: string; // e.g. "ca_gplu", "geocodio", "none"
      details: {
        code?: string;
        jurisdiction?: string;
        ucd_description?: string;
      };
      coordinates?: { lat: number; lon: number };
      lookup_at?: string;
      error?: string | null;
    };
    land_use?: {
      version: string; // "land_use_v2"
      resolved_at?: string;
      verdict: {
        site_kind: 'commercial' | 'residential' | 'mixed' | 'industrial' | 'other' | 'unknown';
        confidence: 'high' | 'medium' | 'low';
        residential_conflict: boolean;
        basis: string[];
      };
      signals?: {
        structure?: { occ_cls?: string; prim_occ?: string; sqfeet?: number } | null;
        assessor?: { use_code?: string; use_description?: string; use_kind?: string } | null;
        parcel_zoning?: { zone_code?: string; zone_description?: string; zone_kind?: string; source?: string } | null;
        general_plan?: { classification?: string; ucd_description?: string } | null;
      };
    };
  };

  // Tags
  tags?: string[];

  // Pipeline stage for sales tracking
  pipeline_stage?: 'new' | 'contacted' | 'engaged' | 'meeting_set' | 'won' | 'lost';
  pipeline_stage_updated_at?: string;

  // Per-user saved location state
  is_saved?: boolean;
  saved_at?: string | null;

  // Estimated opening date range
  estimated_opening_start?: string;
  estimated_opening_end?: string;
  opening_estimate_method?: 'weak_signals' | 'review_based' | 'permit_based' | 'filing_based' | 'direct_source' | string;

  // Discovery source — derived from the `pipeline:*` tag on the row and kept
  // as provenance. Public tag chips are filtered separately at the API level.
  lead_source?: string | null;
  // Press-coverage signal (press_coverage_whatnow / name_resolved_via_press /
  // name_resolved_via_instagram). Preserved as provenance for detail views.
  lead_press_tag?: string | null;

  // Display metadata (computed by scripts/utils/lead_display_metadata.py)
  // Tier: which lane the card lives in (drives sort + filter buckets)
  display_tier?: 'urgent' | 'soon' | 'in_progress' | 'early' | 'radar' | 'name_pending' | null;
  // Priority: integer 1-99 (lower = appears first); used as the canonical default sort
  display_priority?: number | null;
  // Badges: array of {key, label, icon, tone, kind} where icon = lucide-react component name
  display_badges?: Array<{
    key: string;
    label: string;
    icon: string;
    tone: 'red' | 'orange' | 'amber' | 'green' | 'blue' | 'purple' | 'slate' | 'emerald' | string;
    kind: 'primary' | 'coverage' | 'signal';
  }> | null;
  display_metadata_at?: string | null;

  /** Read-time source tag. Food is `restaurants_prod`; retail is `retail_leads_prod`. */
  lead_kind?: "food" | "retail" | null;
  source_table?: "restaurants_prod" | "retail_leads_prod" | null;
}

export interface RestaurantEvidenceRow {
  id: string;
  restaurant_id: string | number;
  source: string | null;
  raw_data: unknown;
  collected_at: string | null;
}

export interface RestaurantDetailResponse extends Restaurant {
  evidence?: unknown;
}

export interface FilterOptions {
  confidence_options: string[];
  concept_type_options: string[];
  alcohol_status_options: string[];
  zip_code_options: string[];
}

export interface RestaurantsResponse {
  restaurants: Restaurant[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  /** Leads left after the default residential filter (same scope as total). */
  non_residential_total?: number;
  filters: FilterOptions;
  user_state?: {
    pipeline: Record<string, { pipeline_stage: string; updated_at: string }>;
    saved: Record<string, string>;
  };
}

// Lightweight pin data for map markers (no evidence, no heavy fields)
export interface RestaurantPin {
  id: string | number;
  lat: number | null;
  lon: number | null;
  restaurant_name: string | null;
  dba_name: string | null;
  llc_name: string | null;
  restaurant_type: string | null;
  /** Type/cuisine/operator pills this lead matches (`categoryKeys`). */
  category_keys?: string[] | null;
  address: string | null;
  zip_code: string | null;
  city: string | null;
  estimated_opening_start: string | null;
  estimated_opening_end: string | null;
  location_start_date: string | null;
  created_at: string | null;
  operational_status: string | null;
  opening_estimate_json?: OpeningEstimateJson | null;
  signal_sos?: string | boolean | null;
  signal_health_inspection?: string | boolean | null;
  signal_abc_license?: string | boolean | null;
  signal_building_permit?: string | boolean | null;
  signal_business_license?: string | boolean | null;
  signal_grand_opening?: boolean | null;
  signal_web_presence?: string | boolean | null;
  signal_instagram?: string | boolean | null;
  signal_facebook?: string | boolean | null;
  signal_yelp?: string | boolean | null;
  signal_website?: string | boolean | null;
  // Only the zoning block is selected for pins — enough for the residential
  // filter to judge a pin without shipping the whole address_details payload
  // for every marker on the map.
  address_details?: {
    zoning?: {
      is_residential?: boolean;
      classification?: string;
    } | null;
  } | null;
  lead_kind?: "food" | "retail" | null;
  /** Store-format food row (grocery, liquor). Display only; see isRetailDisplay. */
  retail_format?: boolean | null;
  source_table?: "restaurants_prod" | "retail_leads_prod" | null;
}

export interface RestaurantPinsResponse {
  recently_added: {
    count: number;
    restaurant_ids: string[];
    most_recent_date: string | null;
  };
  pins: RestaurantPin[];
  total: number;
  zip_code_options: string[];
}

export interface BusinessSearchResult {
  query: string;
  results: unknown[];
  error?: string;
}

export interface Statistics {
  total_restaurants: number;
  by_confidence: Record<string, number>;
  by_concept_type: Record<string, number>;
  by_alcohol_status: Record<string, number>;
  recent_additions: number;
}

export class RestaurantAPI {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? API_URL;
    console.log("RestaurantAPI initialized with baseUrl:", this.baseUrl);
  }

  async getRestaurants(params?: {
    confidence?: string[];
    concept_type?: string[];
    cuisine?: string[];
    alcohol_status?: string[];
    zip_code?: string[];
    page?: number;
    per_page?: number;
    /** Row offset; overrides page. */
    offset?: number;
    /** Unset returns food; "all" includes retail; "retail" returns only retail. */
    vertical?: string;
    sort_by?: "lead_priority" | "recently_updated" | "latest_permit_date";
    include_user_state?: boolean;
  }, accessToken?: string): Promise<RestaurantsResponse> {
    const url = `${this.baseUrl}/api/restaurants`;
    console.log("Fetching restaurants from:", url, "with params:", params);

    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(params || {})
      });

      console.log("Response status:", response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          "API response error:",
          response.status,
          response.statusText,
          errorText
        );
        throw new Error(`Failed to fetch restaurants: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(
        "Successfully fetched restaurants:",
        data.total,
        "restaurants"
      );

      return data;
    } catch (error) {
      console.error("Network error:", error);
      throw error;
    }
  }

  async getRestaurantPins(params?: {
    zip_code?: string[];
    concept_type?: string[];
    cuisine?: string[];
    /** Unset returns food; "all" includes retail; "retail" returns only retail. */
    vertical?: string;
  }, accessToken?: string): Promise<RestaurantPinsResponse> {
    const url = `${this.baseUrl}/api/restaurants/pins`;
    console.log("Fetching restaurant pins from:", url, "with params:", params);

    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(params || {})
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Pins API error:", response.status, errorText);
        throw new Error(`Failed to fetch pins: ${response.statusText}`);
      }

      const data = await response.json();
      console.log("✅ Pins fetched:", data.total, "restaurants");

      return data;
    } catch (error) {
      console.error("Pins fetch error:", error);
      throw error;
    }
  }

  async getFilterOptions(): Promise<FilterOptions> {
    const url = `${this.baseUrl}/api/filters`;
    console.log("Fetching filter options from:", url);

    try {
      const response = await fetch(url);
      console.log("Filter response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Filter API error:", response.status, errorText);
        throw new Error(`Failed to fetch filters: ${response.statusText}`);
      }

      const data = await response.json();
      console.log("✅ Filter options fetched:", {
        zip_codes: data.zip_code_options?.length || 0,
        confidence: data.confidence_options?.length || 0,
      });

      return data;
    } catch (error) {
      console.error("Error fetching filters:", error);
      throw error;
    }
  }

  async getRestaurant(
    id: string | number,
    accessToken?: string,
    vertical?: string
  ): Promise<RestaurantDetailResponse> {
    const headers: HeadersInit = {};

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const query = vertical ? `?vertical=${encodeURIComponent(vertical)}` : "";

    const response = await fetch(`${this.baseUrl}/api/restaurants/${id}${query}`, {
      headers,
    });

    if (response.status === 410) {
      const notice = parseInactiveLeadNotice(await response.json().catch(() => null));

      if (notice) throw new InactiveLeadError(notice);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch restaurant: ${response.statusText}`);
    }

    return response.json();
  }

  async hydrateRestaurants(
    ids: Array<string | number>,
    accessToken?: string,
    vertical?: string
  ): Promise<{ restaurants: RestaurantDetailResponse[] }> {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${this.baseUrl}/api/restaurants/hydrate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ids,
        ...(vertical ? { vertical } : {}),
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to hydrate restaurants: ${response.statusText}`);
    }

    return response.json();
  }

  async updatePipelineStage(
    restaurantId: string | number,
    stage: Restaurant['pipeline_stage'],
    accessToken?: string
  ): Promise<Restaurant> {
    const headers: HeadersInit = { 'Content-Type': 'application/json' };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const response = await fetch(
      `${this.baseUrl}/api/restaurants/${restaurantId}/pipeline`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ pipeline_stage: stage }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to update pipeline stage: ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  async updateSavedStatus(
    restaurantId: string | number,
    saved: boolean,
    accessToken?: string
  ): Promise<{ id: string | number; saved: boolean; saved_at: string | null }> {
    const headers: HeadersInit = { "Content-Type": "application/json" };

    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }

    const response = await fetch(
      `${this.baseUrl}/api/restaurants/${restaurantId}/saved`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ saved }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to update saved status: ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  async searchGoogleMaps(
    restaurantName: string,
    address: string
  ): Promise<unknown> {
    const response = await fetch(
      `${this.baseUrl
      }/api/google-maps-search?restaurant_name=${encodeURIComponent(
        restaurantName
      )}&address=${encodeURIComponent(address)}`
    );

    if (!response.ok) {
      throw new Error(`Failed to search Google Maps: ${response.statusText}`);
    }

    return response.json();
  }

  async getLeadUrls(
    entityName: string,
    address: string = ""
  ): Promise<{ urls: Record<string, string> }> {
    const searchParams = new URLSearchParams({ entity_name: entityName });

    if (address) {
      searchParams.append("address", address);
    }

    const response = await fetch(
      `${this.baseUrl}/api/lead-search-urls?${searchParams}`
    );

    if (!response.ok) {
      throw new Error(`Failed to get lead URLs: ${response.statusText}`);
    }

    return response.json();
  }

  async getStatistics(): Promise<Statistics> {
    const response = await fetch(`${this.baseUrl}/api/stats`);

    if (!response.ok) {
      throw new Error(`Failed to fetch statistics: ${response.statusText}`);
    }

    return response.json();
  }

  async geocodeAddress(address: string): Promise<{
    address: string;
    lat: number | null;
    lon: number | null;
    success: boolean;
    error?: string;
  }> {
    const response = await fetch(`${this.baseUrl}/api/geocode`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ address }),
    });

    if (!response.ok) {
      throw new Error(`Failed to geocode address: ${response.statusText}`);
    }

    return response.json();
  }

}

export interface ContactEnrichmentResult {
  cached: boolean;
  matched: boolean;
  has_direct_contact?: boolean;
  phone: string | null;
  email: string | null;
  phone_type: string | null;
  carrier: string | null;
  carrier_type: string | null;
  sources: string[];
  confidence: number;
  retrieved_at: string;
  lookupCount?: number;
  lookupLimit?: number;
  verified?: boolean;
  verification_grade?: "A" | "B" | "C" | "D" | "F" | null;
  provider_agreement?: "unanimous" | "partial" | "conflicting" | "single_source";
  /**
   * "verified": the people-search hit corroborated the lead (address, filing
   * or city/state). "unverified_possible_match": it did not — the phone/email
   * is somebody with this name, not necessarily the lead's owner.
   */
  match_status?: "verified" | "unverified_possible_match" | null;
  match_basis?: string[];
  match_reasons?: string[];
  match_provider?: string | null;
  /** Every phone a verified SearchBug hit returned, best first. */
  phones?: SavedContactPhone[];
  /** Every email a verified SearchBug hit returned. */
  emails?: string[];
}

export class LookupLimitError extends Error {
  lookupCount: number;
  lookupLimit: number;
  constructor(lookupCount: number, lookupLimit: number) {
    super("LOOKUP_LIMIT_REACHED");
    this.name = "LookupLimitError";
    this.lookupCount = lookupCount;
    this.lookupLimit = lookupLimit;
  }
}

export class ContactEnrichmentUpgradeRequiredError extends Error {
  constructor() {
    super("CONTACT_ENRICHMENT_REQUIRES_PRO");
    this.name = "ContactEnrichmentUpgradeRequiredError";
  }
}

export class ContactEnrichmentTimeoutError extends Error {
  constructor() {
    super("CONTACT_ENRICHMENT_TIMEOUT");
    this.name = "ContactEnrichmentTimeoutError";
  }
}

/** The lookup provider failed (account, outage). The user was not charged. */
export class ContactEnrichmentUnavailableError extends Error {
  constructor() {
    super("CONTACT_PROVIDER_UNAVAILABLE");
    this.name = "ContactEnrichmentUnavailableError";
  }
}

const CONTACT_ENRICHMENT_TIMEOUT_MS = 45000;

export async function enrichContact(
  params: { restaurantId: string | number; personName: string; leadKind?: "food" | "retail" | null },
  accessToken?: string,
  options: { timeoutMs?: number } = {}
): Promise<ContactEnrichmentResult> {
  const headers: HeadersInit = { "Content-Type": "application/json" };

  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? CONTACT_ENRICHMENT_TIMEOUT_MS;
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;

  try {
    response = await fetch("/api/pdl/enrich", {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        restaurantId: params.restaurantId,
        personName: params.personName,
        leadKind: params.leadKind ?? null,
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ContactEnrichmentTimeoutError();
    }

    throw err;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const errorBody = await response.text();

    try {
      const parsed = JSON.parse(errorBody);

      if (parsed.code === "LOOKUP_LIMIT_REACHED") {
        throw new LookupLimitError(parsed.lookupCount ?? 0, parsed.lookupLimit ?? 10);
      }

      if (parsed.code === "CONTACT_ENRICHMENT_REQUIRES_PRO") {
        throw new ContactEnrichmentUpgradeRequiredError();
      }

      if (parsed.code === "CONTACT_PROVIDER_UNAVAILABLE") {
        throw new ContactEnrichmentUnavailableError();
      }
    } catch (e) {
      if (
        e instanceof LookupLimitError ||
        e instanceof ContactEnrichmentUpgradeRequiredError ||
        e instanceof ContactEnrichmentUnavailableError
      ) {
        throw e;
      }
    }

    throw new Error(`Contact enrichment failed: ${response.statusText} - ${errorBody}`);
  }

  return response.json();
}

export const api = new RestaurantAPI();
