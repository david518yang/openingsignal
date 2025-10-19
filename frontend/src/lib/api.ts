const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_BASE_URL) {
  console.error("NEXT_PUBLIC_API_URL is not set");
  throw new Error("API URL not configured");
}

// TypeScript assertion: we know API_BASE_URL is defined after the check above
const API_URL = API_BASE_URL as string;

// Debug function to check API connectivity
const checkApiHealth = async () => {
  try {
    const response = await fetch(`${API_URL}/`);
    if (!response.ok) {
      console.error("API health check failed:", response.statusText);
      return false;
    }
    const data = await response.json();
    console.log("API health check successful:", data);
    return true;
  } catch (error) {
    console.error("API health check error:", error);
    return false;
  }
};

export interface Restaurant {
  id: string | number; // UUID from Supabase or hash from CSV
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
    this.baseUrl = baseUrl || API_URL;
    console.log("RestaurantAPI initialized with baseUrl:", this.baseUrl);
  }

  async getRestaurants(params?: {
    confidence?: string[];
    concept_type?: string[];
    alcohol_status?: string[];
    zip_code?: string[];
    page?: number;
    per_page?: number;
  }): Promise<RestaurantsResponse> {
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

    try {
      const response = await fetch(url);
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

  async getRestaurant(id: string | number): Promise<Restaurant> {
    const response = await fetch(`${this.baseUrl}/api/restaurants/${id}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch restaurant: ${response.statusText}`);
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

export const api = new RestaurantAPI();
