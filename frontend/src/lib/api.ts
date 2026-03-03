import type { RestaurantEmail } from "@/lib/restaurant-contacts";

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

export interface PhoneNumberRecord {
  number: string;
  source?: string;
  person_name?: string | null;
  notes?: string | null;
}

export interface Restaurant {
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
  people?: any;
  reasoning?: string | null;
  created_at?: string;
  updated_at?: string;

  // Split prompt outputs
  opening_estimate_json?: OpeningEstimateJson | null;
  lead_analysis_json?: LeadAnalysisJson | null;
  industry_opportunities_json?: IndustryOpportunitiesJson | null;
  analysis_pipeline_version?: string | null;
  analysis_generated_at?: string | null;

  // New SOS data fields
  business_description?: string; // SOS purpose statement
  authorized_employees?: any[]; // Array of authorized agent employees
  management_structure?: string; // How the LLC is managed
  sos_filing_date?: string; // SOS filing date
  sos_status?: string; // SOS status (Active, Suspended, etc.)
  sos_last_updated?: string; // Last updated timestamp from SOS
  sos_organizers?: any[]; // Array of organizers from SOS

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
  alcohol_license_details?: any[];
  latest_permit_date?: string;
  latest_permit_type?: string;
  latest_permit_desc?: string;
  full_permit_desc?: string;
  lat?: number;
  lon?: number;
  evidence?: any;
  sos_search_results?: BusinessSearchResult;
  has_alcohol_license?: boolean;
  building_permit_number?: string;
  construction_valuation?: number; // Construction value for scoring

