"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import { Restaurant } from "../lib/api";
import { useMobile } from "../hooks/useMobile";
import { Button } from "./ui/button";
import "mapbox-gl/dist/mapbox-gl.css";

const MAPBOX_TOKEN =
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN ||
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

// Module-level flag to prevent multiple initializations across StrictMode remounts
let globalMapId = 0;

interface RestaurantMapProps {
  restaurants: Restaurant[];
  selectedRestaurant?: Restaurant | null;
  onRestaurantSelect: (restaurant: Restaurant) => void;
  onRestaurantDeselect?: () => void;
  onRestaurantsUpdate?: (restaurants: Restaurant[]) => void;
}

export function RestaurantMapView({
  restaurants,
  selectedRestaurant,
  onRestaurantSelect,
  onRestaurantDeselect,
}: RestaurantMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const mapId = useRef<number>(0);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const { isMobileOrTablet } = useMobile();

  // Refs for callbacks to avoid stale closures
  const onRestaurantSelectRef = useRef(onRestaurantSelect);
  useEffect(() => {
    onRestaurantSelectRef.current = onRestaurantSelect;
  }, [onRestaurantSelect]);

  // Track selected restaurant to avoid stale closures in timeouts
  const selectedRestaurantRef = useRef(selectedRestaurant);
  useEffect(() => {
    selectedRestaurantRef.current = selectedRestaurant;
  }, [selectedRestaurant]);

  // Memoize valid restaurants
  const validRestaurants = useMemo(() => {
    return restaurants.filter(
      (r) =>
        r.lat != null &&
        r.lon != null &&
        typeof r.lat === "number" &&
        typeof r.lon === "number" &&
        !isNaN(r.lat) &&
        !isNaN(r.lon) &&
        !(r.lat === 0 && r.lon === 0)
    );
  }, [restaurants]);

  // Keep ref updated for event handlers
  const validRestaurantsRef = useRef(validRestaurants);
  useEffect(() => {
    validRestaurantsRef.current = validRestaurants;
  }, [validRestaurants]);

  // Helper to format opening date for hover card
  const formatOpeningDate = (r: Restaurant): string => {
    const date = r.estimated_opening_start || r.estimated_opening_end || r.location_start_date;
    if (!date) return "";
    try {
      return new Date(date).toLocaleDateString("en-US", { month: "short", year: "numeric" });
    } catch {
      return "";
    }
  };

  // Check if operational
  const isOperational = (r: Restaurant): boolean => {
    const gmaps = (r.evidence as any)?.google_maps;
    return gmaps?.business_status?.toUpperCase() === "OPERATIONAL";
  };

  // Memoize GeoJSON data
  const geojsonData = useMemo(() => {
    return {
      type: "FeatureCollection" as const,
      features: validRestaurants.map((r) => ({
        type: "Feature" as const,
        properties: {
          id: r.id,
          name: r.restaurant_name || r.dba_name || r.llc_name || "Unknown",
          restaurantType: r.restaurant_type || "",
          openingDate: formatOpeningDate(r),
          isOpen: isOperational(r),
          phone: r.phone_numbers?.[0] || (r.people as any)?.[0]?.phone_number || "",
          selected: selectedRestaurant?.id === r.id,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [r.lon!, r.lat!],
        },
      })),
    };
  }, [validRestaurants, selectedRestaurant?.id]);

  // Memoize bounds
  const bounds = useMemo(() => {
    if (validRestaurants.length === 0) return null;
    const b = new mapboxgl.LngLatBounds();
    validRestaurants.forEach((r) => b.extend([r.lon!, r.lat!]));
    return b;
  }, [validRestaurants]);

  // Find restaurant by ID
  const findRestaurantById = useCallback(
    (id: string) => validRestaurantsRef.current.find((r) => r.id === id),
    []
  );

  // Track if container is visible
  const [isVisible, setIsVisible] = useState(false);

  // Detect visibility using IntersectionObserver
  useEffect(() => {
    if (!mapContainer.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && entry.intersectionRatio > 0) {
          setIsVisible(true);
          observer.disconnect(); // Only need to detect once
        }
      },
      { threshold: 0.01 }
    );

    observer.observe(mapContainer.current);
    return () => observer.disconnect();
  }, []);

  // Initialize map only when visible
  useEffect(() => {
    if (!mapContainer.current || !isVisible) return;

    // Assign unique ID to this mount
    globalMapId++;
    const thisMapId = globalMapId;
    mapId.current = thisMapId;

    const startTime = performance.now();
    console.log(`[Map ${thisMapId}] Initializing (visible)...`);

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mapInstance = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v11",
      center: [-118.2437, 34.0522],
      zoom: 10,
      pitch: 0,
      bearing: 0,
    });

    map.current = mapInstance;
    console.log(
      `[Map ${thisMapId}] Created (+${(performance.now() - startTime).toFixed(
        0
      )}ms)`
    );

    // Debug: Check WebGL context
    const canvas = mapInstance.getCanvas();
    const gl = canvas.getContext("webgl") || canvas.getContext("webgl2");
    console.log(`[Map ${thisMapId}] WebGL context:`, gl ? "OK" : "FAILED");

    // Debug: Log when map actually renders
    mapInstance.on("render", () => {
      console.log(`[Map ${thisMapId}] Render event`);
    });

    // Debug: Log tile loading
    mapInstance.on("data", (e) => {
      if (e.dataType === "source" && e.sourceId === "composite") {
        console.log(`[Map ${thisMapId}] Tile data loaded`);
      }
    });

    const setupLayers = () => {
      // Only check mapId to prevent stale closures - don't check isStyleLoaded()
      // because there's a race condition where style.load fires but isStyleLoaded() returns false
      if (mapId.current !== thisMapId) {
        console.log(`[Map ${thisMapId}] Skipping setupLayers - mapId mismatch`);
        return;
      }

      console.log(`[Map ${thisMapId}] Setting up layers...`);

      try {
        // Add source
        if (!mapInstance.getSource("restaurants")) {
          mapInstance.addSource("restaurants", {
            type: "geojson",
            data: geojsonData,
          });
        }

        // Add layers
        if (!mapInstance.getLayer("restaurants-unselected")) {
          mapInstance.addLayer({
            id: "restaurants-unselected",
            type: "circle",
            source: "restaurants",
            filter: ["!=", ["get", "selected"], true],
            paint: {
              "circle-radius": 8,
              "circle-color": "#dc2626",
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            },
          });
        }

        if (!mapInstance.getLayer("restaurants-selected")) {
          mapInstance.addLayer({
            id: "restaurants-selected",
            type: "circle",
            source: "restaurants",
            filter: ["==", ["get", "selected"], true],
            paint: {
              "circle-radius": 12,
              "circle-color": "#2563eb",
              "circle-stroke-width": 3,
              "circle-stroke-color": "#ffffff",
            },
          });
        }

        // Click handlers
        const handleClick = (e: mapboxgl.MapLayerMouseEvent) => {
          if (!e.features?.[0]) return;
          const id = e.features[0].properties?.id;
          if (id) {
            const restaurant = findRestaurantById(id);
            if (restaurant) onRestaurantSelectRef.current(restaurant);
          }
        };

        mapInstance.on("click", "restaurants-unselected", handleClick);
        mapInstance.on("click", "restaurants-selected", handleClick);

        // Cursor
        mapInstance.on("mouseenter", "restaurants-unselected", () => {
          mapInstance.getCanvas().style.cursor = "pointer";
        });
        mapInstance.on("mouseleave", "restaurants-unselected", () => {
          mapInstance.getCanvas().style.cursor = "";
        });
        mapInstance.on("mouseenter", "restaurants-selected", () => {
          mapInstance.getCanvas().style.cursor = "pointer";
        });
        mapInstance.on("mouseleave", "restaurants-selected", () => {
          mapInstance.getCanvas().style.cursor = "";
        });

        // Hover popup (desktop)
        if (!isMobileOrTablet) {
          mapInstance.on("mouseenter", "restaurants-unselected", (e) => {
            if (!e.features?.[0]) return;
            const props = e.features[0].properties;
            const coords = (
              e.features[0].geometry as GeoJSON.Point
            ).coordinates.slice() as [number, number];

            popupRef.current?.remove();

            // Build status badge
            const statusBadge = props?.isOpen
              ? `<span style="background:#dcfce7;color:#166534;padding:2px 5px;border-radius:4px;font-size:10px;font-weight:600;">Open</span>`
              : props?.openingDate
                ? `<span style="background:#dbeafe;color:#1e40af;padding:2px 5px;border-radius:4px;font-size:10px;font-weight:500;">Opening ${props.openingDate}</span>`
                : "";

            popupRef.current = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
              offset: 12,
              maxWidth: "220px",
              className: "rounded-popup",
            })
              .setLngLat(coords)
              .setHTML(
                `<div style="padding:8px 10px;">
                  <div style="font-weight:600;font-size:12px;color:#111;margin-bottom:1px;">${props?.name || "Unknown"}</div>
                  ${props?.restaurantType ? `<div style="font-size:10px;color:#6b7280;margin-bottom:4px;">${props.restaurantType}</div>` : ""}
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    ${statusBadge}
                  </div>
                  ${props?.phone ? `<div style="font-size:10px;color:#374151;margin-top:4px;">${props.phone}</div>` : ""}
                </div>`
              )
              .addTo(mapInstance);
          });

          mapInstance.on("mouseleave", "restaurants-unselected", () => {
            popupRef.current?.remove();
            popupRef.current = null;
          });
        }

        console.log(
          `[Map ${thisMapId}] Layers ready (+${(
            performance.now() - startTime
          ).toFixed(0)}ms)`
        );
        console.log(`[Map ${thisMapId}] Setting mapReady to true`);
        setMapReady(true);
        setMapError(null);

        // Force resize to ensure tiles render correctly
        setTimeout(() => {
          mapInstance.resize();
          console.log(`[Map ${thisMapId}] Forced resize`);
        }, 100);
      } catch (err) {
        console.error(`[Map ${thisMapId}] Layer setup error:`, err);
      }
    };

    // Try to set up layers when style is ready
    mapInstance.on("style.load", () => {
      console.log(
        `[Map ${thisMapId}] Style loaded (+${(
          performance.now() - startTime
        ).toFixed(0)}ms)`
      );
      setupLayers();
    });

    mapInstance.on("load", () => {
      console.log(
        `[Map ${thisMapId}] Load event (+${(
          performance.now() - startTime
        ).toFixed(0)}ms)`
      );
      if (!mapReady) setupLayers();
    });

    mapInstance.on("error", (e) => {
      console.error(`[Map ${thisMapId}] Error:`, e.error?.message || e);
      setMapError(e.error?.message || "Map error");
    });

    // Fallback - force ready after 3s (increased to ensure style is loaded)
    const fallback = setTimeout(() => {
      if (mapId.current === thisMapId && !mapReady) {
        console.warn(`[Map ${thisMapId}] Fallback: forcing ready after 3s`);
        try {
          setupLayers();
        } catch (e) {
          console.error(`[Map ${thisMapId}] Fallback setupLayers error:`, e);
        }
      }
    }, 3000);

    // Navigation control
    mapInstance.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-right"
    );

    return () => {
      clearTimeout(fallback);
      popupRef.current?.remove();
      mapInstance.remove();
      map.current = null;
      console.log(`[Map ${thisMapId}] Cleaned up`);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible]);

  // Update source data
  useEffect(() => {
    if (!map.current || !mapReady) return;
    const source = map.current.getSource(
      "restaurants"
    ) as mapboxgl.GeoJSONSource;
    if (source) {
      source.setData(geojsonData);
    }
  }, [geojsonData, mapReady]);

  // Fit bounds - only when no restaurant is selected
  useEffect(() => {
    if (!map.current || !mapReady || !bounds) return;
    // Don't fit bounds if a restaurant is selected - let flyTo handle that
    if (selectedRestaurant) return;
    const timeout = setTimeout(() => {
      // Double-check no selection happened during the timeout (use ref for current value)
      if (selectedRestaurantRef.current) return;
      map.current?.fitBounds(bounds, {
        padding: 50,
        maxZoom: 13,
        duration: 300,
      });
    }, 100);
    return () => clearTimeout(timeout);
  }, [bounds, mapReady, selectedRestaurant]);

  // Fly to selected - offset center to account for detail panel on right
  useEffect(() => {
    if (!map.current || !mapReady || !selectedRestaurant) return;
    if (!selectedRestaurant.lat || !selectedRestaurant.lon) return;

    // Detail panel is ~450px wide on the right, offset center left by half that
    // to make the marker appear at the true center of the visible map area
    const detailPanelOffset = isMobileOrTablet ? 0 : -200; // negative = shift view left

    map.current.flyTo({
      center: [selectedRestaurant.lon, selectedRestaurant.lat],
      zoom: 14,
      duration: 500,
      offset: [detailPanelOffset, 0], // [x, y] offset in pixels
    });
  }, [selectedRestaurant, mapReady, isMobileOrTablet]);

  // Deselect on map click
  useEffect(() => {
    if (!map.current || !mapReady) return;
    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (!selectedRestaurant || !onRestaurantDeselect) return;
      const features = map.current?.queryRenderedFeatures(e.point, {
        layers: ["restaurants-unselected", "restaurants-selected"],
      });
      if (!features?.length) onRestaurantDeselect();
    };
    map.current.on("click", handleClick);
    return () => {
      map.current?.off("click", handleClick);
    };
  }, [selectedRestaurant, onRestaurantDeselect, mapReady]);

  // Resize observer
  useEffect(() => {
    if (!mapContainer.current) return;
    const observer = new ResizeObserver(() => {
      map.current?.resize();
    });
    observer.observe(mapContainer.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative w-full h-full">
      {/* Custom styles for Mapbox popup */}
      <style>{`
        .mapboxgl-popup-content {
          border-radius: 8px !important;
          padding: 0 !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
        }
        .mapboxgl-popup-tip {
          border-top-color: white !important;
        }
      `}</style>
      <div
        ref={mapContainer}
        className="absolute inset-0 w-full h-full md:rounded-lg"
      />

      {selectedRestaurant && onRestaurantDeselect && (
        <div className="absolute top-4 left-4 z-50">
          <Button
            variant="outline"
            size="sm"
            onClick={onRestaurantDeselect}
            className="bg-white shadow-md"
          >
            Back to all results
          </Button>
        </div>
      )}

      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2" />
            <p className="text-sm text-gray-600">Loading map...</p>
          </div>
        </div>
      )}

      {mapError && (
        <div className="absolute top-4 left-4 right-4 z-50 rounded-lg border border-red-200 bg-white p-3 shadow-lg">
          <p className="text-sm font-medium text-red-600">Map error</p>
          <p className="text-xs text-gray-600 mt-1">{mapError}</p>
        </div>
      )}

      {validRestaurants.length === 0 && mapReady && (
        <div className="absolute top-4 left-4 bg-white p-3 rounded-lg shadow-lg">
          <p className="text-sm text-gray-600">
            No restaurants with location data
          </p>
        </div>
      )}

      <div className="absolute bottom-4 left-4 bg-white p-2 rounded-lg shadow-lg text-xs">
        <div className="flex items-center space-x-3">
          <div className="flex items-center">
            <div className="w-3 h-3 bg-red-600 rounded-full mr-1" />
            <span>Restaurant</span>
          </div>
          <div className="flex items-center">
            <div className="w-3 h-3 bg-blue-600 rounded-full mr-1" />
            <span>Selected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
