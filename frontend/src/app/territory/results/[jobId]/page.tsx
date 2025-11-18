"use client";

import { useEffect, useState } from "react";
import { TerritoryJobMap } from "@/components/TerritoryJobMap";
import { RestaurantMarker } from "@/lib/db/territory-jobs";
import Link from "next/link";
import { Map as MapIcon, List } from "lucide-react";

const BACKEND_API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL
  ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/territory-jobs`
  : "https://api.openingsignal.com/api/territory-jobs";

export default function TerritoryJobResults({
  params,
}: {
  params: { jobId: string };
}) {
  const [view, setView] = useState<"map" | "table">("map");
  const [mapRestaurants, setMapRestaurants] = useState<RestaurantMarker[]>([]);
  const [tableRestaurants, setTableRestaurants] = useState<RestaurantMarker[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "success" | "failed">("all");
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    green: 0,
    red: 0,
    success_rate: "0",
  });

  useEffect(() => {
    loadResults();
  }, [params.jobId]);

  const loadResults = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch results from backend API
      const response = await fetch(
        `${BACKEND_API_BASE}/${params.jobId}/results?success_only=false&limit=10000`
      );

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const data = await response.json();

      console.log("Backend API Response Full Data:", {
        firstResult: data.results[0],
        firstResultKeys: data.results[0] ? Object.keys(data.results[0]) : [],
        firstContact: data.results[0]?.contacts?.[0],
        contactKeys: data.results[0]?.contacts?.[0]
          ? Object.keys(data.results[0]?.contacts?.[0])
          : [],
        totalResults: data.results?.length,
      });

      // LA area bounds validation
      const isWithinLAArea = (lat: number, lon: number): boolean => {
        const LALatMin = 33;
        const LALatMax = 35;
        const LALonMin = -119;
        const LALonMax = -117;
        return (
          lat >= LALatMin &&
          lat <= LALatMax &&
          lon >= LALonMin &&
          lon <= LALonMax
        );
      };

      // Filter out restaurants with corrupted geocodes outside LA area
      const validResults = data.results.filter((result: any) => {
        if (
          result.restaurant_lat &&
          result.restaurant_lng &&
          !isWithinLAArea(result.restaurant_lat, result.restaurant_lng)
        ) {
          console.warn(
            `Filtering out restaurant with invalid geocode: "${result.restaurant_name}"`,
            {
              lat: result.restaurant_lat,
              lng: result.restaurant_lng,
            }
          );
          return false;
        }
        return true;
      });

      // Transform backend results to our RestaurantMarker format
      const mapData: RestaurantMarker[] = validResults.map((result: any) => {
        // Get primary contact info from backend
        const primaryContact =
          result.contacts && result.contacts.length > 0
            ? result.contacts[0]
            : null;

        // Extract phone number from contacts array
        const phoneNumber =
          primaryContact &&
          primaryContact.phones &&
          primaryContact.phones.length > 0
            ? primaryContact.phones[0]
            : null;

        console.log("Processing result:", {
          restaurant: result.restaurant_name,
          address: result.address,
          addressIsEmpty: !result.address,
          addressLength: result.address?.length || 0,
          hasContact: !!primaryContact,
          contactName: primaryContact?.name,
          contactPhone: phoneNumber,
          entityNumber: result.business_info?.entity_number,
          allResultKeys: Object.keys(result),
        });

        return {
          id: result.id,
          territory_id: params.jobId,
          restaurant_id: result.restaurant_id,
          restaurant_name: result.restaurant_name,
          address: result.address || "",
          zip_code: result.zip_code,
          lat: result.restaurant_lat,
          lon: result.restaurant_lng,
          confidence_score: 75, // Backend doesn't return this, use default
          has_contact: !!primaryContact && result.success,
          success: result.success,
          contact: primaryContact
            ? {
                name: primaryContact.name,
                email: primaryContact.email,
                phone_number: phoneNumber,
                agent_name: primaryContact.name,
                agent_phone: phoneNumber,
                agent_address: primaryContact.address,
                entity_name: result.restaurant_business_name,
                entity_number: result.business_info?.entity_number,
              }
            : undefined,
        };
      });

      setMapRestaurants(mapData);

      // Calculate stats
      const greenCount = mapData.filter((r) => r.has_contact).length;
      const redCount = mapData.filter((r) => !r.has_contact).length;
      const total = mapData.length;

      setStats({
        total,
        green: greenCount,
        red: redCount,
        success_rate: total > 0 ? ((greenCount / total) * 100).toFixed(0) : "0",
      });

      // Apply filters
      filterRestaurants(mapData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load results");
      console.error("Failed to load results:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const filterRestaurants = (restaurants: RestaurantMarker[]) => {
    let filtered = restaurants;

    if (filter === "success") {
      filtered = restaurants.filter((r) => r.has_contact);
    } else if (filter === "failed") {
      filtered = restaurants.filter((r) => !r.has_contact);
    }

    setTableRestaurants(filtered);
  };

  useEffect(() => {
    filterRestaurants(mapRestaurants);
  }, [filter, mapRestaurants]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-red-800 mb-2">
              Error Loading Results
            </h2>
            <p className="text-red-700 mb-4">{error}</p>
            <Link
              href="/territory/search"
              className="inline-block px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              Back to Search
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <Link
                href="/territory/search"
                className="text-blue-600 hover:text-blue-800 mb-2 inline-block"
              >
                ← Back to Search
              </Link>
              <h1 className="text-3xl font-bold text-gray-900">
                Territory Results
              </h1>
              <p className="text-gray-600 text-sm mt-1">
                Job ID: {params.jobId.substring(0, 12)}...
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setView("map")}
                className={`px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors ${
                  view === "map"
                    ? "bg-blue-500 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                <MapIcon className="w-4 h-4" />
                Map
              </button>
              <button
                onClick={() => setView("table")}
                className={`px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors ${
                  view === "table"
                    ? "bg-blue-500 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                <List className="w-4 h-4" />
                Table
              </button>
            </div>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-sm text-gray-600">Total Restaurants</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 border-l-4 border-green-500">
              <p className="text-sm text-gray-600">With Contact</p>
              <p className="text-2xl font-bold text-green-600">{stats.green}</p>
            </div>
            <div className="bg-red-50 rounded-lg p-3 border-l-4 border-red-500">
              <p className="text-sm text-gray-600">No Contact</p>
              <p className="text-2xl font-bold text-red-600">{stats.red}</p>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 border-l-4 border-blue-500">
              <p className="text-sm text-gray-600">Success Rate</p>
              <p className="text-2xl font-bold text-blue-600">
                {stats.success_rate}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        {view === "map" ? (
          <div className="bg-white rounded-lg shadow overflow-hidden h-[600px]">
            <TerritoryJobMap
              restaurants={mapRestaurants}
              title="Restaurant Territory Map"
            />
          </div>
        ) : (
          <>
            {/* Filter Tabs */}
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex gap-2">
                {(["all", "success", "failed"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      filter === f
                        ? "bg-blue-500 text-white"
                        : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                    }`}
                  >
                    {f === "success"
                      ? "With Contact"
                      : f === "failed"
                      ? "No Contact"
                      : "All"}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Cards */}
            {tableRestaurants.length === 0 ? (
              <div className="bg-white rounded-lg shadow p-8 text-center text-gray-600">
                No restaurants found for this filter.
              </div>
            ) : (
              <div className="space-y-3">
                {tableRestaurants.map((result) => (
                  <div
                    key={result.id}
                    className={`rounded-lg border-l-4 p-4 transition-all ${
                      result.has_contact
                        ? "bg-green-50 border-green-500 hover:shadow-md"
                        : "bg-red-50 border-red-500 hover:shadow-md"
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-900 text-base">
                          {result.restaurant_name}
                        </h3>
                        {result.address ? (
                          <p className="text-sm text-gray-700 mt-1">
                            {result.address}
                          </p>
                        ) : (
                          <p className="text-sm text-gray-400 mt-1 italic">
                            Address not available
                          </p>
                        )}
                        <p className="text-sm text-gray-600 mt-1">
                          📍 {result.zip_code}
                        </p>
                      </div>
                      <span
                        className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full flex-shrink-0 ml-3 ${
                          result.has_contact
                            ? "bg-green-200 text-green-800"
                            : "bg-red-200 text-red-800"
                        }`}
                      >
                        {result.has_contact ? "✓ Has Contact" : "No Contact"}
                      </span>
                    </div>

                    {/* Content Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {/* Entity Info */}
                      <div>
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                          Entity
                        </p>
                        {result.contact?.entity_name ? (
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {result.contact.entity_name}
                            </p>
                            <p className="text-xs text-gray-500">
                              #{result.contact.entity_number}
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-gray-400">N/A</p>
                        )}
                      </div>

                      {/* Agent Name */}
                      <div>
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                          Agent
                        </p>
                        {result.contact?.agent_name ? (
                          <p className="text-sm font-medium text-gray-900">
                            {result.contact.agent_name}
                          </p>
                        ) : (
                          <p className="text-sm text-gray-400">N/A</p>
                        )}
                      </div>

                      {/* Phone */}
                      <div>
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                          Phone
                        </p>
                        {result.contact?.agent_phone ? (
                          <a
                            href={`tel:${result.contact.agent_phone}`}
                            className="text-sm font-medium text-blue-600 hover:underline break-all"
                          >
                            {result.contact.agent_phone}
                          </a>
                        ) : (
                          <p className="text-sm text-gray-400">N/A</p>
                        )}
                      </div>

                      {/* Agent Address */}
                      <div>
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                          Address
                        </p>
                        {result.contact?.agent_address ? (
                          <p className="text-sm text-gray-700">
                            {result.contact.agent_address}
                          </p>
                        ) : (
                          <p className="text-sm text-gray-400">N/A</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
