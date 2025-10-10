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
import { Menu, Map, List, X } from "lucide-react";

const RestaurantLayout = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const cardRefs = useRef(new Map<string, HTMLDivElement>());

  // Mobile state
  const isMobile = useMobile();
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(!isMobile); // Show map by default on desktop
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

  // Mobile layout
  if (isMobile) {
    return (
      <div className="flex flex-col h-screen bg-gray-50">
        {/* Mobile Header */}
        <div className="p-4 border-b border-gray-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold">Restaurant Finder</h1>
            <div className="flex gap-2">
              <Button
                variant={showFilters ? "default" : "outline"}
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Menu className="w-4 h-4" />
              </Button>
              <Button
                variant={showMap ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setShowMap(!showMap);
                  setShowList(!showMap);
                }}
              >
                {showMap ? (
                  <List className="w-4 h-4" />
                ) : (
                  <Map className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
          <Input
            type="text"
            placeholder="Search restaurants..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full"
          />
        </div>

        {/* Mobile Filters Drawer */}
        {showFilters && (
          <div
            className="fixed inset-0 z-50 bg-black bg-opacity-50"
            onClick={() => setShowFilters(false)}
          >
            <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-lg p-4 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Filters</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <FilterPanel
                filters={filterOptions}
                selectedFilters={selectedFilters}
                onFilterChange={handleFilterChange}
                onClearAllFilters={handleClearAllFilters}
              />
            </div>
          </div>
        )}

        {/* Mobile Content */}
        <div className="flex-1 relative">
          {showMap ? (
            <RestaurantMap
              restaurants={filteredRestaurants}
              selectedRestaurant={selectedRestaurant}
              onRestaurantSelect={handleRestaurantSelect}
              onRestaurantsUpdate={handleRestaurantsUpdate}
            />
          ) : (
            <div className="h-full overflow-y-auto p-4">
              {loading ? (
                <p>Loading restaurants...</p>
              ) : error ? (
                <p className="text-red-500">{error}</p>
              ) : filteredRestaurants.length === 0 ? (
                <p className="text-gray-500">
                  No restaurants found matching your criteria.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600">
                    Showing {filteredRestaurants.length} restaurant
                    {filteredRestaurants.length !== 1 ? "s" : ""}
                  </p>
                  {filteredRestaurants.map((restaurant, index) => {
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
          )}
        </div>
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="flex h-screen bg-gray-100">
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
  );
};

export default RestaurantLayout;
