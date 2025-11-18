"use client";
import { useState, useEffect, useRef } from "react";
import { Restaurant, FilterOptions } from "../lib/api";
import { RestaurantCard } from "./RestaurantCard";
import { RestaurantMap } from "./RestaurantMap";
import { FilterPanel } from "./FilterPanel";
import { ControlPanel } from "./ControlPanel";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { api } from "../lib/api";
import { useMobile } from "../hooks/useMobile";
import { Menu, Map as MapIcon, List, X, ArrowUpDown } from "lucide-react";
import { DeepDiveModal } from "./DeepDiveModal";
import { PeopleDiveModal } from "./PeopleDiveModal";

const RestaurantLayout = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Mobile state
  const { isMobile, isTablet, isMobileOrTablet } = useMobile();
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(true); // Show map by default
  const [showList, setShowList] = useState(true);
  const [showControlPanel, setShowControlPanel] = useState(false); // Unified control panel state

  // Deep Dive State
  const [isDeepDiveOpen, setIsDeepDiveOpen] = useState(false);
  const [isDeepDiveLoading, setIsDeepDiveLoading] = useState(false);
  const [deepDiveResults, setDeepDiveResults] = useState<any | null>(null);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);
  const [selectedRestaurantForDive, setSelectedRestaurantForDive] =
    useState<Restaurant | null>(null);

  // People Deep Dive State
  const [isPeopleDiveOpen, setIsPeopleDiveOpen] = useState(false);
  const [isPeopleDiveLoading, setIsPeopleDiveLoading] = useState(false);
  const [peopleDiveResults, setPeopleDiveResults] = useState<any | null>(null);
  const [peopleDiveError, setPeopleDiveError] = useState<string | null>(null);
  const [selectedRestaurantForPeopleDive, setSelectedRestaurantForPeopleDive] =
    useState<Restaurant | null>(null);

  const [selectedFilters, setSelectedFilters] = useState<{
    confidence: string[];
    zip_code: string[];
  }>({
    confidence: [],
    zip_code: [],
  });
  const [filterOptions, setFilterOptions] = useState<{
    confidence_options: string[];
    zip_code_options: string[];
  }>({
    confidence_options: [],
    zip_code_options: [],
  });

  // Sort state
  const [sortBy, setSortBy] = useState<string>("none");
  const sortOptions = [
    { value: "none", label: "No sorting" },
    { value: "date_desc", label: "Most recent first" },
    { value: "date_asc", label: "Oldest first" },
    { value: "confidence_desc", label: "Highest confidence first" },
    { value: "confidence_asc", label: "Lowest confidence first" },
  ];

  // Recently Added Filter State
  const [showRecentlyAdded, setShowRecentlyAdded] = useState(false);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Set<string>>(
    new Set()
  );
  const [mostRecentDate, setMostRecentDate] = useState<string | null>(null);

  // Helper to check if any filters are active
  const hasActiveFilters =
    selectedFilters.confidence.length > 0 ||
    selectedFilters.zip_code.length > 0 ||
    showRecentlyAdded;
  const hasActiveSort = sortBy !== "none";

  useEffect(() => {
    const fetchRestaurants = async () => {
      console.log("🔄 Starting to fetch restaurants...");
      setLoading(true);
      setError(null);

      try {
        console.log("📡 Making API call...");
        const data = await api.getRestaurants({
          page: 1,
          per_page: 1000, // Load all restaurants
          confidence:
            selectedFilters.confidence.length > 0
              ? selectedFilters.confidence
              : undefined,
          zip_code:
            selectedFilters.zip_code.length > 0
              ? selectedFilters.zip_code
              : undefined,
        });

        console.log("✅ API call successful:", data);
        console.log("📊 Total restaurants:", data.total);
        console.log(
          "🍽️ First restaurant:",
          data.restaurants[0]?.dba_name || data.restaurants[0]?.llc_name
        );

        // Immediately set ALL restaurants - the map will handle showing what it can
        setRestaurants(data.restaurants);

        // Extract unique zip codes from all restaurants
        const allZipCodes = Array.from(
          new Set(
            data.restaurants
              .map((r) => r.zip_code)
              .filter((z) => z && z.trim() !== "")
          )
        ).sort() as string[];

        setFilterOptions({
          confidence_options: data.filters?.confidence_options || [],
          zip_code_options: allZipCodes,
        });

        setLoading(false);
        console.log("🎉 Restaurant fetch completed successfully!");
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";
        console.error("❌ Error fetching restaurants:", err);
        setError(`Failed to fetch restaurants: ${errorMessage}`);
        setLoading(false);
      }
    };

    fetchRestaurants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selectedFilters)]);

  // Load recently added restaurants
  useEffect(() => {
    const loadRecentlyAddedRestaurants = async () => {
      try {
        console.log("[Recently Added] Loading...");
        const response = await fetch(
          "https://api.openingsignal.com/api/restaurants/recently-added"
        );
        if (response.ok) {
          const data = await response.json();
          console.log("[Recently Added] Data:", {
            count: data.count,
            mostRecentDate: data.most_recent_date,
          });
          setRecentlyAddedIds(new Set(data.restaurant_ids));
          setMostRecentDate(data.most_recent_date);
        }
      } catch (err) {
        console.error("[Recently Added] Error:", err);
      }
    };
    loadRecentlyAddedRestaurants();
  }, []);

  const handleDeepDive = async (restaurant: Restaurant) => {
    setSelectedRestaurantForDive(restaurant);
    setIsDeepDiveOpen(true);
    setIsDeepDiveLoading(true);
    setDeepDiveError(null);
    setDeepDiveResults(null);

    const streamStartTime = Date.now();
    console.log("🚀 DEEP_DIVE_START", {
      timestamp: new Date().toISOString(),
      restaurant: restaurant.dba_name || restaurant.llc_name,
      address: restaurant.address,
    });

    try {
      // Try streaming first, fall back to non-streaming if not available
      try {
        console.log("📡 INITIATING_STREAM", {
          timestamp: new Date().toISOString(),
          endpoint: "/api/deep_dive/stream",
        });

        const generator = api.deepDiveStream(
          restaurant.dba_name || restaurant.llc_name || "",
          restaurant.address || ""
        );

        let updateCount = 0;
        for await (const streamData of generator) {
          updateCount++;
          const elapsedTime = Date.now() - streamStartTime;

          console.log(`📊 STREAM_UPDATE_#${updateCount}`, {
            timestamp: new Date().toISOString(),
            step: streamData.step,
            status: streamData.status,
            elapsedTime: `${elapsedTime}ms`,
            hasOpeningSignals: !!streamData.analysis?.opening_signals,
            sourcesCount:
              streamData.analysis?.opening_signals?.search_results?.results
                ?.length,
            hasMapsData: !!streamData.analysis?.google_maps_data,
            hasSynthesis: !!streamData.analysis?.synthesis,
          });

          // Update results as each step completes
          console.log(`🔄 SETTING_RESULTS_UPDATE_#${updateCount}`, {
            timestamp: new Date().toISOString(),
            step: streamData.step,
          });

          setDeepDiveResults(streamData.analysis);

          if (
            streamData.status === "complete" ||
            streamData.status === "error"
          ) {
            console.log("✅ STREAM_COMPLETE_OR_ERROR", {
              timestamp: new Date().toISOString(),
              status: streamData.status,
              totalTime: `${Date.now() - streamStartTime}ms`,
              totalUpdates: updateCount,
            });

            setIsDeepDiveLoading(false);
            break;
          }
        }
      } catch (streamError) {
        console.warn("⚠️ STREAMING_FALLBACK", {
          timestamp: new Date().toISOString(),
          error:
            streamError instanceof Error
              ? streamError.message
              : String(streamError),
        });
        // Fall back to non-streaming API
        const results = await api.performDeepDive(
          restaurant.dba_name || restaurant.llc_name || "",
          restaurant.address || ""
        );
        console.log("📥 NON_STREAMING_RESULT_RECEIVED", {
          timestamp: new Date().toISOString(),
          hasSynthesis: !!results.synthesis,
          totalTime: `${Date.now() - streamStartTime}ms`,
        });
        setDeepDiveResults(results);
        setIsDeepDiveLoading(false);
      }
    } catch (err) {
      console.error("❌ DEEP_DIVE_ERROR", {
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Deep dive failed",
        totalTime: `${Date.now() - streamStartTime}ms`,
      });
      setDeepDiveError(err instanceof Error ? err.message : "Deep dive failed");
      setIsDeepDiveLoading(false);
    }
  };

  const handlePeopleDive = async (restaurant: Restaurant) => {
    setSelectedRestaurantForPeopleDive(restaurant);
    setIsPeopleDiveOpen(true);
    setIsPeopleDiveLoading(true);
    setPeopleDiveError(null);
    setPeopleDiveResults(null);

    const startTime = Date.now();
    const stepTimings: { [key: string]: number } = {};
    let lastStepTime = startTime;

    console.log("👥 PEOPLE_DIVE_START", {
      timestamp: new Date().toISOString(),
      entity_name: restaurant.llc_name || restaurant.dba_name,
      address: restaurant.address,
    });

    try {
      const businessName = restaurant.llc_name || restaurant.dba_name || "";
      let streamedPeople: any[] = [];
      let currentStep = "";
      let entityData: any = null;

      // Use streaming API to get real-time updates
      try {
        console.log("📡 Using streaming CA SOS search...");
        const generator = api.performPeopleDiveStream(
          businessName,
          restaurant.address || ""
        );

        let lastEventTime: number | null = null;
        const timeoutDuration = 15000; // 15 seconds without events = stream complete
        let streamEnded = false;
        let firstEventReceived = false;

        // Set up a timeout to detect stream end (only after first event)
        let completionTimeout: NodeJS.Timeout | null = setInterval(() => {
          if (!firstEventReceived) {
            // Haven't received first event yet, keep waiting
            return;
          }

          if (
            lastEventTime &&
            Date.now() - lastEventTime > timeoutDuration &&
            !streamEnded
          ) {
            console.log(
              "⏳ Stream timeout - no new events for 15 seconds, marking as complete"
            );
            streamEnded = true;
            if (completionTimeout) {
              clearInterval(completionTimeout);
            }
          }
        }, 500);

        for await (const streamData of generator) {
          const now = Date.now();

          // Mark first event received
          if (!firstEventReceived) {
            firstEventReceived = true;
            console.log(
              "📨 First stream event received, starting completion timeout..."
            );
          }

          lastEventTime = now;
          currentStep = streamData.step;

          // Track timing for each step
          if (streamData.step && streamData.step !== currentStep) {
            const stepDuration = now - lastStepTime;
            if (!stepTimings[currentStep]) {
              stepTimings[currentStep] = stepDuration;
            }
            lastStepTime = now;
          }

          console.log(`👥 Stream Update: ${streamData.step}`, {
            ...streamData,
            elapsed: `${now - startTime}ms`,
            stepTime: `${now - lastStepTime}ms`,
          });

          // If response has people array directly (complete response), use it
          if (streamData.success && Array.isArray(streamData.people)) {
            streamedPeople = streamData.people;
            console.log(`✨ Found ${streamedPeople.length} people in response`);
          }

          // Handle person_found events - collect people as they arrive (for streaming responses)
          if (streamData.step === "person_found" && streamData.person_found) {
            const person = streamData.person_found;
            streamedPeople.push(person);
            console.log(`✨ Found person: ${person.name}`, {
              totalPeopleFound: streamedPeople.length,
              elapsed: `${now - startTime}ms`,
            });
          }

          // Handle entity - from complete response or entity_found event
          if (streamData.entity && !entityData) {
            entityData = streamData.entity;
            console.log(
              `🏢 Entity found: ${streamData.query || businessName}`,
              {
                elapsed: `${now - startTime}ms`,
              }
            );
          }

          // Build result object incrementally and update UI in real-time
          const partialResults = {
            entity_name:
              streamData.query || streamData.entity_name || businessName,
            address: restaurant.address,
            status: streamData.status || "processing",
            step: currentStep,
            message: streamData.message,
            entity: streamData.entity || entityData || {},
            filing_agent: streamData.filing_agent
              ? {
                  name: streamData.filing_agent.name,
                  title: "Filing Agent",
                }
              : entityData?.filing_agent
              ? {
                  name: entityData.filing_agent,
                  title: "Filing Agent",
                }
              : { name: "Information pending", title: "Filing Agent" },
            people: streamedPeople,
            total_people_found: streamedPeople.length,
          };

          setPeopleDiveResults(partialResults);

          // When complete (explicit status or stream ends), mark as done
          if (
            streamData.status === "complete" ||
            streamData.step === "complete" ||
            streamEnded
          ) {
            if (completionTimeout) {
              clearInterval(completionTimeout);
            }
            const totalTime = now - startTime;

            // Log detailed timing breakdown
            console.log("⏱️ TIMING BREAKDOWN", {
              total: `${totalTime}ms`,
              steps: stepTimings,
              perPerson:
                streamedPeople.length > 0
                  ? `${(totalTime / streamedPeople.length).toFixed(0)}ms/person`
                  : "N/A",
            });

            console.log("✅ PEOPLE_DIVE_STREAM_COMPLETE", {
              timestamp: new Date().toISOString(),
              totalTime: `${totalTime}ms`,
              peopleFound: streamedPeople.length,
              reason: streamData.status === "complete" ? "explicit" : "timeout",
            });

            // Set final results with complete status and mark loading as done
            console.log("📝 Setting final results with isComplete: true");
            setPeopleDiveResults({
              ...partialResults,
              status: "complete",
              isComplete: true,
            });
            setIsPeopleDiveLoading(false);
            console.log("✓ Loading state set to false");

            break;
          }
        }

        if (completionTimeout) {
          clearInterval(completionTimeout);
        }
      } catch (streamErr) {
        console.warn(
          "⚠️ Streaming unavailable, falling back to CA SOS search",
          streamErr
        );

        // Fallback: Search CA SOS for people
        const caSOSResults = await api.searchCASOSPeople(businessName);

        console.log("✅ PEOPLE_DIVE_SUCCESS (fallback)", {
          timestamp: new Date().toISOString(),
          entity_name: businessName,
          ca_sos_success: caSOSResults.success,
          ca_sos_people_count: caSOSResults.people?.length || 0,
          totalTime: `${Date.now() - startTime}ms`,
        });

        // Combine results - prioritize CA SOS people data
        const combinedResults = {
          ...streamedPeople,
          ca_sos: caSOSResults,
          people: caSOSResults.people || [],
        };

        setPeopleDiveResults(combinedResults);
        setIsPeopleDiveLoading(false);
      }
    } catch (err) {
      console.error("❌ PEOPLE_DIVE_ERROR", {
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "People dive failed",
        totalTime: `${Date.now() - startTime}ms`,
      });
      setPeopleDiveError(
        err instanceof Error ? err.message : "People dive failed"
      );
      setIsPeopleDiveLoading(false);
    }
  };

  const handleFilterChange = (type: string, values: string[]) => {
    setSelectedFilters((prev) => ({
      ...prev,
      [type]: values,
    }));
  };

  const handleClearAllFilters = () => {
    setSelectedFilters({
      confidence: [],
      zip_code: [],
    });
  };

  const handleRestaurantSelect = (restaurant: Restaurant) => {
    console.log("Restaurant selected:", {
      id: restaurant.id,
      name: restaurant.dba_name || restaurant.llc_name,
      selectedId: selectedRestaurant?.id,
    });
    setSelectedRestaurant(restaurant);

    // Scroll to the selected card in the list
    setTimeout(() => {
      const cardElement = cardRefs.current.get(String(restaurant.id));
      if (cardElement) {
        cardElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 100); // Small delay to ensure state is updated
  };

  const handleRestaurantsUpdate = (updatedRestaurants: Restaurant[]) => {
    // Merge the updated restaurants (with new coordinates) into the full restaurant list
    setRestaurants((prevRestaurants) => {
      const restaurantMap = new Map(prevRestaurants.map((r) => [r.id, r]));

      // Update restaurants that have new coordinates
      updatedRestaurants.forEach((updated) => {
        if (updated.lat && updated.lon) {
          restaurantMap.set(updated.id, updated);
        }
      });

      return Array.from(restaurantMap.values());
    });
  };

  const filteredRestaurants = restaurants.filter((restaurant) => {
    // Apply search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        restaurant.dba_name?.toLowerCase().includes(searchLower) ||
        restaurant.llc_name?.toLowerCase().includes(searchLower) ||
        restaurant.address?.toLowerCase().includes(searchLower);
      if (!matchesSearch) return false;
    }

    // Apply recently added filter
    if (showRecentlyAdded && recentlyAddedIds.size > 0) {
      if (!recentlyAddedIds.has(String(restaurant.id))) return false;
    }

    return true;
  });

  // Sort restaurants based on selected sort option
  const sortedRestaurants = [...filteredRestaurants].sort((a, b) => {
    switch (sortBy) {
      case "date_desc":
        // Most recent first
        const dateA = a.start_date ? new Date(a.start_date).getTime() : 0;
        const dateB = b.start_date ? new Date(b.start_date).getTime() : 0;
        return dateB - dateA;
      case "date_asc":
        // Oldest first
        const dateA_asc = a.start_date ? new Date(a.start_date).getTime() : 0;
        const dateB_asc = b.start_date ? new Date(b.start_date).getTime() : 0;
        return dateA_asc - dateB_asc;
      case "confidence_desc":
        // Highest confidence first
        const confA = a.confidence_score || 0;
        const confB = b.confidence_score || 0;
        return confB - confA;
      case "confidence_asc":
        // Lowest confidence first
        const confA_asc = a.confidence_score || 0;
        const confB_asc = b.confidence_score || 0;
        return confA_asc - confB_asc;
      default:
        return 0; // No sorting
    }
  });

  // Debug logging
  console.log("🔍 Restaurant State Debug:", {
    totalRestaurants: restaurants.length,
    filteredRestaurants: filteredRestaurants.length,
    sortedRestaurants: sortedRestaurants.length,
    sortBy,
    loading,
    error,
    hasRestaurants: restaurants.length > 0,
    firstRestaurant:
      restaurants[0]?.dba_name || restaurants[0]?.llc_name || "No restaurants",
  });

  // Use CSS classes for responsive design instead of JS detection
  return (
    <>
      {/* Mobile Layout - Hidden on desktop */}
      <div className="flex flex-col h-screen bg-gray-50 md:hidden">
        {/* Mobile Header - Simple and clean */}
        <div className="p-3 border-b border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-lg font-bold text-gray-900">
              Restaurant Finder
            </h1>
            <Button
              variant={showMap ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setShowMap(!showMap);
                setShowList(!showMap);
              }}
              className="px-3 py-2 text-xs"
            >
              {showMap ? (
                <>
                  <List className="w-4 h-4 mr-1" />
                  List
                </>
              ) : (
                <>
                  <MapIcon className="w-4 h-4 mr-1" />
                  Map
                </>
              )}
            </Button>
          </div>

          {/* Search Bar */}
          <Input
            type="text"
            placeholder="Search restaurants..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-base"
          />
        </div>

        {/* Control Panel - Unified Sort & Filter */}
        <ControlPanel
          isOpen={showControlPanel}
          onToggle={() => setShowControlPanel(!showControlPanel)}
          hasActiveFilters={hasActiveFilters}
          confidence={selectedFilters.confidence}
          onConfidenceChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, confidence: values }))
          }
          confidenceOptions={filterOptions.confidence_options}
          zipCode={selectedFilters.zip_code}
          onZipCodeChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, zip_code: values }))
          }
          zipCodeOptions={filterOptions.zip_code_options}
          onClearAll={handleClearAllFilters}
        />

        {/* Mobile Content */}
        <div
          className="flex-1 relative bg-gray-50"
          style={{ minHeight: "400px" }}
        >
          {showMap ? (
            <>
              <RestaurantMap
                restaurants={sortedRestaurants}
                selectedRestaurant={selectedRestaurant}
                onRestaurantSelect={handleRestaurantSelect}
                onRestaurantsUpdate={handleRestaurantsUpdate}
              />

              {/* Mobile Restaurant Popup Card */}
              {selectedRestaurant && (
                <div className="absolute bottom-4 left-4 right-4 z-40">
                  <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4 mx-2">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-bold text-gray-900 truncate">
                          {selectedRestaurant.dba_name ||
                            selectedRestaurant.llc_name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {selectedRestaurant.address}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedRestaurant(null)}
                        className="p-1 h-8 w-8 flex-shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">Confidence:</span>
                        <span className="font-medium">
                          {selectedRestaurant.confidence_score?.toFixed(0) || 0}
                          /100
                        </span>
                      </div>

                      {selectedRestaurant.concept_type && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">Type:</span>
                          <span className="font-medium capitalize">
                            {selectedRestaurant.concept_type.replace("_", " ")}
                          </span>
                        </div>
                      )}

                      {selectedRestaurant.start_date && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">Start Date:</span>
                          <span className="font-medium">
                            {new Date(
                              selectedRestaurant.start_date
                            ).toLocaleDateString()}
                          </span>
                        </div>
                      )}

                      {selectedRestaurant.alcohol_license_status && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">Alcohol:</span>
                          <span className="font-medium capitalize">
                            {selectedRestaurant.alcohol_license_status}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <Button
                        onClick={() => {
                          setShowMap(false);
                          setShowList(true);
                          // Scroll to the selected restaurant in the list
                          setTimeout(() => {
                            const restaurantElement = cardRefs.current.get(
                              String(selectedRestaurant.id)
                            );
                            if (restaurantElement) {
                              restaurantElement.scrollIntoView({
                                behavior: "smooth",
                                block: "center",
                              });
                            }
                          }, 100);
                        }}
                        className="w-full"
                        size="sm"
                      >
                        View Details
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="h-full overflow-y-auto">
              {/* Results Header with Sort */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-700">
                    {loading
                      ? "Loading..."
                      : `${sortedRestaurants.length} restaurant${
                          sortedRestaurants.length !== 1 ? "s" : ""
                        }`}
                  </p>
                  <div className="flex items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-2 py-1 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {sortOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {selectedRestaurant && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRestaurant(null)}
                        className="text-xs"
                      >
                        Clear Selection
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Restaurant List */}
              <div className="p-3 space-y-3">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-3 text-gray-600">
                      Loading restaurants...
                    </span>
                  </div>
                ) : error ? (
                  <div className="text-center py-8">
                    <p className="text-red-500 mb-2">{error}</p>
                    <Button
                      onClick={() => window.location.reload()}
                      variant="outline"
                      size="sm"
                    >
                      Retry
                    </Button>
                  </div>
                ) : sortedRestaurants.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 mb-4">
                      No restaurants found matching your criteria.
                    </p>
                    <Button
                      onClick={handleClearAllFilters}
                      variant="outline"
                      size="sm"
                    >
                      Clear Filters
                    </Button>
                  </div>
                ) : (
                  sortedRestaurants.map((restaurant, index) => {
                    return (
                      <div
                        key={restaurant.id}
                        ref={(el) => {
                          if (el) {
                            cardRefs.current.set(String(restaurant.id), el);
                          } else {
                            cardRefs.current.delete(String(restaurant.id));
                          }
                        }}
                        className="transform transition-transform duration-150 active:scale-95"
                      >
                        <RestaurantCard
                          restaurant={restaurant}
                          onClick={() => handleRestaurantSelect(restaurant)}
                          isSelected={selectedRestaurant?.id === restaurant.id}
                          onDeepDive={() => handleDeepDive(restaurant)}
                          isDeepDiving={
                            isDeepDiveLoading &&
                            selectedRestaurantForDive?.id === restaurant.id
                          }
                          onPeopleDive={() => handlePeopleDive(restaurant)}
                          isPeopleDiving={
                            isPeopleDiveLoading &&
                            selectedRestaurantForPeopleDive?.id ===
                              restaurant.id
                          }
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Layout - Hidden on mobile */}
      <div className="hidden md:flex h-screen bg-gray-100">
        <div className="flex flex-col w-1/3 bg-white shadow-lg overflow-y-auto">
          <div className="p-4 border-b">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h1 className="text-2xl font-bold">Restaurant Finder</h1>
                <p className="text-sm text-gray-500">
                  New Opportunities in Los Angeles
                </p>
              </div>
            </div>
            <div className="mt-4">
              <Input
                type="text"
                placeholder="Search by name or address..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          {/* Desktop Unified Control Panel with Toggle */}
          <div className="border-b border-gray-200">
            <button
              onClick={() => setShowControlPanel(!showControlPanel)}
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-900">
                  Filters
                </span>
                {hasActiveFilters && (
                  <span className="inline-flex items-center justify-center w-5 h-5 bg-blue-100 text-blue-700 text-xs rounded font-bold">
                    {1}
                  </span>
                )}
              </div>
              <svg
                className={`w-5 h-5 text-gray-400 transition-transform ${
                  showControlPanel ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 14l-7 7m0 0l-7-7m7 7V3"
                />
              </svg>
            </button>

            {showControlPanel && (
              <ControlPanel
                isOpen={true}
                onToggle={() => {}}
                hasActiveFilters={hasActiveFilters}
                confidence={selectedFilters.confidence}
                onConfidenceChange={(values) =>
                  setSelectedFilters((prev) => ({
                    ...prev,
                    confidence: values,
                  }))
                }
                confidenceOptions={filterOptions.confidence_options}
                zipCode={selectedFilters.zip_code}
                onZipCodeChange={(values) =>
                  setSelectedFilters((prev) => ({ ...prev, zip_code: values }))
                }
                zipCodeOptions={filterOptions.zip_code_options}
                onClearAll={handleClearAllFilters}
              />
            )}
          </div>
          <div className="flex-1 p-4 overflow-y-auto">
            {loading ? (
              <p>Loading restaurants...</p>
            ) : error ? (
              <p className="text-red-500">{error}</p>
            ) : sortedRestaurants.length === 0 ? (
              <p className="text-gray-500">
                No restaurants found matching your criteria.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-600">
                    Showing {sortedRestaurants.length} restaurant
                    {sortedRestaurants.length !== 1 ? "s" : ""}
                  </p>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-2 py-1 text-sm border border-gray-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {sortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Recently Added Filter Checkbox */}
                {mostRecentDate && recentlyAddedIds.size > 0 && (
                  <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <input
                      type="checkbox"
                      id="recently-added"
                      checked={showRecentlyAdded}
                      onChange={(e) => setShowRecentlyAdded(e.target.checked)}
                      className="w-5 h-5 text-blue-600 rounded cursor-pointer"
                    />
                    <label
                      htmlFor="recently-added"
                      className="flex-1 cursor-pointer"
                    >
                      <span className="font-medium text-gray-900">
                        Recently Added
                      </span>
                      <span className="text-sm text-gray-600 block">
                        {recentlyAddedIds.size} restaurants added on{" "}
                        {new Date(mostRecentDate).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                    </label>
                  </div>
                )}
                {sortedRestaurants.map((restaurant, index) => {
                  return (
                    <div
                      key={restaurant.id}
                      ref={(el) => {
                        if (el) {
                          cardRefs.current.set(String(restaurant.id), el);
                        } else {
                          cardRefs.current.delete(String(restaurant.id));
                        }
                      }}
                    >
                      <RestaurantCard
                        restaurant={restaurant}
                        onClick={() => handleRestaurantSelect(restaurant)}
                        isSelected={selectedRestaurant?.id === restaurant.id}
                        onDeepDive={() => handleDeepDive(restaurant)}
                        isDeepDiving={
                          isDeepDiveLoading &&
                          selectedRestaurantForDive?.id === restaurant.id
                        }
                        onPeopleDive={() => handlePeopleDive(restaurant)}
                        isPeopleDiving={
                          isPeopleDiveLoading &&
                          selectedRestaurantForPeopleDive?.id === restaurant.id
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="w-2/3">
          <RestaurantMap
            restaurants={sortedRestaurants}
            selectedRestaurant={selectedRestaurant}
            onRestaurantSelect={handleRestaurantSelect}
            onRestaurantsUpdate={handleRestaurantsUpdate}
          />
        </div>
      </div>

      {selectedRestaurantForDive && (
        <DeepDiveModal
          isOpen={isDeepDiveOpen}
          onClose={() => setIsDeepDiveOpen(false)}
          restaurantName={
            selectedRestaurantForDive.dba_name ||
            selectedRestaurantForDive.llc_name ||
            ""
          }
          address={selectedRestaurantForDive.address || ""}
          results={deepDiveResults}
          isLoading={isDeepDiveLoading}
          error={deepDiveError}
        />
      )}

      {selectedRestaurantForPeopleDive && (
        <PeopleDiveModal
          isOpen={isPeopleDiveOpen}
          onClose={() => setIsPeopleDiveOpen(false)}
          entityName={
            selectedRestaurantForPeopleDive.llc_name ||
            selectedRestaurantForPeopleDive.dba_name ||
            ""
          }
          address={selectedRestaurantForPeopleDive.address || ""}
          results={peopleDiveResults}
          isLoading={isPeopleDiveLoading}
          error={peopleDiveError || undefined}
        />
      )}
    </>
  );
};

export default RestaurantLayout;
