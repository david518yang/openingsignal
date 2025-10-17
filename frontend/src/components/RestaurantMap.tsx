"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { Restaurant, api } from "../lib/api";
import { formatDate } from "../lib/utils";
import { useMobile } from "../hooks/useMobile";
import "mapbox-gl/dist/mapbox-gl.css";

// Set the Mapbox access token
mapboxgl.accessToken =
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

interface RestaurantMapProps {
  restaurants: Restaurant[];
  selectedRestaurant?: Restaurant | null;
  onRestaurantSelect: (restaurant: Restaurant) => void;
  onRestaurantsUpdate?: (restaurants: Restaurant[]) => void;
}

export function RestaurantMap({
  restaurants,
  selectedRestaurant,
  onRestaurantSelect,
  onRestaurantsUpdate,
}: RestaurantMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);
  const { isMobile, isMobileOrTablet } = useMobile();
  const [geocodingProgress, setGeocodingProgress] = useState<{
    total: number;
    completed: number;
    inProgress: boolean;
  }>({ total: 0, completed: 0, inProgress: false });
  const [processedRestaurants, setProcessedRestaurants] = useState<
    Restaurant[]
  >([]);
  const geocodeCacheRef = useRef<Map<string, { lat: number; lon: number }>>(
    new Map()
  );
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Load cached geocoding results from localStorage on mount
  useEffect(() => {
    try {
      const cached = localStorage.getItem("restaurant-geocode-cache");
      if (cached) {
        const cacheData = JSON.parse(cached);
        Object.entries(cacheData).forEach(([address, coords]) => {
          geocodeCacheRef.current.set(
            address,
            coords as { lat: number; lon: number }
          );
        });
      }
    } catch (error) {
      console.error("Failed to load geocoding cache:", error);
    }
  }, []);

  // Save cache to localStorage whenever it changes
  const saveCache = () => {
    try {
      const cacheObj = Object.fromEntries(geocodeCacheRef.current);
      localStorage.setItem(
        "restaurant-geocode-cache",
        JSON.stringify(cacheObj)
      );
    } catch (error) {
      console.error("Failed to save geocoding cache:", error);
    }
  };

  // Function to check if coordinates are invalid (null, undefined, or 0,0)
  const hasInvalidCoordinates = (restaurant: Restaurant): boolean => {
    return (
      restaurant.lat === null ||
      restaurant.lat === undefined ||
      restaurant.lon === null ||
      restaurant.lon === undefined ||
      (restaurant.lat === 0 && restaurant.lon === 0)
    );
  };

  // Function to get valid restaurants (those with coordinates or cached coordinates)
  const getValidRestaurants = (restaurants: Restaurant[]): Restaurant[] => {
    return restaurants
      .map((restaurant) => {
        // If restaurant already has valid coordinates, use them
        if (!hasInvalidCoordinates(restaurant)) {
          return restaurant;
        }

        // Check if we have cached coordinates for this address
        if (
          restaurant.address &&
          geocodeCacheRef.current.has(restaurant.address)
        ) {
          const cached = geocodeCacheRef.current.get(restaurant.address)!;
          return {
            ...restaurant,
            lat: cached.lat,
            lon: cached.lon,
          };
        }

        // Return restaurant as-is if no cached coordinates
        return restaurant;
      })
      .filter((restaurant) => !hasInvalidCoordinates(restaurant));
  };

  // Lazy geocoding function - only geocode a small number of restaurants at a time
  const geocodeSomeRestaurants = async (
    restaurants: Restaurant[],
    maxToGeocode: number = 10
  ) => {
    const restaurantsNeedingGeocode = restaurants
      .filter(
        (r) =>
          hasInvalidCoordinates(r) &&
          r.address &&
          !geocodeCacheRef.current.has(r.address!)
      )
      .slice(0, maxToGeocode); // Only geocode a few at a time

    if (restaurantsNeedingGeocode.length === 0) {
      return;
    }

    setIsGeocoding(true);
    setGeocodingProgress({
      total: restaurantsNeedingGeocode.length,
      completed: 0,
      inProgress: true,
    });

    let completed = 0;

    // Process geocoding with smaller batches and faster processing
    const batchSize = 3;
    for (let i = 0; i < restaurantsNeedingGeocode.length; i += batchSize) {
      const batch = restaurantsNeedingGeocode.slice(i, i + batchSize);

      const geocodePromises = batch.map(async (restaurant) => {
        try {
          if (!restaurant.address) return null;

          const result = await api.geocodeAddress(restaurant.address);
          if (result.success && result.lat !== null && result.lon !== null) {
            // Cache the result
            geocodeCacheRef.current.set(restaurant.address, {
              lat: result.lat,
              lon: result.lon,
            });
            // Save to localStorage after each successful geocoding
            saveCache();

            // Return the updated restaurant
            return {
              ...restaurant,
              lat: result.lat,
              lon: result.lon,
            };
          }
          return null;
        } catch (error) {
          console.error(
            `Failed to geocode restaurant ${restaurant.id}:`,
            error
          );
          return null;
        }
      });

      const geocodedResults = await Promise.all(geocodePromises);
      completed += batch.length;

      setGeocodingProgress((prev) => ({
        ...prev,
        completed,
      }));

      // Update the parent's restaurant list with new coordinates
      if (onRestaurantsUpdate) {
        // Only send back the restaurants that were successfully geocoded
        const successfullyGeocoded = geocodedResults.filter(
          (r) => r !== null
        ) as Restaurant[];
        if (successfullyGeocoded.length > 0) {
          onRestaurantsUpdate(successfullyGeocoded);
        }
      }

      // Update processed restaurants after each batch
      setProcessedRestaurants(getValidRestaurants(restaurants));

      // Smaller delay between batches
      if (i + batchSize < restaurantsNeedingGeocode.length) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }

    setGeocodingProgress((prev) => ({
      ...prev,
      inProgress: false,
    }));
    setIsGeocoding(false);
  };

  // Process restaurants when they change - immediate display only
  useEffect(() => {
    // Immediately show restaurants that already have coordinates or are cached
    const validRestaurants = getValidRestaurants(restaurants);
    setProcessedRestaurants(validRestaurants);

    // Background geocoding is disabled - use the manual "Load More Locations" button instead
    // to avoid overwhelming the Google Maps API with hundreds of parallel requests
  }, [restaurants]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log("Initializing map...", {
      container: mapContainer.current,
      hasToken: !!mapboxgl.accessToken,
      token: mapboxgl.accessToken?.substring(0, 20) + "...",
      containerSize: {
        width: mapContainer.current.offsetWidth,
        height: mapContainer.current.offsetHeight,
      },
    });

    // Check if we're on mobile by checking CSS media query
    const isMobileScreen = window.innerWidth < 768;

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [-118.2437, 34.0522], // Los Angeles coordinates
        zoom: isMobileScreen ? 9 : 10, // Slightly zoomed out on mobile/tablet
        touchZoomRotate: true, // Enable touch interactions
        dragPan: true,
        scrollZoom: true,
      });

      map.current.on("load", () => {
        console.log("Map loaded successfully!");
        setMapLoaded(true);
      });

      map.current.on("error", (e) => {
        console.error("Map error:", e);
      });

      // Fallback timeout to detect if map fails to load
      const timeout = setTimeout(() => {
        if (!mapLoaded) {
          console.error("Map failed to load within 10 seconds");
          setMapLoaded(true); // Show map anyway to avoid infinite loading
        }
      }, 10000);

      return () => {
        clearTimeout(timeout);
      };
    } catch (error) {
      console.error("Failed to initialize map:", error);
      setMapLoaded(true); // Show map anyway to avoid infinite loading
    }

    // Add navigation control
    if (map.current) {
      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
    }

    // Cleanup function
    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  // Update markers when processed restaurants change
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    // Filter restaurants with valid coordinates (excluding 0,0)
    const validRestaurants = processedRestaurants.filter(
      (restaurant) =>
        restaurant.lat !== null &&
        restaurant.lat !== undefined &&
        restaurant.lon !== null &&
        restaurant.lon !== undefined &&
        typeof restaurant.lat === "number" &&
        typeof restaurant.lon === "number" &&
        !isNaN(restaurant.lat) &&
        !isNaN(restaurant.lon) &&
        !(restaurant.lat === 0 && restaurant.lon === 0) // Exclude 0,0 coordinates
    );

    // Debug: Check what data we're receiving
    console.log("RestaurantMap Debug:", {
      totalRestaurants: restaurants.length,
      processedRestaurants: processedRestaurants.length,
      validRestaurants: validRestaurants.length,
      sampleRestaurant: restaurants[0],
      firstValidRestaurant: validRestaurants[0],
      geocodingProgress,
    });

    if (validRestaurants.length === 0) return;

    // Add new markers
    const newMarkers = validRestaurants.map((restaurant) => {
      // Create custom marker element
      const el = document.createElement("div");
      el.className = "restaurant-marker";

      // Set fixed styles that won't cause positioning issues
      el.style.width = "16px";
      el.style.height = "16px";
      el.style.borderRadius = "50%";
      el.style.backgroundColor =
        selectedRestaurant?.id === restaurant.id ? "#2563eb" : "#dc2626";
      el.style.border = "2px solid white";
      el.style.boxShadow = "0 2px 4px rgba(0,0,0,0.3)";
      el.style.cursor = "pointer";
      el.style.transition =
        "box-shadow 0.15s ease-in-out, border-width 0.15s ease-in-out";
      el.style.willChange = "box-shadow, border-width"; // Optimize for animations

      // Add hover effects without transform scale to prevent positioning issues
      el.addEventListener("mouseenter", () => {
        el.style.boxShadow = "0 4px 12px rgba(0,0,0,0.5)";
        el.style.borderWidth = "3px";
      });

      el.addEventListener("mouseleave", () => {
        el.style.boxShadow = "0 2px 4px rgba(0,0,0,0.3)";
        el.style.borderWidth = "2px";
      });

      // Create marker with proper anchor
      const marker = new mapboxgl.Marker({
        element: el,
        anchor: "center", // This ensures the marker is centered on the coordinates
      })
        .setLngLat([restaurant.lon!, restaurant.lat!])
        .addTo(map.current!);

      // Helper function to remove LLC suffix from company names
      const removeLLCSuffix = (name: string): string => {
        if (!name) return "";
        return name.replace(/\s+(LLC|L\.L\.C\.|L\.L\.C)$/i, "").trim();
      };

      // Create popup content
      const popupContent = `
        <div class="p-3 max-w-xs">
          <h3 class="font-bold text-sm mb-1">${
            restaurant.dba_name ||
            (restaurant.llc_name
              ? removeLLCSuffix(restaurant.llc_name)
              : "Unknown")
          }</h3>
          <p class="text-xs text-gray-600 mb-2">${
            restaurant.address || "Address not available"
          }</p>
          ${
            restaurant.concept_type
              ? `<span class="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">${restaurant.concept_type}</span>`
              : ""
          }
          ${
            restaurant.start_date
              ? `<p class="text-xs text-gray-500 mt-1">Start: ${formatDate(
                  restaurant.start_date
                )}</p>`
              : ""
          }
        </div>
      `;

      // Add popup
      const popup = new mapboxgl.Popup({
        offset: 25,
        closeButton: false,
        closeOnClick: false,
      }).setHTML(popupContent);

      marker.setPopup(popup);

      // Add click handler with better event handling
      const handleMarkerClick = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();

        console.log("Marker clicked:", {
          id: restaurant.id,
          name: restaurant.dba_name || restaurant.llc_name,
          lat: restaurant.lat,
          lon: restaurant.lon,
        });

        // Immediate visual feedback
        el.style.boxShadow = "0 6px 16px rgba(37, 99, 235, 0.8)";
        setTimeout(() => {
          el.style.boxShadow = "0 2px 4px rgba(0,0,0,0.3)";
        }, 200);

        // Select the restaurant first
        onRestaurantSelect(restaurant);

        // Center map on clicked restaurant with a slight delay to ensure selection happens
        setTimeout(() => {
          if (map.current && restaurant.lat && restaurant.lon) {
            map.current.flyTo({
              center: [restaurant.lon, restaurant.lat],
              zoom: Math.max(map.current.getZoom(), 14),
              duration: 600,
            });
          }
        }, 50);
      };

      // Use mousedown instead of click for better responsiveness
      el.addEventListener("mousedown", handleMarkerClick);
      el.addEventListener("touchstart", (e) => {
        e.preventDefault();
        handleMarkerClick(e);
      });

      return marker;
    });

    markersRef.current = newMarkers;

    // Fit map to show all markers if there are restaurants
    if (validRestaurants.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      validRestaurants.forEach((restaurant) => {
        bounds.extend([restaurant.lon!, restaurant.lat!]);
      });

      map.current.fitBounds(bounds, {
        padding: 50,
        maxZoom: 12,
      });
    }
  }, [processedRestaurants, mapLoaded, selectedRestaurant, onRestaurantSelect]);

  // Focus map on selected restaurant when it changes (e.g., from card click)
  useEffect(() => {
    if (!map.current || !mapLoaded || !selectedRestaurant) return;

    // Check if the selected restaurant has valid coordinates
    if (
      selectedRestaurant.lat &&
      selectedRestaurant.lon &&
      typeof selectedRestaurant.lat === "number" &&
      typeof selectedRestaurant.lon === "number" &&
      !isNaN(selectedRestaurant.lat) &&
      !isNaN(selectedRestaurant.lon) &&
      !(selectedRestaurant.lat === 0 && selectedRestaurant.lon === 0)
    ) {
      // Find the marker element for the selected restaurant to add visual feedback
      const markerIndex = processedRestaurants.findIndex(
        (r) => r.id === selectedRestaurant.id
      );
      if (markerIndex !== -1 && markersRef.current[markerIndex]) {
        const markerElement = markersRef.current[markerIndex].getElement();
        if (markerElement) {
          // Add the same visual feedback as marker click
          markerElement.style.boxShadow = "0 6px 16px rgba(37, 99, 235, 0.8)";
          setTimeout(() => {
            markerElement.style.boxShadow = "0 2px 4px rgba(0,0,0,0.3)";
          }, 200);
        }
      }

      // Center map on selected restaurant with same timing as marker click
      setTimeout(() => {
        if (map.current && selectedRestaurant.lat && selectedRestaurant.lon) {
          map.current.flyTo({
            center: [selectedRestaurant.lon, selectedRestaurant.lat],
            zoom: Math.max(map.current.getZoom(), 14),
            duration: 600, // Match marker click duration
          });
        }
      }, 50); // Match marker click delay
    }
  }, [selectedRestaurant, mapLoaded, processedRestaurants]);

  // Update marker styles when selected restaurant changes
  useEffect(() => {
    if (!markersRef.current.length) return;

    const validRestaurants = processedRestaurants.filter(
      (r) =>
        r.lat !== null &&
        r.lat !== undefined &&
        r.lon !== null &&
        r.lon !== undefined &&
        typeof r.lat === "number" &&
        typeof r.lon === "number" &&
        !isNaN(r.lat) &&
        !isNaN(r.lon) &&
        !(r.lat === 0 && r.lon === 0) // Exclude 0,0 coordinates
    );

    markersRef.current.forEach((marker, index) => {
      const restaurant = validRestaurants[index];
      if (!restaurant) return;

      const el = marker.getElement();
      const isSelected = selectedRestaurant?.id === restaurant.id;

      // Use requestAnimationFrame for smooth updates
      requestAnimationFrame(() => {
        if (isSelected) {
          el.style.backgroundColor = "#2563eb";
          el.style.width = "20px";
          el.style.height = "20px";
          el.style.border = "3px solid white";
          el.style.boxShadow = "0 4px 12px rgba(37, 99, 235, 0.6)";
          el.style.zIndex = "100";
        } else {
          el.style.backgroundColor = "#dc2626";
          el.style.width = "16px";
          el.style.height = "16px";
          el.style.border = "2px solid white";
          el.style.boxShadow = "0 2px 4px rgba(0,0,0,0.3)";
          el.style.zIndex = "10";
        }
      });
    });
  }, [selectedRestaurant]);

  return (
    <div className="relative w-full h-full">
      <style jsx>{`
        .restaurant-marker {
          display: block !important;
          position: relative !important;
          transform-origin: center center !important;
          pointer-events: auto !important;
          backface-visibility: hidden !important;
          transform: translateZ(0) !important;
        }
        .mapboxgl-marker {
          pointer-events: auto !important;
          will-change: transform !important;
        }
        .mapboxgl-canvas {
          will-change: transform !important;
        }
      `}</style>
      <div
        ref={mapContainer}
        className="w-full h-full md:rounded-lg"
        style={{
          touchAction: "pan-x pan-y",
          minHeight: "400px",
          height: "100%",
        }}
      />

      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-sm text-gray-600">Loading map...</p>
            <p className="text-xs text-gray-500 mt-2">
              Token: {mapboxgl.accessToken ? "✓ Set" : "✗ Missing"}
            </p>
          </div>
        </div>
      )}

      {processedRestaurants.filter(
        (r) =>
          r.lat !== null &&
          r.lat !== undefined &&
          r.lon !== null &&
          r.lon !== undefined &&
          typeof r.lat === "number" &&
          typeof r.lon === "number" &&
          !isNaN(r.lat) &&
          !isNaN(r.lon) &&
          !(r.lat === 0 && r.lon === 0)
      ).length === 0 &&
        mapLoaded && (
          <div className="absolute top-4 left-4 bg-white p-3 rounded-lg shadow-lg">
            <p className="text-sm text-gray-600">
              No restaurants with location data available
            </p>
          </div>
        )}

      {geocodingProgress.inProgress && (
        <div className="absolute top-4 right-4 bg-white p-3 rounded-lg shadow-lg">
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <div className="text-sm">
              <p className="text-gray-800 font-medium">Loading locations...</p>
              <p className="text-gray-600 text-xs">
                {geocodingProgress.completed} of {geocodingProgress.total}{" "}
                completed
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Load More Locations Button */}
      {!geocodingProgress.inProgress &&
        restaurants.filter(
          (r) =>
            hasInvalidCoordinates(r) &&
            r.address &&
            !geocodeCacheRef.current.has(r.address!)
        ).length > 0 && (
          <div className="absolute top-4 right-4 bg-white p-3 rounded-lg shadow-lg">
            <button
              onClick={() => geocodeSomeRestaurants(restaurants, 20)}
              className="flex items-center space-x-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
              disabled={isGeocoding}
            >
              <div className="w-4 h-4">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <span>Load More Locations</span>
            </button>
            <p className="text-xs text-gray-500 mt-1">
              {
                restaurants.filter((r) => hasInvalidCoordinates(r) && r.address)
                  .length
              }{" "}
              more available
            </p>
          </div>
        )}

      <div className="absolute bottom-4 left-4 bg-white p-2 rounded-lg shadow-lg">
        <div className="flex items-center space-x-4 text-xs">
          <div className="flex items-center">
            <div className="w-3 h-3 bg-red-600 rounded-full mr-1"></div>
            <span>Restaurant</span>
          </div>
          <div className="flex items-center">
            <div className="w-3 h-3 bg-blue-600 rounded-full mr-1"></div>
            <span>Selected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