  // Address details (zoning info)
  address_details?: {
    zoning?: {
      zone_code: string;
      classification: string;
      allows_food_service: boolean;
      lookup_at?: string;
      error?: string | null;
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
  filters: FilterOptions;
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
  address: string | null;
  zip_code: string | null;
  city: string | null;
  estimated_opening_start: string | null;
  estimated_opening_end: string | null;
  location_start_date: string | null;
  created_at: string | null;
}

export interface RestaurantPinsResponse {
  pins: RestaurantPin[];
  total: number;
  zip_code_options: string[];
}

export interface BusinessSearchResult {
  query: string;
  results: any[];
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
    alcohol_status?: string[];
    zip_code?: string[];
    page?: number;
    per_page?: number;
  }, accessToken?: string): Promise<RestaurantsResponse> {
    const searchParams = new URLSearchParams();

    if (params?.confidence) {
      params.confidence.forEach((c) => searchParams.append("confidence", c));
    }
    if (params?.concept_type) {
      params.concept_type.forEach((c) =>
        searchParams.append("concept_type", c)
      );
    }
    if (params?.alcohol_status) {
      params.alcohol_status.forEach((c) =>
        searchParams.append("alcohol_status", c)
      );
    }
    if (params?.zip_code) {
      params.zip_code.forEach((c) => searchParams.append("zip_code", c));
    }
    if (params?.page) {
      searchParams.append("page", params.page.toString());
    }
    if (params?.per_page) {
      searchParams.append("per_page", params.per_page.toString());
    }

    const url = `${this.baseUrl}/api/restaurants?${searchParams}`;
    console.log("Fetching restaurants from:", url);

    const headers: HeadersInit = {};
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      const response = await fetch(url, { headers });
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
  }): Promise<RestaurantPinsResponse> {
    const searchParams = new URLSearchParams();
    if (params?.zip_code) {
      params.zip_code.forEach((c) => searchParams.append("zip_code", c));
    }

    const url = `${this.baseUrl}/api/restaurants/pins?${searchParams}`;
    console.log("Fetching restaurant pins from:", url);

    try {
      const response = await fetch(url);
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
    accessToken?: string
  ): Promise<RestaurantDetailResponse> {
    const headers: HeadersInit = {};
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${this.baseUrl}/api/restaurants/${id}`, {
      headers,
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch restaurant: ${response.statusText}`);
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
  ): Promise<any> {
    const response = await fetch(
      `${
        this.baseUrl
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

export interface ScoredPhone {
  number: string;
  confidence: number;
  type: string;
  sources: string[];
  isSubjectPhone: boolean;
}

export interface PDLEnrichmentSignal {
  label: string;
  strength: "high" | "medium" | "low";
  weight: number;
}

export interface PDLEnrichmentContactPresence {
  mobile_phone: boolean;
  phone_numbers: boolean;
  emails: boolean;
  personal_emails: boolean;
  recommended_personal_email: boolean;
  work_email: boolean;
  linkedin_url: boolean;
}

export interface PDLEnrichmentSummary {
  provider: "peopledatalabs";
  status: "matched" | "not_found";
  attempted_strategies: string[];
  selected_strategy: string | null;
  likelihood: number | null;
  matched_fields: string[];
  confidence: number;
  confidence_breakdown: {
    likelihood: number;
    matched: number;
    corroboration: number;
    recency: number;
    availability: number;
  };
  strongest_signals: PDLEnrichmentSignal[];
  contact_presence: PDLEnrichmentContactPresence;
  availability_only: boolean;
  diagnostics?: {
    provider_outcome: "matched" | "not_found";
    contact_outcome: "direct_contact" | "availability_only" | "none";
    attempted_strategy_count: number;
    matched_field_count: number;
    decision?: "accepted" | "no_provider_match" | "rejected_by_quality";
    rejection_reason?: string | null;
    response_200_count?: number;
    response_404_count?: number;
    selected_strategy_pass?: "strict_contact" | "identity_recall" | null;
    selected_min_likelihood?: number | null;
    local_match_mode?: "exact_name" | "fuzzy_name" | "no_local_record";
    local_source?: "people" | "sos_organizers" | "authorized_employees" | null;
  };
  person: {
    id: string | null;
    full_name: string | null;
    job_title: string | null;
    job_company_name: string | null;
    linkedin_url: string | null;
    location_name: string | null;
    job_last_verified: string | null;
    job_last_changed: string | null;
  };
}

export interface ContactEnrichmentResult {
  phones: Array<{ number: string; type: string; carrier_type: string; carrier: string; is_subject_phone: boolean }>;
  emails: string[];
  scored_phones?: ScoredPhone[];
  cached: boolean;
  matched?: boolean;
  provider?: "peopledatalabs";
  phone_number: string | null;
  phone_type: string | null;
  contact_info: { phone: string | null; email: string | null } | null;
  pdl_enrichment?: PDLEnrichmentSummary;
  provider_results?: Array<{
    provider: "searchbug" | "pdl";
    phone_count: number;
    email_count: number;
    attempts: Array<{
      strategy: string;
      provider_status: string;
      response_status: number | null;
      matched: boolean;
      likelihood: number | null;
      matched_fields: string[];
      latency_ms: number;
      error: string | null;
    }>;
    summary: Record<string, unknown> | null;
  }>;
  lookupCount?: number;
  lookupLimit?: number;
  lookupMonth?: string;
}

export async function enrichContact(
  params: { restaurantId: string | number; personName: string },
  accessToken?: string
): Promise<ContactEnrichmentResult> {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const response = await fetch("/api/pdl/enrich", {
    method: "POST",
    headers,
    body: JSON.stringify({
      restaurantId: params.restaurantId,
      personName: params.personName,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    try {
      const parsed = JSON.parse(errorBody);
      if (parsed.code === "LOOKUP_LIMIT_REACHED") {
        throw new Error("LOOKUP_LIMIT_REACHED");
      }
    } catch (e) {
      if (e instanceof Error && e.message === "LOOKUP_LIMIT_REACHED") throw e;
    }
    throw new Error(`Contact enrichment failed: ${response.statusText} - ${errorBody}`);
  }

  return response.json();
}

export const api = new RestaurantAPI();
