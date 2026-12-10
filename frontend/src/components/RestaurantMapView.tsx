"use client";

import { memo, useEffect, useRef, useState, useMemo, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import { Restaurant, RestaurantPin } from "../lib/api";
import {
  getLeadStatusTone,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_MAP_COLORS,
} from "../lib/lead-status-style";
import { isRetailDisplay, RETAIL_PIN_COLOR } from "@/lib/lead-kind";
import { getRestaurantOperationalStatusPill } from "../lib/opening-estimate";
import { hasMappableLocation } from "@/lib/location-quality";
import { cleanEstablishmentType } from "@/lib/lead-summary";
import { matchesRetailFilter } from "@/lib/retail-subcategory";
import { timingPresentation } from "@/lib/timing-presentation";
import { useMobile } from "../hooks/useMobile";
import { Button } from "./ui/button";
import "mapbox-gl/dist/mapbox-gl.css";

const MAPBOX_TOKEN =
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN ||
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

const MAP_STYLE_URL = "mapbox://styles/mapbox/streets-v11";

// Module-level flag to prevent multiple initializations across StrictMode remounts
let globalMapId = 0;

const MAP_STATUS_LEGEND_ITEMS = [
  "detected",
  "pre_open",
  "newly_operational",
] as const;

const MAP_POPUP_EVIDENCE_SIGNALS = [
  { property: "signalSos", label: "SOS" },
  { property: "signalPermit", label: "Permit" },
  { property: "signalBusinessLicense", label: "License" },
  { property: "signalAbc", label: "ABC" },
  { property: "signalHealth", label: "Health" },
  { property: "signalWeb", label: "Web" },
  { property: "signalSocial", label: "Social" },
  { property: "signalGrandOpening", label: "Opening" },
] as const;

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

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function hasSignal(value: unknown): boolean {
  if (typeof value === "boolean") return value;

  if (typeof value === "number") return value > 0;

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();

    return Boolean(normalized) && !["false", "0", "no", "none", "null", "unknown"].includes(normalized);
  }

  return Boolean(value);
}

function buildMapPopupHtml(props: Record<string, unknown>): string {
  const statusColor = String(props.statusColor || LEAD_STATUS_MAP_COLORS.neutral);

  const evidencePills = MAP_POPUP_EVIDENCE_SIGNALS
    .filter((signal) => props[signal.property] === true)
    .slice(0, 5)
    .map(
      (signal) =>
        `<span class="os-map-popup-pill">${escapeHtml(signal.label)}</span>`
    )
    .join("");

  const overflowSignalCount =
    MAP_POPUP_EVIDENCE_SIGNALS.filter((signal) => props[signal.property] === true).length - 5;

  const overflowPill =
    overflowSignalCount > 0
      ? `<span class="os-map-popup-pill os-map-popup-pill-muted">+${overflowSignalCount}</span>`
      : "";

  const openingDate = props.openingDate
    ? `<span class="os-map-popup-meta-item">Window ${escapeHtml(props.openingDate)}</span>`
    : "";

  const phone = props.phone
    ? `<div class="os-map-popup-contact">${escapeHtml(props.phone)}</div>`
    : "";

  return `
    <div class="os-map-popup" style="--status-color:${statusColor};">
      <div class="os-map-popup-top">
        <span class="os-map-popup-status">
          <span class="os-map-popup-status-dot"></span>
          ${escapeHtml(props.statusLabel || "Lead")}
        </span>
        ${props.displayKind === "retail" ? `<span class="os-map-popup-type" title="Retail">Retail</span>` : ""}
        ${props.restaurantType ? `<span class="os-map-popup-type" title="${escapeHtml(props.restaurantType)}">${escapeHtml(props.restaurantType)}</span>` : ""}
      </div>
      <div class="os-map-popup-name" title="${escapeHtml(props.name || "Unknown Restaurant")}">${escapeHtml(props.name || "Unknown Restaurant")}</div>
      ${props.address ? `<div class="os-map-popup-address" title="${escapeHtml(props.address)}">${escapeHtml(props.address)}</div>` : ""}
      ${
        openingDate
          ? `<div class="os-map-popup-meta">${openingDate}</div>`
          : ""
      }
      ${
        evidencePills || overflowPill
          ? `<div class="os-map-popup-evidence">${evidencePills}${overflowPill}</div>`
          : `<div class="os-map-popup-empty">Evidence signals pending</div>`
      }
      ${phone}
    </div>
  `;
}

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

