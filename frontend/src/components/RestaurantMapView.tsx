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

const MAP_STYLES = [
  { id: "streets", label: "Streets", url: "mapbox://styles/mapbox/streets-v12" },
  { id: "light", label: "Light", url: "mapbox://styles/mapbox/light-v11" },
  { id: "dark", label: "Dark", url: "mapbox://styles/mapbox/dark-v11" },
  { id: "satellite", label: "Satellite", url: "mapbox://styles/mapbox/satellite-streets-v12" },
];

// Module-level flag to prevent multiple initializations across StrictMode remounts
let globalMapId = 0;

const MAJOR_POI_CLASSES = [
  "airport",
  "attraction",
  "cemetery",
  "college",
  "fire_station",
  "hospital",
  "library",
  "monument",
  "museum",
  "national_park",
  "park",
  "place_of_worship",
  "police",
  "school",
  "stadium",
  "town_hall",
  "university",
  "viewpoint",
  "zoo",
];

const filterSmallBusinessPoiLabels = (mapInstance: mapboxgl.Map) => {
  const style = mapInstance.getStyle();
  if (!style || !style.layers) return;

  const keepClasses = ["literal", MAJOR_POI_CLASSES] as const;
  const keepFilter: any = [
    "any",
    ["in", ["get", "class"], keepClasses],
    ["in", ["get", "maki"], keepClasses],
  ];

  (style.layers as Array<mapboxgl.AnyLayer & { "source-layer"?: string }>).forEach(
    (layer) => {
      if (layer.type !== "symbol") return;
      const sourceLayer = layer["source-layer"];
      const isPoiLayer = sourceLayer === "poi_label" || sourceLayer === "poi";
      if (!isPoiLayer) return;

      const existingFilter = mapInstance.getFilter(layer.id);
      const mergedFilter = existingFilter
        ? (["all", existingFilter, keepFilter] as any)
        : keepFilter;

      mapInstance.setFilter(layer.id, mergedFilter);
    }
  );
};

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
  const handlersBoundRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const mapReadyRef = useRef(false); // Ref to avoid stale closure in timeouts
  const [mapError, setMapError] = useState<string | null>(null);
  const { isMobileOrTablet } = useMobile();
  const [mapStyleId, setMapStyleId] = useState<string>(MAP_STYLES[0].id);
  const mapStyle =
    MAP_STYLES.find((style) => style.id === mapStyleId) ?? MAP_STYLES[0];
  const mapStyleRef = useRef<string>(mapStyle.url);

  // Cluster hover state
  const [clusterHoverData, setClusterHoverData] = useState<{
    restaurants: Restaurant[];
    position: { x: number; y: number };
    totalCount: number;
    clusterId: number;
    expanded: boolean;
  } | null>(null);
  const isHoveringClusterCardRef = useRef(false);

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

  // Normalize address to remove unit/suite/apt numbers and words
  const normalizeAddress = (address: string | null | undefined): string => {
    if (!address) return "";
    return address
      // Remove patterns like "#123", "Unit A", "Ste 100", "Suite 5B", etc.
      .replace(/\s*,?\s*(#|unit|ste|suite|apt|apartment|space|bldg|building)\.?\s*[a-z0-9-]*/gi, "")
      // Remove trailing commas
      .replace(/,\s*$/, "")
      // Normalize whitespace
      .replace(/\s+/g, " ")
      .trim();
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
          address: normalizeAddress(r.address),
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
      style: mapStyle.url,
      center: [-118.2437, 34.0522],
      zoom: 10,
      pitch: 0,
      bearing: 0,
    });

    map.current = mapInstance;
    mapStyleRef.current = mapStyle.url;
    console.log(
      `[Map ${thisMapId}] Created (+${(performance.now() - startTime).toFixed(
        0
      )}ms)`
    );

    // Check WebGL context - show error if not available
    const canvas = mapInstance.getCanvas();
    const gl = canvas.getContext("webgl") || canvas.getContext("webgl2");
    if (!gl) {
      console.error(`[Map ${thisMapId}] WebGL context failed - map won't render`);
      setMapError("WebGL is not supported by your browser. Please try a different browser or enable hardware acceleration.");
      mapReadyRef.current = true;
      setMapReady(true); // Set ready to hide loading spinner
      return () => {
        mapInstance.remove();
        map.current = null;
      };
    }
    console.log(`[Map ${thisMapId}] WebGL context: OK`);

    const setupLayers = () => {
      // Only check mapId to prevent stale closures - don't check isStyleLoaded()
      // because there's a race condition where style.load fires but isStyleLoaded() returns false
      if (mapId.current !== thisMapId) {
        console.log(`[Map ${thisMapId}] Skipping setupLayers - mapId mismatch`);
        return;
      }

      console.log(`[Map ${thisMapId}] Setting up layers...`);

      try {
        const clamp = (value: number, min: number, max: number) =>
          Math.max(min, Math.min(max, value));
        const interpolate = (a: number, b: number, t: number) =>
          a + (b - a) * t;
        const getClusterRadius = (count: number, zoom: number) => {
          const minCount = 2;
          const maxCount = 50;
          const clampedCount = clamp(count, minCount, maxCount);
          const countT =
            (Math.sqrt(clampedCount) - Math.sqrt(minCount)) /
            (Math.sqrt(maxCount) - Math.sqrt(minCount));

          const z0 = 10;
          const z1 = 14;
          const z2 = 18;
          const min0 = 16;
          const max0 = 40;
          const min1 = 14;
          const max1 = 34;
          const min2 = 12;
          const max2 = 30;

          let minRadius = min0;
          let maxRadius = max0;
          if (zoom <= z0) {
            minRadius = min0;
            maxRadius = max0;
          } else if (zoom >= z2) {
            minRadius = min2;
            maxRadius = max2;
          } else if (zoom <= z1) {
            const t = (zoom - z0) / (z1 - z0);
            minRadius = interpolate(min0, min1, t);
            maxRadius = interpolate(max0, max1, t);
          } else {
            const t = (zoom - z1) / (z2 - z1);
            minRadius = interpolate(min1, min2, t);
            maxRadius = interpolate(max1, max2, t);
          }

          return minRadius + countT * (maxRadius - minRadius);
        };

        // Add source with clustering enabled
        // clusterRadius: 25px means only very close/overlapping markers cluster
        // clusterMaxZoom: 22 means keep clustering even at max zoom if overlapping
        if (!mapInstance.getSource("restaurants")) {
          mapInstance.addSource("restaurants", {
            type: "geojson",
            data: geojsonData,
            cluster: true,
            clusterMaxZoom: 22,
            clusterRadius: 25,
          });
        }

        // Add cluster circles layer
        if (!mapInstance.getLayer("clusters")) {
          mapInstance.addLayer({
            id: "clusters",
            type: "circle",
            source: "restaurants",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": [
                "step",
                ["get", "point_count"],
                "#60a5fa", // Blue-400 for small clusters
                10,
                "#3b82f6", // Blue-500 for medium
                25,
                "#2563eb", // Blue-600 for large
              ],
              // Dynamic radius based on point count with zoom-based scaling
              // Unclustered dots are 8px, so 2-point clusters should be barely bigger
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                10, // At zoom 10
                [
                  "interpolate",
                  ["linear"],
                  ["sqrt", ["get", "point_count"]],
                  Math.sqrt(2), 16,
                  Math.sqrt(50), 40,
                ],
                14, // At zoom 14
                [
                  "interpolate",
                  ["linear"],
                  ["sqrt", ["get", "point_count"]],
                  Math.sqrt(2), 14,
                  Math.sqrt(50), 34,
                ],
                18, // At zoom 18+
                [
                  "interpolate",
                  ["linear"],
                  ["sqrt", ["get", "point_count"]],
                  Math.sqrt(2), 12,
                  Math.sqrt(50), 30,
                ],
              ],
              "circle-stroke-width": 3,
              "circle-stroke-color": "#ffffff",
            },
          });
        }

        // Add cluster count labels
        if (!mapInstance.getLayer("cluster-count")) {
          mapInstance.addLayer({
            id: "cluster-count",
            type: "symbol",
            source: "restaurants",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
              "text-size": [
                "step",
                ["get", "point_count"],
                11, // 1-9
                10, 12, // 10-24
                25, 13, // 25-49
                50, 14, // 50+
              ],
            },
            paint: {
              "text-color": "#ffffff",
            },
          });
        }

        // Add layers for unclustered points
        if (!mapInstance.getLayer("restaurants-unselected")) {
          mapInstance.addLayer({
            id: "restaurants-unselected",
            type: "circle",
            source: "restaurants",
            filter: [
              "all",
              ["!", ["has", "point_count"]],
              ["!=", ["get", "selected"], true],
            ],
            paint: {
              "circle-radius": 6,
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
            filter: [
              "all",
              ["!", ["has", "point_count"]],
              ["==", ["get", "selected"], true],
            ],
            paint: {
              "circle-radius": 12,
              "circle-color": "#2563eb",
              "circle-stroke-width": 3,
              "circle-stroke-color": "#ffffff",
            },
          });
        }

        if (!handlersBoundRef.current) {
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

          // Cluster click handler - zoom to expand
          mapInstance.on("click", "clusters", (e) => {
            const features = mapInstance.queryRenderedFeatures(e.point, {
              layers: ["clusters"],
            });
            if (!features.length) return;
            const clusterId = features[0].properties?.cluster_id;
            const source = mapInstance.getSource(
              "restaurants"
            ) as mapboxgl.GeoJSONSource;

            source.getClusterExpansionZoom(clusterId, (err, zoom) => {
              if (err || zoom == null) return;
              mapInstance.easeTo({
                center: (features[0].geometry as GeoJSON.Point)
                  .coordinates as [number, number],
                zoom,
              });
            });
          });

          // Cursor for clusters
          mapInstance.on("mouseenter", "clusters", () => {
            mapInstance.getCanvas().style.cursor = "pointer";
          });
          mapInstance.on("mouseleave", "clusters", () => {
            mapInstance.getCanvas().style.cursor = "";
            // Delay to allow cursor to move to card
            setTimeout(() => {
              if (!isHoveringClusterCardRef.current) {
                setClusterHoverData(null);
              }
            }, 100);
          });

          // Cluster hover handler - show preview cards (desktop only)
          if (!isMobileOrTablet) {
            mapInstance.on("mouseenter", "clusters", (e) => {
              if (!e.features?.[0]) return;
              const feature = e.features[0];
              const clusterId = feature.properties?.cluster_id;
              const pointCount = feature.properties?.point_count || 0;
              const source = mapInstance.getSource(
                "restaurants"
              ) as mapboxgl.GeoJSONSource;

              // Get cluster center from geometry and project to screen coordinates
              const clusterCoords = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
              const screenPos = mapInstance.project(clusterCoords);

              const clusterRadius = getClusterRadius(
                pointCount,
                mapInstance.getZoom()
              );

              // Get cluster leaves (limit to 3 for display)
              source.getClusterLeaves(
                clusterId,
                Math.min(pointCount, 3),
                0,
                (err, leaves) => {
                  if (err || !leaves) return;

                  const restaurantIds = leaves.map(
                    (f: any) => f.properties?.id
                  );
                  const restaurants = restaurantIds
                    .map((id: string) =>
                      validRestaurantsRef.current.find(
                        (r) => String(r.id) === String(id)
                      )
                    )
                    .filter(Boolean) as Restaurant[];

                  setClusterHoverData({
                    restaurants,
                    // Position at top of cluster circle (center.y - radius)
                    position: { x: screenPos.x, y: screenPos.y - clusterRadius },
                    totalCount: pointCount,
                    clusterId,
                    expanded: false,
                  });
                }
              );
            });
          }

          // Cursor for individual points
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
                    ${props?.address ? `<div style="font-size:12px;color:#6b7280;margin-bottom:4px;">${props.address}</div>` : ""}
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

          handlersBoundRef.current = true;
        }

        console.log(
          `[Map ${thisMapId}] Layers ready (+${(
            performance.now() - startTime
          ).toFixed(0)}ms)`
        );
        console.log(`[Map ${thisMapId}] Setting mapReady to true`);
        mapReadyRef.current = true;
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
      filterSmallBusinessPoiLabels(mapInstance);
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

    // Fallback - force ready after 5s
    const fallback = setTimeout(() => {
      if (mapId.current === thisMapId && !mapReadyRef.current) {
        console.warn(`[Map ${thisMapId}] Fallback: forcing ready after 5s`);
        try {
          setupLayers();
        } catch (e) {
          console.error(`[Map ${thisMapId}] Fallback setupLayers error:`, e);
        }
      }
    }, 5000);

    // Final fallback - if still not ready after 10s, show error with reload option
    const finalFallback = setTimeout(() => {
      if (mapId.current === thisMapId && !mapReadyRef.current) {
        console.error(`[Map ${thisMapId}] Final fallback: map failed to load after 10s`);
        setMapError("Map is taking too long to load. Please reload the page.");
        mapReadyRef.current = true;
        setMapReady(true); // Hide loading spinner
      }
    }, 10000);

    // Navigation control
    mapInstance.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-right"
    );

    return () => {
      clearTimeout(fallback);
      clearTimeout(finalFallback);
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

  // Update map style
  useEffect(() => {
    if (!map.current) return;
    if (mapStyleRef.current === mapStyle.url) return;
    mapStyleRef.current = mapStyle.url;
    map.current.setStyle(mapStyle.url);
  }, [mapStyle.url]);

  // Fit bounds - only when no restaurant is selected
  useEffect(() => {
    if (!map.current || !mapReady || !bounds) return;
    // Don't fit bounds if a restaurant is selected - let flyTo handle that
    if (selectedRestaurant) return;
    const timeout = setTimeout(() => {
      // Double-check no selection happened during the timeout (use ref for current value)
      if (selectedRestaurantRef.current) return;

      // Use tighter zoom for fewer restaurants
      const count = validRestaurants.length;
      let maxZoom = 13;
      let padding = 50;
      if (count === 1) {
        maxZoom = 16;
        padding = 100;
      } else if (count <= 5) {
        maxZoom = 15;
        padding = 60;
      } else if (count <= 20) {
        maxZoom = 14;
        padding = 50;
      }

      map.current?.fitBounds(bounds, {
        padding,
        maxZoom,
        duration: 300,
      });
    }, 100);
    return () => clearTimeout(timeout);
  }, [bounds, mapReady, selectedRestaurant, validRestaurants.length]);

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
        <div className="absolute top-4 left-4 right-4 z-50 rounded-lg border border-red-200 bg-white p-4 shadow-lg">
          <p className="text-sm font-medium text-red-600">Map error</p>
          <p className="text-xs text-gray-600 mt-1">{mapError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition-colors"
          >
            Reload page
          </button>
        </div>
      )}

      {validRestaurants.length === 0 && mapReady && (
        <div className="absolute top-4 left-4 bg-white p-3 rounded-lg shadow-lg">
          <p className="text-sm text-gray-600">
            No restaurants with location data
          </p>
        </div>
      )}

      {/* Map style switcher */}
      <div className="absolute bottom-4 left-16 z-40">
        <div className="flex items-center gap-1 rounded-full border border-gray-200 bg-white/90 px-1.5 py-1 shadow-md backdrop-blur">
          {MAP_STYLES.map((style) => {
            const isActive = mapStyleId === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => setMapStyleId(style.id)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-full transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {style.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cluster hover preview - above marker with pointer */}
      {clusterHoverData && (
        <div
          className="absolute z-50"
          style={{
            left: clusterHoverData.position.x,
            top: clusterHoverData.position.y,
            transform: "translate(-50%, -100%)",
            paddingBottom: "12px", // Space for the pointer
          }}
          onMouseEnter={() => {
            isHoveringClusterCardRef.current = true;
          }}
          onMouseLeave={() => {
            isHoveringClusterCardRef.current = false;
            setClusterHoverData(null);
          }}
        >
          <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-2 relative">
            {/* Address header */}
            {clusterHoverData.restaurants[0]?.address && (
              <div className="text-xs text-gray-500 mb-1.5 truncate max-w-[320px]">
                {normalizeAddress(clusterHoverData.restaurants[0].address)}
              </div>
            )}
            {/* Restaurant cards in rows of 3 */}
            <div className="flex flex-col gap-1.5">
              {(() => {
                const displayRestaurants = clusterHoverData.expanded
                  ? clusterHoverData.restaurants
                  : clusterHoverData.restaurants.slice(0, 3);
                const rows: Restaurant[][] = [];
                for (let i = 0; i < displayRestaurants.length; i += 3) {
                  rows.push(displayRestaurants.slice(i, i + 3));
                }
                return rows.map((row, rowIndex) => (
                  <div key={rowIndex} className="flex gap-1.5">
                    {row.map((r) => (
                      <div
                        key={r.id}
                        className="w-[100px] p-1.5 border border-gray-100 rounded bg-gray-50 cursor-pointer hover:bg-blue-50 hover:border-blue-200 transition-colors"
                        onClick={() => {
                          onRestaurantSelectRef.current(r);
                          setClusterHoverData(null);
                        }}
                      >
                        <div className="font-medium text-[11px] truncate text-gray-900">
                          {r.restaurant_name || r.dba_name || "Unknown"}
                        </div>
                        <div className="text-[9px] text-gray-500 truncate">
                          {r.restaurant_type || "Restaurant"}
                        </div>
                      </div>
                    ))}
                  </div>
                ));
              })()}
            </div>
            {/* +X more button */}
            {!clusterHoverData.expanded && clusterHoverData.totalCount > 3 && (
              <button
                className="w-full mt-1.5 py-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                onClick={() => {
                  // Fetch all restaurants and expand
                  if (map.current) {
                    const source = map.current.getSource("restaurants") as mapboxgl.GeoJSONSource;
                    source.getClusterLeaves(
                      clusterHoverData.clusterId,
                      clusterHoverData.totalCount,
                      0,
                      (err, leaves) => {
                        if (err || !leaves) return;
                        const restaurantIds = leaves.map((f: any) => f.properties?.id);
                        const allRestaurants = restaurantIds
                          .map((id: string) =>
                            validRestaurantsRef.current.find(
                              (r) => String(r.id) === String(id)
                            )
                          )
                          .filter(Boolean) as Restaurant[];
                        setClusterHoverData((prev) =>
                          prev ? { ...prev, restaurants: allRestaurants, expanded: true } : null
                        );
                      }
                    );
                  }
                }}
              >
                +{clusterHoverData.totalCount - 3} more
              </button>
            )}
            {/* Triangle pointer */}
            <div
              className="absolute left-1/2 bottom-0 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[8px] border-l-transparent border-r-transparent border-t-white"
              style={{ transform: "translate(-50%, 100%)" }}
            />
            <div
              className="absolute left-1/2 bottom-0 w-0 h-0 border-l-[9px] border-r-[9px] border-t-[9px] border-l-transparent border-r-transparent border-t-gray-200"
              style={{ transform: "translate(-50%, 100%)", zIndex: -1 }}
            />
          </div>
        </div>
      )}

    </div>
  );
}
