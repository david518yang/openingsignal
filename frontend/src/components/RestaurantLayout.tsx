"use client";
import { useState, useEffect, useRef } from "react";
import { Restaurant, FilterOptions } from "../lib/api";
import { RestaurantCard } from "./RestaurantCard";
import { RestaurantMap } from "./RestaurantMap";
import { FilterPanel } from "./FilterPanel";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { api } from "../lib/api";
import { useMobile } from "../hooks/useMobile";
import { Menu, Map as MapIcon, List, X } from "lucide-react";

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

  useEffect(() => {
    const fetchRestaurants = async () => {
      setLoading(true);
      setError(null);

      try {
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

        // Immediately set ALL restaurants - the map will handle showing what it can
        setRestaurants(data.restaurants);

        if (data.filters) {
          setFilterOptions({
            confidence_options: data.filters.confidence_options,
            zip_code_options: data.filters.zip_code_options,
          });
        }

        setLoading(false);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";
        setError(`Failed to fetch restaurants: ${errorMessage}`);
        console.error("Error fetching restaurants:", err);
        setLoading(false);
      }
    };

    fetchRestaurants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selectedFilters)]);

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
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      restaurant.dba_name?.toLowerCase().includes(searchLower) ||
      restaurant.llc_name?.toLowerCase().includes(searchLower) ||
      restaurant.address?.toLowerCase().includes(searchLower)
    );
  });

  // Debug logging
  console.log("Restaurant State:", {
    totalRestaurants: restaurants.length,
    filteredRestaurants: filteredRestaurants.length,
    loading,
    error,
  });

  // Use CSS classes for responsive design instead of JS detection
  return (
    <>
      {/* Mobile Layout - Hidden on desktop */}
      <div className="flex flex-col h-screen bg-gray-50 md:hidden">
        {/* Mobile Header */}
        <div className="p-3 border-b border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-lg font-bold text-gray-900">
              Restaurant Finder
            </h1>
            <div className="flex gap-1">
              <Button
                variant={showFilters ? "default" : "outline"}
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                className="px-3 py-2 text-xs"
              >
                <Menu className="w-4 h-4 mr-1" />
                Filters
              </Button>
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
          </div>
          <Input
            type="text"
            placeholder="Search restaurants..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-base"
          />
        </div>

        {/* Mobile Filters Drawer */}
        {showFilters && (
          <div
            className="fixed inset-0 z-50 bg-black bg-opacity-50"
            onClick={() => setShowFilters(false)}
          >
            <div
              className="absolute bottom-0 left-0 right-0 bg-white rounded-t-xl p-4 max-h-[80vh] overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">Filters</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(false)}
                  className="p-2"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <div className="pb-4">
                <FilterPanel
                  filters={filterOptions}
                  selectedFilters={selectedFilters}
                  onFilterChange={handleFilterChange}
                  onClearAllFilters={handleClearAllFilters}
                />
              </div>
            </div>
          </div>
        )}

        {/* Mobile Content */}
        <div
          className="flex-1 relative bg-gray-50"
          style={{ minHeight: "400px" }}
        >
          {showMap ? (
            <>
              <RestaurantMap
                restaurants={filteredRestaurants}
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
              {/* Results Header */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-700">
                    {loading
                      ? "Loading..."
                      : `${filteredRestaurants.length} restaurant${
                          filteredRestaurants.length !== 1 ? "s" : ""
                        }`}
                  </p>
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
                ) : filteredRestaurants.length === 0 ? (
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
                  filteredRestaurants.map((restaurant, index) => {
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
        {/* Debug Banner */}
        <div className="absolute top-0 left-0 right-0 bg-blue-500 text-white text-xs p-1 text-center z-50">
          DESKTOP MODE
        </div>
        <div className="flex flex-col w-1/3 bg-white shadow-lg overflow-y-auto">
          <div className="p-4 border-b">
            <h1 className="text-2xl font-bold">Restaurant Finder</h1>
            <p className="text-sm text-gray-500">
              New Opportunities in Los Angeles
            </p>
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
          <FilterPanel
            filters={filterOptions}
            selectedFilters={selectedFilters}
            onFilterChange={handleFilterChange}
            onClearAllFilters={handleClearAllFilters}
          />
          <div className="flex-1 p-4 overflow-y-auto">
            {loading ? (
              <p>Loading restaurants...</p>
            ) : error ? (
              <p className="text-red-500">{error}</p>
            ) : filteredRestaurants.length === 0 ? (
              <p className="text-gray-500">
                No restaurants found matching your criteria.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Showing {filteredRestaurants.length} restaurant
                  {filteredRestaurants.length !== 1 ? "s" : ""}
                </p>
                {filteredRestaurants.map((restaurant, index) => {
                  console.log(
                    `Rendering restaurant ${index + 1}:`,
                    restaurant.dba_name || restaurant.llc_name
                  );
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
            restaurants={filteredRestaurants}
            selectedRestaurant={selectedRestaurant}
            onRestaurantSelect={handleRestaurantSelect}
            onRestaurantsUpdate={handleRestaurantsUpdate}
          />
        </div>
      </div>
    </>
  );
};

export default RestaurantLayout;
