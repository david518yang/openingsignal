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
      <div className="min-h-screen bg-background py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <Link
            href="/territory/search"
            className="inline-flex items-center gap-1 text-primary hover:text-primary/80 text-sm font-medium mb-4"
          >
            ← Back
          </Link>
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-6">
            <h2 className="text-lg font-syne font-semibold text-destructive mb-2">
              Error Loading Results
            </h2>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Link
              href="/territory/search"
              className="inline-block px-4 py-2 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 text-sm font-medium transition-colors"
            >
              Back to Search
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Redesigned */}
      <div className="bg-card border-b border-border/50 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div className="flex-1 min-w-0">
              <Link
                href="/territory/search"
                className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 text-xs font-semibold mb-3 transition-colors"
              >
                <span>←</span>
                <span>Back to Search</span>
              </Link>
              <h1 className="text-3xl md:text-4xl font-syne font-bold text-foreground">
                Territory Results
              </h1>
              <p className="text-muted-foreground text-xs font-mono mt-2">
                Job ID: {params.jobId.substring(0, 12)}...
              </p>
            </div>

            {/* View Toggle - Redesigned */}
            <div className="flex gap-2 bg-muted/30 border border-border/40 rounded-lg p-1 h-fit flex-shrink-0">
              <button
                onClick={() => setView("map")}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  view === "map"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span>Map</span>
              </button>
              <button
                onClick={() => setView("table")}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  view === "table"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="w-4 h-4" />
                <span>Table</span>
              </button>
            </div>
          </div>

          {/* Modern Statistics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            <div className="group p-4 bg-muted/20 border border-border/40 rounded-lg hover:border-primary/30 hover:bg-muted/40 transition-all">
              <p className="text-xs font-mono text-muted-foreground mb-1">TOTAL</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl md:text-3xl font-syne font-bold text-foreground">
                  {stats.total}
                </p>
                <span className="text-xs text-muted-foreground">items</span>
              </div>
            </div>

            <div className="group p-4 bg-success/10 border border-success/20 rounded-lg hover:border-success/40 transition-all">
              <p className="text-xs font-mono text-success mb-1">WITH CONTACT</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl md:text-3xl font-syne font-bold text-success">
                  {stats.green}
                </p>
                <span className="text-xs text-success/70">found</span>
              </div>
            </div>

            <div className="group p-4 bg-destructive/10 border border-destructive/20 rounded-lg hover:border-destructive/40 transition-all">
              <p className="text-xs font-mono text-destructive mb-1">NO CONTACT</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl md:text-3xl font-syne font-bold text-destructive">
                  {stats.red}
                </p>
                <span className="text-xs text-destructive/70">missing</span>
              </div>
            </div>

            <div className="group p-4 bg-primary/10 border border-primary/20 rounded-lg hover:border-primary/40 transition-all">
              <p className="text-xs font-mono text-primary mb-1">SUCCESS RATE</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl md:text-3xl font-syne font-bold text-primary">
                  {stats.success_rate}%
                </p>
                <span className="text-xs text-primary/70">coverage</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8">
        {view === "map" ? (
          <div className="glass rounded-lg overflow-hidden h-[600px] border border-border/50">
            <TerritoryJobMap
              restaurants={mapRestaurants}
              title="Restaurant Territory Map"
            />
          </div>
        ) : (
          <>
            {/* Modern Filter Tabs */}
            <div className="mb-6">
              <div className="inline-flex gap-2 bg-muted/20 border border-border/40 rounded-lg p-1">
                {(["all", "success", "failed"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-md text-xs font-semibold transition-all ${
                      filter === f
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f === "success"
                      ? "With Contact"
                      : f === "failed"
                      ? "No Contact"
                      : "All Results"}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Cards - Redesigned */}
            {tableRestaurants.length === 0 ? (
              <div className="glass rounded-lg p-12 text-center border border-border/50">
                <p className="text-muted-foreground">
                  No restaurants found for this filter.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {tableRestaurants.map((result, index) => (
                  <div
                    key={result.id}
                    className={`group relative overflow-hidden rounded-lg border transition-all animate-slideInUp ${
                      result.has_contact
                        ? "border-success/30 bg-success/5 hover:border-success/50 hover:bg-success/10 hover:shadow-md"
                        : "border-destructive/30 bg-destructive/5 hover:border-destructive/50 hover:bg-destructive/10 hover:shadow-md"
                    }`}
                    style={{ animationDelay: `${Math.min(index * 30, 200)}ms` }}
                  >
                    {/* Status indicator bar */}
                    <div
                      className={`absolute top-0 left-0 w-1 h-full transition-all ${
                        result.has_contact
                          ? "bg-gradient-to-b from-success to-success/50"
                          : "bg-gradient-to-b from-destructive to-destructive/50"
                      }`}
                    />

                    <div className="p-4 md:p-5">
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-border/20">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-syne font-bold text-foreground text-base truncate group-hover:text-primary transition-colors">
                            {result.restaurant_name}
                          </h3>
                          {result.address ? (
                            <p className="text-xs md:text-sm text-muted-foreground mt-1 truncate">
                              {result.address}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground/50 mt-1 italic">
                              Address not available
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1 font-mono">
                            {result.zip_code}
                          </p>
                        </div>
                        <div className="flex-shrink-0">
                          <span
                            className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${
                              result.has_contact
                                ? "bg-success/20 text-success"
                                : "bg-destructive/20 text-destructive"
                            }`}
                          >
                            {result.has_contact ? "✓ Contact" : "✗ No Contact"}
                          </span>
                        </div>
                      </div>

                      {/* Contact Information Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Entity Info */}
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-muted-foreground mb-2">ENTITY</p>
                          {result.contact?.entity_name ? (
                            <div>
                              <p className="font-semibold text-foreground text-sm truncate">
                                {result.contact.entity_name}
                              </p>
                              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                                {result.contact.entity_number || "—"}
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground/60">N/A</p>
                          )}
                        </div>

                        {/* Agent Name */}
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-muted-foreground mb-2">AGENT</p>
                          {result.contact?.agent_name ? (
                            <p className="font-semibold text-foreground text-sm truncate">
                              {result.contact.agent_name}
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground/60">N/A</p>
                          )}
                        </div>

                        {/* Phone */}
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-muted-foreground mb-2">PHONE</p>
                          {result.contact?.agent_phone ? (
                            <a
                              href={`tel:${result.contact.agent_phone}`}
                              className="font-semibold text-primary hover:text-primary/80 text-sm break-all transition-colors"
                            >
                              {result.contact.agent_phone}
                            </a>
                          ) : (
                            <p className="text-sm text-muted-foreground/60">N/A</p>
                          )}
                        </div>

                        {/* Agent Address */}
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-muted-foreground mb-2">ADDRESS</p>
                          {result.contact?.agent_address ? (
                            <p className="text-sm text-foreground line-clamp-2">
                              {result.contact.agent_address}
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground/60">N/A</p>
                          )}
                        </div>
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
