"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { RestaurantMarker } from "@/lib/db/territory-jobs";
import { X } from "lucide-react";
import "mapbox-gl/dist/mapbox-gl.css";

// Set Mapbox token - using the same token from hardcoded string like RestaurantMap
mapboxgl.accessToken =
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

interface TerritoryJobMapProps {
  restaurants: RestaurantMarker[];
  title?: string;
  onMarkerClick?: (restaurant: RestaurantMarker) => void;
}

interface SelectedRestaurant {
  restaurant: RestaurantMarker;
  x: number;
  y: number;
}

export function TerritoryJobMap({
  restaurants,
  title,
  onMarkerClick,
}: TerritoryJobMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<SelectedRestaurant | null>(null);
  const [stats, setStats] = useState({ green: 0, red: 0, total: 0 });
  const [mapLoaded, setMapLoaded] = useState(false);

  // Calculate statistics
  useEffect(() => {
    const greenCount = restaurants.filter((r) => r.has_contact).length;
    const redCount = restaurants.filter((r) => !r.has_contact).length;
    setStats({
      green: greenCount,
      red: redCount,
      total: restaurants.length,
    });
  }, [restaurants]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log("Initializing TerritoryJobMap...", {
      hasContainer: !!mapContainer.current,
      hasToken: !!mapboxgl.accessToken,
      restaurantCount: restaurants.length,
    });

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/streets-v11",
        center: [-118.2437, 34.0522], // Los Angeles coordinates
        zoom: 11,
      });

      map.current.on("load", () => {
        console.log("TerritoryJobMap loaded successfully!");
        setMapLoaded(true);
      });

      map.current.on("error", (e) => {
        console.error("TerritoryJobMap error:", e);
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

      // Fallback timeout
      const timeout = setTimeout(() => {
        if (!mapLoaded) {
          console.warn(
            "Map failed to load within 10 seconds, forcing load state"
          );
          setMapLoaded(true);
        }
      }, 10000);

      return () => {
        clearTimeout(timeout);
      };
    } catch (error) {
      console.error("Failed to initialize map:", error);
      setMapLoaded(true); // Show map anyway
    }
  }, []);

  // Update markers when restaurants change
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    console.log("Updating TerritoryJobMap markers...", {
      restaurantCount: restaurants.length,
      mapLoaded,
    });

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    if (restaurants.length === 0) {
      console.warn("No restaurants to display on map");
      return;
    }

    // Filter restaurants with valid coordinates and within LA area bounds
    // LA area bounds: roughly 33-35°N, -118 to -117°W
    const isWithinLAArea = (lat: number, lon: number): boolean => {
      const LALatMin = 33;
      const LALatMax = 35;
      const LALonMin = -119; // Extended slightly west for safety
      const LALonMax = -117;
      return (
        lat >= LALatMin && lat <= LALatMax && lon >= LALonMin && lon <= LALonMax
      );
    };

    const validRestaurants = restaurants.filter((r) => {
      // Check if coordinates exist and are valid numbers
      const hasValidCoords =
        r.lat !== null &&
        r.lat !== undefined &&
        r.lon !== null &&
        r.lon !== undefined &&
        typeof r.lat === "number" &&
        typeof r.lon === "number" &&
        !isNaN(r.lat) &&
        !isNaN(r.lon);

      if (!hasValidCoords) return false;

      // Check if coordinates are within LA area
      const isInLA = isWithinLAArea(r.lat, r.lon);
      if (!isInLA) {
        console.warn(
          `Restaurant "${r.restaurant_name}" has coordinates outside LA area:`,
          { lat: r.lat, lon: r.lon }
        );
      }

      return isInLA;
    });

    console.log("Valid restaurants to display:", {
      validCount: validRestaurants.length,
      totalCount: restaurants.length,
    });

    // Add new markers for valid restaurants
    validRestaurants.forEach((restaurant) => {
      // Determine marker color based on contact availability
      const isGreen = restaurant.has_contact;
      const markerColor = isGreen ? "#22c55e" : "#ef4444"; // green-500 or red-500
      const markerSize = 18; // Reduced from 30 to match RestaurantMap sizing

      // Create marker element
      const markerEl = document.createElement("div");
      markerEl.style.width = `${markerSize}px`;
      markerEl.style.height = `${markerSize}px`;
      markerEl.style.borderRadius = "50%";
      markerEl.style.backgroundColor = markerColor;
      markerEl.style.border = "3px solid white";
      markerEl.style.cursor = "pointer";
      markerEl.style.boxShadow = `0 2px 8px ${
        isGreen ? "rgba(34,197,94,0.4)" : "rgba(239,68,68,0.4)"
      }`;
      markerEl.style.transition =
        "box-shadow 0.15s ease-in-out, border-width 0.15s ease-in-out";
      markerEl.style.willChange = "box-shadow, border-width";
      markerEl.title = restaurant.restaurant_name;

      // Add hover effect - only change shadow and border, not scale (keeps marker stationary)
      markerEl.addEventListener("mouseenter", () => {
        markerEl.style.boxShadow = `0 4px 12px ${
          isGreen ? "rgba(34,197,94,0.6)" : "rgba(239,68,68,0.6)"
        }`;
        markerEl.style.borderWidth = "4px";
      });

      markerEl.addEventListener("mouseleave", () => {
        markerEl.style.boxShadow = `0 2px 8px ${
          isGreen ? "rgba(34,197,94,0.4)" : "rgba(239,68,68,0.4)"
        }`;
        markerEl.style.borderWidth = "3px";
      });

      // Create marker with proper anchor centering (like RestaurantMap)
      const marker = new mapboxgl.Marker({
        element: markerEl,
        anchor: "center",
      })
        .setLngLat([restaurant.lon, restaurant.lat])
        .addTo(map.current!);

      // Click handler
      markerEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const rect = markerEl.getBoundingClientRect();
        setSelectedRestaurant({
          restaurant,
          x: rect.left,
          y: rect.top,
        });
        onMarkerClick?.(restaurant);
      });

      markersRef.current.set(restaurant.id, marker);
    });

    // Fit bounds if multiple restaurants with valid coordinates
    if (validRestaurants.length > 1) {
      const bounds = new mapboxgl.LngLatBounds();
      validRestaurants.forEach((r) => {
        bounds.extend([r.lon, r.lat]);
      });
      map.current.fitBounds(bounds, { padding: 50, maxZoom: 14 });
    } else if (validRestaurants.length === 1) {
      // Center on single restaurant
      const r = validRestaurants[0];
      map.current.flyTo({
        center: [r.lon, r.lat],
        zoom: 13,
        duration: 600,
      });
    }
  }, [restaurants, mapLoaded, onMarkerClick]);

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Header */}
      {title && (
        <div className="bg-white p-4 border-b border-gray-200 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <div className="flex gap-6 mt-2 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-green-500"></div>
              <span>With Contact ({stats.green})</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-red-500"></div>
              <span>No Contact ({stats.red})</span>
            </div>
            <div className="text-gray-600">Total: {stats.total}</div>
          </div>
        </div>
      )}

      {/* Map Container */}
      <div className="flex-1 relative bg-gray-100">
        <div ref={mapContainer} className="w-full h-full" />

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

        {mapLoaded &&
          restaurants.filter(
            (r) =>
              r.lat !== null &&
              r.lat !== undefined &&
              r.lon !== null &&
              r.lon !== undefined &&
              typeof r.lat === "number" &&
              typeof r.lon === "number" &&
              !isNaN(r.lat) &&
              !isNaN(r.lon)
          ).length === 0 && (
            <div className="absolute top-4 left-4 bg-white p-3 rounded-lg shadow-lg">
              <p className="text-sm text-gray-600">
                No restaurants with location data available
              </p>
            </div>
          )}

        {/* Selected Restaurant Popup */}
        {selectedRestaurant && (
          <div className="absolute bottom-4 left-4 right-4 max-w-sm bg-white rounded-lg shadow-lg border border-gray-200 z-50">
            <div className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate">
                    {selectedRestaurant.restaurant.restaurant_name}
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {selectedRestaurant.restaurant.address}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRestaurant(null)}
                  className="p-1 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Contact Status */}
              <div className="bg-gray-50 rounded p-3 mb-3">
                <div className="flex items-center gap-2 mb-2">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      selectedRestaurant.restaurant.has_contact
                        ? "bg-green-500"
                        : "bg-red-500"
                    }`}
                  ></div>
                  <span className="text-sm font-medium">
                    {selectedRestaurant.restaurant.has_contact
                      ? "Owner/Agent Contact Found"
                      : "No Owner/Agent Contact"}
                  </span>
                </div>

                {selectedRestaurant.restaurant.contact && (
                  <div className="space-y-2 text-sm">
                    {selectedRestaurant.restaurant.contact.agent_name && (
                      <div>
                        <p className="text-gray-600">
                          <strong>Agent:</strong>{" "}
                          {selectedRestaurant.restaurant.contact.agent_name}
                        </p>
                      </div>
                    )}
                    {selectedRestaurant.restaurant.contact.agent_phone && (
                      <div>
                        <p className="text-gray-600">
                          <strong>Phone:</strong>{" "}
                          <a
                            href={`tel:${selectedRestaurant.restaurant.contact.agent_phone}`}
                            className="text-blue-600 hover:underline"
                          >
                            {selectedRestaurant.restaurant.contact.agent_phone}
                          </a>
                        </p>
                      </div>
                    )}
                    {selectedRestaurant.restaurant.contact.entity_name && (
                      <div>
                        <p className="text-gray-600">
                          <strong>Entity:</strong>{" "}
                          {selectedRestaurant.restaurant.contact.entity_name}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Additional Info */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Confidence:</span>
                  <span className="font-medium">
                    {selectedRestaurant.restaurant.confidence_score}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">ZIP Code:</span>
                  <span className="font-medium">
                    {selectedRestaurant.restaurant.zip_code}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg border border-gray-200 p-3 z-40">
          <p className="text-xs font-semibold text-gray-900 mb-2">Map Legend</p>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span>Has Contact Info</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span>No Contact Info</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