// Street-level zoom for a selected or deep-linked lead.
const SELECTED_ZOOM = 15;

// Hoisted formatter: avoids constructing a locale DateTimeFormat per pin across 1,000+ pins.
const OPENING_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

function formatPinOpeningDate(r: Restaurant | RestaurantPin): string {
  // Same rule as the detail panel: no window unless its timing is verified.
  const timing = timingPresentation(r as Restaurant);

  const date =
    timing.start ||
    timing.end ||
    (r.estimated_opening_start || r.estimated_opening_end
      ? null
      : r.location_start_date);

  if (!date) return "";

  try {
    const parsed = new Date(date);

    if (!Number.isFinite(parsed.getTime())) return "";

    return OPENING_DATE_FMT.format(parsed);
  } catch {
    return "";
  }
}

function normalizePinAddress(address: string | null | undefined): string {
  if (!address) return "";

  return address
    .replace(
      /\s*,?\s*(#|unit|ste|suite|apt|apartment|space|bldg|building)\.?\s*[a-z0-9-]*/gi,
      ""
    )
    .replace(/,\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pinToFeature(r: Restaurant | RestaurantPin, selected: boolean) {
  const statusPill = getRestaurantOperationalStatusPill(r);
  const statusTone = getLeadStatusTone(r, statusPill.status);
  const retailDisplay = isRetailDisplay(r);

  return {
    type: "Feature" as const,
    properties: {
      id: r.id,
      name: r.restaurant_name || r.dba_name || r.llc_name || "Unknown",
      restaurantType: r.restaurant_type || (retailDisplay ? "Retail" : ""),
      // Display only. Store-format food rows get the retail color too.
      displayKind: retailDisplay ? "retail" : "food",
      openingDate: formatPinOpeningDate(r),
      statusTone,
      statusLabel: statusPill.label,
      statusColor: retailDisplay
        ? RETAIL_PIN_COLOR
        : LEAD_STATUS_MAP_COLORS[statusTone],
      signalSos: hasSignal(r.signal_sos),
      signalPermit: hasSignal(r.signal_building_permit),
      signalBusinessLicense: hasSignal(r.signal_business_license),
      signalAbc: hasSignal(r.signal_abc_license),
      signalHealth: hasSignal(r.signal_health_inspection),
      signalWeb: hasSignal(r.signal_web_presence) || hasSignal(r.signal_website),
      signalSocial:
        hasSignal(r.signal_instagram) ||
        hasSignal(r.signal_facebook) ||
        hasSignal(r.signal_yelp),
      signalGrandOpening: hasSignal(r.signal_grand_opening),
      phone:
        (() => {
          const p = (r as Restaurant).phone_numbers?.[0];

          return typeof p === "string"
            ? p
            : p && typeof p === "object" && (p as any).number
              ? String((p as any).number)
              : "";
        })() ||
        ((r as Restaurant).people as any)?.[0]?.phone_number ||
        "",
      address: normalizePinAddress(r.address),
      selected,
    },
    geometry: {
      type: "Point" as const,
      coordinates: [r.lon!, r.lat!],
    },
  };
}

function isMappable(r: Restaurant | RestaurantPin): boolean {
  return hasMappableLocation({
    lat: r.lat,
    lon: r.lon,
    address: r.address,
    city: r.city,
    state: (r as Restaurant).state,
    zip: r.zip_code,
    googleMaps: ((r as Restaurant).evidence as any)?.google_maps,
  });
}

interface RestaurantMapProps {
  restaurants: (Restaurant | RestaurantPin)[];
  selectedRestaurant?: Restaurant | null;
  onRestaurantSelect: (restaurant: Restaurant | RestaurantPin) => void;
  onRestaurantDeselect?: () => void;
}

export const RestaurantMapView = memo(function RestaurantMapView({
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

  // Cluster hover state
  const [clusterHoverData, setClusterHoverData] = useState<{
    restaurants: (Restaurant | RestaurantPin)[];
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

  // Memoize valid restaurants & O(1) lookup map
  const validRestaurants = useMemo(() => {
    return restaurants.filter((restaurant) => isMappable(restaurant) && matchesRetailFilter(restaurant, []));
  }, [restaurants]);

  const hasRetailLeads = useMemo(
    () => restaurants.some((r) => isRetailDisplay(r)),
    [restaurants]
  );

  const hasDetectedPins = useMemo(
    () =>
      validRestaurants.some(
        (r) =>
          !isRetailDisplay(r) &&
          getLeadStatusTone(r, getRestaurantOperationalStatusPill(r).status) === "detected"
      ),
    [validRestaurants]
  );

  const validRestaurantsById = useMemo(() => {
    const map = new Map<string, Restaurant | RestaurantPin>();

    for (const r of validRestaurants) {
      map.set(String(r.id), r);
    }

    return map;
  }, [validRestaurants]);

  // Keep refs updated for event handlers
  const validRestaurantsRef = useRef(validRestaurants);
  const validRestaurantsByIdRef = useRef(validRestaurantsById);
  useEffect(() => {
    validRestaurantsRef.current = validRestaurants;
    validRestaurantsByIdRef.current = validRestaurantsById;
  }, [validRestaurants, validRestaurantsById]);

  // Clustered pins — NEVER depends on `selectedRestaurant?.id` so clicking or
  // switching leads never rebuilds 1,000+ GeoJSON features or re-indexes clusters.
  // Instead, `restaurants-unselected` hides the selected pin via a lightweight
  // Mapbox layer filter while `restaurants-selected` renders it above clusters.
  const geojsonData = useMemo(() => {
    return {
      type: "FeatureCollection" as const,
      features: validRestaurants.map((r) => pinToFeature(r, false)),
    };
  }, [validRestaurants]);

  // The selected lead's pin. A deep-linked lead may be outside the loaded
  // pins (other territory, filtered out), so build it from the lead itself.
  const selectedGeojsonData = useMemo(() => {
    return {
      type: "FeatureCollection" as const,
      features:
        selectedRestaurant && isMappable(selectedRestaurant) && matchesRetailFilter(selectedRestaurant, [])
          ? [pinToFeature(selectedRestaurant, true)]
          : [],
    };
  }, [selectedRestaurant]);

  // Memoize bounds
  const bounds = useMemo(() => {
    if (validRestaurants.length === 0) return null;
    const b = new mapboxgl.LngLatBounds();
    validRestaurants.forEach((r) => b.extend([r.lon!, r.lat!]));

    return b;
  }, [validRestaurants]);

  // O(1) lookup by ID
  const findRestaurantById = useCallback(
    (id: string | number) => validRestaurantsByIdRef.current.get(String(id)),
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
      style: MAP_STYLE_URL,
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
            clusterProperties: {
              detectedCount: [
                "+",
                ["case", ["==", ["get", "statusTone"], "detected"], 1, 0],
              ],
              preOpenCount: [
                "+",
                ["case", ["==", ["get", "statusTone"], "pre_open"], 1, 0],
              ],
              newlyOperationalCount: [
                "+",
                [
                  "case",
                  ["==", ["get", "statusTone"], "newly_operational"],
                  1,
                  0,
                ],
              ],
            },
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
                "case",
                [
                  "all",
                  [">=", ["get", "preOpenCount"], ["get", "newlyOperationalCount"]],
                  [">=", ["get", "preOpenCount"], ["get", "detectedCount"]],
                ],
                LEAD_STATUS_MAP_COLORS.pre_open,
                [
                  ">=",
                  ["get", "newlyOperationalCount"],
                  ["get", "detectedCount"],
                ],
                LEAD_STATUS_MAP_COLORS.newly_operational,
                LEAD_STATUS_MAP_COLORS.detected,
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
              "circle-color": [
                "case",
                ["==", ["get", "displayKind"], "retail"],
                RETAIL_PIN_COLOR,
                [
                  "match",
                  ["get", "statusTone"],
                  "detected",
                  LEAD_STATUS_MAP_COLORS.detected,
                  "pre_open",
                  LEAD_STATUS_MAP_COLORS.pre_open,
                  "newly_operational",
                  LEAD_STATUS_MAP_COLORS.newly_operational,
                  "established",
                  LEAD_STATUS_MAP_COLORS.established,
                  "hold",
                  LEAD_STATUS_MAP_COLORS.hold,
                  "dead",
                  LEAD_STATUS_MAP_COLORS.dead,
                  LEAD_STATUS_MAP_COLORS.neutral,
                ],
              ],
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            },
          });
        }

        if (!mapInstance.getSource("selected-restaurant")) {
          mapInstance.addSource("selected-restaurant", {
            type: "geojson",
            data: selectedGeojsonData,
          });
        }

        if (!mapInstance.getLayer("restaurants-selected")) {
          mapInstance.addLayer({
            id: "restaurants-selected",
            type: "circle",
            source: "selected-restaurant",
            paint: {
              "circle-radius": 12,
              "circle-color": [
                "case",
                ["==", ["get", "displayKind"], "retail"],
                RETAIL_PIN_COLOR,
                [
                  "match",
                  ["get", "statusTone"],
                  "detected",
                  LEAD_STATUS_MAP_COLORS.detected,
                  "pre_open",
                  LEAD_STATUS_MAP_COLORS.pre_open,
                  "newly_operational",
                  LEAD_STATUS_MAP_COLORS.newly_operational,
                  "established",
                  LEAD_STATUS_MAP_COLORS.established,
                  "hold",
                  LEAD_STATUS_MAP_COLORS.hold,
                  "dead",
                  LEAD_STATUS_MAP_COLORS.dead,
                  LEAD_STATUS_MAP_COLORS.neutral,
                ],
              ],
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
              const selected = selectedRestaurantRef.current;

              const restaurant =
                findRestaurantById(id) ??
                (selected?.id === id ? selected : undefined);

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
                    .map((id: string | number) =>
                      validRestaurantsByIdRef.current.get(String(id))
                    )
                    .filter(Boolean) as (Restaurant | RestaurantPin)[];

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

              popupRef.current = new mapboxgl.Popup({
                closeButton: false,
                closeOnClick: false,
                offset: 12,
                maxWidth: "280px",
                className: "rounded-popup",
              })
                .setLngLat(coords)
                .setHTML(buildMapPopupHtml(props as Record<string, unknown>))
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

  useEffect(() => {
    if (!map.current || !mapReady) return;

    const source = map.current.getSource(
      "selected-restaurant"
    ) as mapboxgl.GeoJSONSource;

    if (source) {
      source.setData(selectedGeojsonData);
    }

    if (map.current.getLayer("restaurants-unselected")) {
      const selectedId = selectedRestaurant?.id;
      map.current.setFilter(
        "restaurants-unselected",
        selectedId != null
          ? ["all", ["!", ["has", "point_count"]], ["!=", ["get", "id"], selectedId]]
          : ["!", ["has", "point_count"]]
      );
    }
  }, [selectedGeojsonData, selectedRestaurant?.id, mapReady]);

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

    // Zoom in to street level; never zoom out if the user is already closer.
    map.current.flyTo({
      center: [selectedRestaurant.lon, selectedRestaurant.lat],
      zoom: Math.max(map.current.getZoom(), SELECTED_ZOOM),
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
          border-radius: 10px !important;
          padding: 0 !important;
          overflow: hidden !important;
          border: 1px solid rgba(148, 163, 184, 0.28) !important;
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.18) !important;
        }
        .mapboxgl-popup-tip {
          border-top-color: white !important;
        }
        .os-map-popup {
          width: 260px;
          padding: 10px;
          background: linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(255, 255, 255, 1));
          color: #0f172a;
        }
        .os-map-popup-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 6px;
        }
        .os-map-popup-status,
        .os-map-popup-type {
          display: inline-flex;
          align-items: center;
          min-width: 0;
          border-radius: 999px;
          white-space: nowrap;
          font-size: 10px;
          font-weight: 700;
          line-height: 1;
        }
        .os-map-popup-status {
          gap: 5px;
          border: 1px solid color-mix(in srgb, var(--status-color) 34%, transparent);
          background: color-mix(in srgb, var(--status-color) 12%, white);
          color: color-mix(in srgb, var(--status-color) 72%, #0f172a);
          padding: 4px 6px;
        }
        .os-map-popup-status-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: var(--status-color);
          box-shadow: 0 0 0 2px rgba(255,255,255,0.85);
        }
        .os-map-popup-type {
          max-width: 104px;
          overflow: hidden;
          text-overflow: ellipsis;
          color: #64748b;
          background: #f1f5f9;
          padding: 4px 6px;
        }
        .os-map-popup-name {
          font-size: 13px;
          font-weight: 750;
          line-height: 1.25;
          color: #0f172a;
          margin-bottom: 3px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .os-map-popup-address {
          font-size: 11px;
          line-height: 1.35;
          color: #64748b;
          margin-bottom: 8px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .os-map-popup-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          margin-bottom: 8px;
        }
        .os-map-popup-meta-item {
          border-radius: 6px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #475569;
          font-size: 10px;
          font-weight: 650;
          line-height: 1;
          padding: 4px 5px;
        }
        .os-map-popup-evidence {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          padding-top: 8px;
          border-top: 1px solid #e2e8f0;
        }
        .os-map-popup-pill {
          border-radius: 6px;
          background: #f8fafc;
          border: 1px solid #dbe3ea;
          color: #334155;
          font-size: 10px;
          font-weight: 700;
          line-height: 1;
          padding: 4px 5px;
        }
        .os-map-popup-pill-muted,
        .os-map-popup-empty {
          color: #64748b;
        }
        .os-map-popup-empty {
          padding-top: 8px;
          border-top: 1px solid #e2e8f0;
          font-size: 10px;
          font-weight: 600;
        }
        .os-map-popup-contact {
          margin-top: 8px;
          border-radius: 7px;
          background: #eef6ff;
          border: 1px solid #dbeafe;
          color: #1e3a8a;
          font-size: 11px;
          font-weight: 700;
          line-height: 1;
          padding: 6px 7px;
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
            No leads to show on the map
          </p>
        </div>
      )}

      <div className="absolute bottom-4 left-4 z-40 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-2 shadow-sm backdrop-blur-sm">
        <div className="flex flex-col gap-1.5">
          {MAP_STATUS_LEGEND_ITEMS.flatMap((statusTone) =>
            // "Detected" only appears when a visible pin uses it.
            statusTone === "detected" && !hasDetectedPins ? [] : [(
              <div key={statusTone} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: LEAD_STATUS_MAP_COLORS[statusTone] }}
                  aria-hidden
                />
                <span className="text-[11px] font-medium leading-none text-slate-700">
                  {LEAD_STATUS_LABELS[statusTone]}
                </span>
              </div>
            )])}
          {hasRetailLeads && (
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full ring-2 ring-white"
                style={{ backgroundColor: RETAIL_PIN_COLOR }}
                aria-hidden
              />
              <span className="text-[11px] font-medium leading-none text-slate-700">
                Retail
              </span>
            </div>
          )}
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
              <div
                className="text-xs text-gray-500 mb-1.5 truncate max-w-[320px]"
                title={normalizePinAddress(clusterHoverData.restaurants[0].address)}
              >
                {normalizePinAddress(clusterHoverData.restaurants[0].address)}
              </div>
            )}
            {/* Restaurant cards in rows of 3 */}
            <div className="flex flex-col gap-1.5">
              {(() => {
                const displayRestaurants = clusterHoverData.expanded
                  ? clusterHoverData.restaurants
                  : clusterHoverData.restaurants.slice(0, 3);

                const rows: (Restaurant | RestaurantPin)[][] = [];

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
                        <div
                          className="font-medium text-[11px] truncate text-gray-900"
                          title={r.restaurant_name || r.dba_name || "Unknown"}
                        >
                          {r.restaurant_name || r.dba_name || "Unknown"}
                        </div>
                        <div
                          className="text-[9px] text-gray-500 truncate"
                          title={
                            ("lead_analysis_json" in r
                              ? cleanEstablishmentType(
                                  r.lead_analysis_json?.establishment_type_label
                                )
                              : null) ||
                            cleanEstablishmentType(r.restaurant_type) ||
                            (isRetailDisplay(r) ? "Retail" : "Restaurant")
                          }
                        >
                          {/* The analyst's label names the concept; the generic
                              "Restaurant" only repeats what the map is for.
                              Pins carry no analysis, so they fall through. */}
                          {("lead_analysis_json" in r
                            ? cleanEstablishmentType(
                                r.lead_analysis_json?.establishment_type_label
                              )
                            : null) ||
                            cleanEstablishmentType(r.restaurant_type) ||
                            (isRetailDisplay(r) ? "Retail" : "Restaurant")}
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
                          .map((id: string | number) =>
                            validRestaurantsByIdRef.current.get(String(id))
                          )
                          .filter(Boolean) as (Restaurant | RestaurantPin)[];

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
});
