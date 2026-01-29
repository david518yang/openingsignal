"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, { MapRef, Marker } from "react-map-gl/mapbox";
import { AnimatePresence } from "framer-motion";
import { MapSignalCard, MapRestaurant } from "./MapSignalCard";
import { MapMarkerPin } from "./MapMarkerPin";
import { useMobile } from "@/hooks/useMobile";
import type { AnyLayer, Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

// Center on LA for a good view of all neighborhoods
const LA_COORDS = { latitude: 34.05, longitude: -118.35 };

function add3DBuildings(map: MapboxMap) {
  if (!map.isStyleLoaded()) return;

  const layers = map.getStyle()?.layers;
  if (!layers || !Array.isArray(layers)) return;

  const labelLayerId = layers.find(
    (layer) => layer.type === "symbol" && (layer as any).layout?.["text-field"]
  )?.id;

  if (map.getLayer("opening-signal-3d")) return;

  map.addLayer(
    {
      id: "opening-signal-3d",
      source: "composite",
      "source-layer": "building",
      filter: ["==", "extrude", "true"],
      type: "fill-extrusion",
      minzoom: 9,
      paint: {
        "fill-extrusion-color": "#cbd5e1",
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": 0.8,
      },
    },
    labelLayerId
  );
}

export function HeroMap() {
  const mapRef = useRef<MapRef | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCard, setShowCard] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const { isMobile } = useMobile();

  const restaurants = useMemo<MapRestaurant[]>(
    () => [
      // Reordered to avoid consecutive same signal types
      // 1. ABC
      {
        id: "yunomi",
        name: "Yunomi Handroll",
        concept: "Omakase Sushi Bar",
        neighborhood: "Atwater Village",
        address: "3224 Glendale Blvd",
        coordinates: { latitude: 34.11823, longitude: -118.26027 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "abc", data: "Type 47 license pending", detail: "On-sale general liquor", date: "Applied Dec 2025" },
      },
      // 2. Permit
      {
        id: "egg-tuck",
        name: "Egg Tuck",
        concept: "Korean Egg Sandwiches",
        neighborhood: "University Park",
        address: "2810 S Vermont Ave",
        coordinates: { latitude: 34.0285821, longitude: -118.2756172 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "permit", data: "Ventilation install", detail: "", date: "Dec 2025" },
        constructionCost: "$85K",
      },
      // 3. Instagram
      {
        id: "cajun",
        name: "Cajun's Famous",
        concept: "Southern Fried Chicken",
        neighborhood: "Crenshaw",
        address: "3842 Crenshaw Blvd",
        coordinates: { latitude: 34.0194219067069, longitude: -118.34633572390098 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "3 days ago" },
        handle: "cajunschickenla",
        postText: "Grand opening this weekend!",
        likes: 342,
        comments: 28,
      },
      // 4. SOS
      {
        id: "shokudo",
        name: "Shokudo",
        concept: "Japanese Comfort Food",
        neighborhood: "Westchester",
        address: "8740 Lincoln Blvd",
        coordinates: { latitude: 33.9594747, longitude: -118.3945022 },
        primarySignal: { type: "sos", data: "New corporation registered", detail: "", date: "Filed Oct 2025" },
        entityName: "JK Food Inc.",
      },
      // 5. Health
      {
        id: "hollywood-thai",
        name: "Siam Sunset",
        concept: "Upscale Thai",
        neighborhood: "Hollywood",
        address: "6541 Hollywood Blvd",
        coordinates: { latitude: 34.1016, longitude: -118.3291 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "health", data: "Passed", detail: "A", date: "Inspected Dec 2025" },
      },
      // 6. Permit
      {
        id: "harvest-bar",
        name: "Harvest Bar",
        concept: "Natural Wine Bar",
        neighborhood: "Sherman Oaks",
        address: "14622 Ventura Blvd",
        coordinates: { latitude: 34.15272, longitude: -118.46063 },
        openingDate: "Opening Apr 2026",
        primarySignal: { type: "permit", data: "Certificate of occupancy", detail: "", date: "Dec 2025" },
        constructionCost: "$220K",
      },
      // 7. ABC
      {
        id: "weho-brunch",
        name: "The Morning After",
        concept: "Brunch & Cocktails",
        neighborhood: "West Hollywood",
        address: "8424 Santa Monica Blvd",
        coordinates: { latitude: 34.0906, longitude: -118.3696 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Dec 2025" },
      },
      // 8. Instagram
      {
        id: "sogo",
        name: "Sogo",
        concept: "Contemporary Japanese",
        neighborhood: "Highland Park",
        address: "5114 N Figueroa St",
        coordinates: { latitude: 34.1198, longitude: -118.1969 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "1 day ago" },
        handle: "sogohighlandpark",
        postText: "Reservations now open!",
        likes: 156,
        comments: 18,
      },
      // 9. SOS
      {
        id: "los-feliz-cafe",
        name: "Morning Glory",
        concept: "All-Day Cafe",
        neighborhood: "Los Feliz",
        address: "2138 Hillhurst Ave",
        coordinates: { latitude: 34.1066, longitude: -118.2881 },
        primarySignal: { type: "sos", data: "New LLC registered", detail: "", date: "Filed Nov 2025" },
        entityName: "Morning Glory Cafe LLC",
      },
      // 10. Permit
      {
        id: "dtla-ramen",
        name: "Hakata Underground",
        concept: "Tonkotsu Ramen",
        neighborhood: "Downtown LA",
        address: "412 S Main St",
        coordinates: { latitude: 34.0488, longitude: -118.2518 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Restaurant build-out", detail: "", date: "Nov 2025" },
        constructionCost: "$180K",
      },
      // 11. Yelp
      {
        id: "venice-vegan",
        name: "Plant Society",
        concept: "Vegan Fine Dining",
        neighborhood: "Venice",
        address: "1025 Abbot Kinney Blvd",
        coordinates: { latitude: 33.9918, longitude: -118.4665 },
        primarySignal: { type: "yelp", data: "", detail: "", date: "Listed Dec 2025" },
      },
      // 12. ABC
      {
        id: "sm-brewery",
        name: "Coastal Brewing Co",
        concept: "Brewery & Restaurant",
        neighborhood: "Santa Monica",
        address: "2847 Ocean Ave",
        coordinates: { latitude: 34.0195, longitude: -118.4912 },
        openingDate: "Opening Apr 2026",
        primarySignal: { type: "abc", data: "Type 23 approved", detail: "Small Beer Manufacturer", date: "Oct 2025" },
      },
      // 13. Permit
      {
        id: "silverlake-wine",
        name: "Sunset & Vine",
        concept: "Natural Wine Bar",
        neighborhood: "Silver Lake",
        address: "2901 Sunset Blvd",
        coordinates: { latitude: 34.0873, longitude: -118.2756 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Change of use permit", detail: "", date: "Sep 2025" },
        constructionCost: "$220K",
      },
      // 14. Instagram
      {
        id: "echo-park-tacos",
        name: "Mariscos del Valle",
        concept: "Baja-Style Seafood",
        neighborhood: "Echo Park",
        address: "1526 Sunset Blvd",
        coordinates: { latitude: 34.0779, longitude: -118.2606 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "2 days ago" },
        handle: "mariscosdv_la",
        postText: "Fresh aguachile daily!",
        likes: 203,
        comments: 24,
      },
      // 15. SOS
      {
        id: "ktown-bbq",
        name: "Seoul Fire BBQ",
        concept: "Korean BBQ",
        neighborhood: "Koreatown",
        address: "3845 Wilshire Blvd",
        coordinates: { latitude: 34.0617, longitude: -118.3089 },
        primarySignal: { type: "sos", data: "New corporation registered", detail: "", date: "Filed Nov 2025" },
        entityName: "Seoul Fire Inc.",
      },
      // 16. Permit
      {
        id: "beverly-hills-italian",
        name: "Trattoria Bella",
        concept: "Northern Italian",
        neighborhood: "Beverly Hills",
        address: "345 N Canon Dr",
        coordinates: { latitude: 34.0696, longitude: -118.3998 },
        openingDate: "Opening May 2026",
        primarySignal: { type: "permit", data: "Tenant improvement", detail: "", date: "Oct 2025" },
        constructionCost: "$450K",
      },
      // 17. Health
      {
        id: "pasadena-dim-sum",
        name: "Golden Dragon Palace",
        concept: "Dim Sum & Cantonese",
        neighborhood: "Pasadena",
        address: "78 W Colorado Blvd",
        coordinates: { latitude: 34.1456, longitude: -118.1489 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "health", data: "Scheduled", detail: "", date: "Pre-opening Jan 2026" },
      },
      // 18. Permit (cycles back to ABC, so no conflict)
      {
        id: "culver-city-mexican",
        name: "Oaxaca Moon",
        concept: "Modern Oaxacan",
        neighborhood: "Culver City",
        address: "9543 Culver Blvd",
        coordinates: { latitude: 34.0211, longitude: -118.3965 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Kitchen exhaust install", detail: "", date: "Nov 2025" },
        constructionCost: "$95K",
      },
    ],
    []
  );

  // Cycle through restaurants
  useEffect(() => {
    setShowCard(true);
    const hideTimer = setTimeout(() => setShowCard(false), 4000);
    const nextTimer = setTimeout(
      () => setActiveIndex((prev) => (prev + 1) % restaurants.length),
      4500
    );

    return () => {
      clearTimeout(hideTimer);
      clearTimeout(nextTimer);
    };
  }, [activeIndex, restaurants.length]);

  const activeRestaurant = restaurants[activeIndex];

  // Pan map to active restaurant
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;

    const map = mapRef.current.getMap();
    map.easeTo({
      center: [
        activeRestaurant.coordinates.longitude,
        activeRestaurant.coordinates.latitude,
      ],
      zoom: isMobile ? 10.5 : 11.5,
      duration: 1500,
      easing: (t) => t * (2 - t), // ease-out
    });
  }, [activeIndex, activeRestaurant, mapLoaded, isMobile]);

  // Map load timeout
  useEffect(() => {
    if (!token || mapLoaded) return;
    const timeout = window.setTimeout(() => {
      setMapError((prev) =>
        prev || "Map is taking longer than expected to load. Please wait or refresh the page."
      );
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [token, mapLoaded]);

  if (!token) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-3xl border border-black/10 bg-white text-black">
        <div className="max-w-xl text-center">
          <p className="text-lg font-semibold">
            Add your Mapbox token to render the map.
          </p>
          <p className="mt-2 text-sm text-black/70">
            Set NEXT_PUBLIC_MAPBOX_TOKEN in .env.local and restart the dev
            server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate w-full overflow-hidden sm:rounded-[28px] border border-slate-200 bg-white shadow-xl shadow-black/5 select-none aspect-[1.8/1] sm:h-[600px] sm:aspect-auto">
      <div className="absolute inset-x-0 top-0 -bottom-8">
        <Map
          ref={mapRef}
          mapboxAccessToken={token}
          initialViewState={{
            longitude: LA_COORDS.longitude,
            latitude: LA_COORDS.latitude,
            pitch: 55,
            bearing: 0,
          }}
          zoom={isMobile ? 9.5 : 10.5}
          style={{ width: "100%", height: "100%", cursor: "default" }}
          mapStyle="mapbox://styles/mapbox/streets-v12"
          interactive={false}
          scrollZoom={false}
          dragPan={false}
          dragRotate={false}
          doubleClickZoom={false}
          touchZoomRotate={false}
          touchPitch={false}
          onLoad={(event) => {
            const map = event.target;
            setMapLoaded(true);
            setMapError(null);
            // Force resize and recenter to handle larger container dimensions
            setTimeout(() => {
              map.resize();
              map.jumpTo({
                center: [LA_COORDS.longitude, LA_COORDS.latitude],
                zoom: isMobile ? 9.5 : 10.5,
                pitch: 55,
                bearing: 0,
              });
            }, 100);
            map.once("styledata", () => {
              add3DBuildings(map);
              const style = map.getStyle();
              if (style && Array.isArray(style.layers)) {
                style.layers.forEach((layer: AnyLayer) => {
                  if (layer.type === "symbol") {
                    if (map.getLayer(layer.id)) {
                      map.removeLayer(layer.id);
                    }
                  }
                });
              }
            });
          }}
          onError={(event) => {
            setMapError(
              event?.error?.message || "Map failed to load. Check Mapbox token."
            );
          }}
        >
          {/* All marker pins always visible */}
          {restaurants.map((restaurant) => (
            <Marker
              key={`marker-${restaurant.id}`}
              longitude={restaurant.coordinates.longitude}
              latitude={restaurant.coordinates.latitude}
              anchor="center"
            >
              <MapMarkerPin
                signalType={restaurant.primarySignal.type}
                isActive={restaurant.id === activeRestaurant.id}
              />
            </Marker>
          ))}

          {/* Active restaurant popup card */}
          <AnimatePresence mode="wait">
            {showCard && activeRestaurant ? (
              <Marker
                key={`card-${activeRestaurant.id}`}
                longitude={activeRestaurant.coordinates.longitude}
                latitude={activeRestaurant.coordinates.latitude}
                anchor="bottom"
              >
                <div className="translate-y-[-20px] pointer-events-none cursor-default">
                  <MapSignalCard restaurant={activeRestaurant} />
                </div>
              </Marker>
            ) : null}
          </AnimatePresence>
        </Map>
      </div>

      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-slate-600">
          Loading map...
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/85 text-sm text-red-600 px-6 text-center">
          {mapError}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-white/70" />
      <style>{`
        .mapboxgl-canvas-container, .mapboxgl-canvas-container * {
          cursor: default !important;
        }
      `}</style>
    </div>
  );
}

export default HeroMap;
