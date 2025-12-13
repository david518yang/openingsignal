"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, { MapRef, Marker } from "react-map-gl/mapbox";
import mapboxgl from "mapbox-gl";
import { AnimatePresence } from "framer-motion";
import LeadCard, { Lead } from "./LeadCard";
import "mapbox-gl/dist/mapbox-gl.css";

type LeadPin = Lead & {
  id: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
};

// Slightly farther west so the hero view frames Westside pins better.
const LA_COORDS = { latitude: 34.08, longitude: -118.33 };

function add3DBuildings(map: mapboxgl.Map) {
  const layers = map.getStyle().layers;
  const labelLayerId = layers?.find(
    (layer) => layer.type === "symbol" && (layer.layout as any)?.["text-field"]
  )?.id;

  if (map.getLayer("opening-signal-3d")) return;

  map.addLayer(
    {
      id: "opening-signal-3d",
      source: "composite",
      "source-layer": "building",
      filter: ["==", "extrude", "true"],
      type: "fill-extrusion",
      minzoom: 12,
      paint: {
        "fill-extrusion-color": "#cbd5e1",
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "min_height"],
        "fill-extrusion-opacity": 0.9,
      },
    },
    labelLayerId
  );
}

export function HeroMap() {
  const mapRef = useRef<MapRef | null>(null);
  const [activeLeadIndex, setActiveLeadIndex] = useState(0);
  const [showCard, setShowCard] = useState(true);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  const leads = useMemo<LeadPin[]>(
    () => [
      {
        id: "yunomi",
        title: "Yunomi Handroll",
        status: "Sushi bar opening in Feb 2026",
        area: "Atwater Village",
        signal: "Alcohol license pending",
        signalTone: "warn",
        coordinates: { latitude: 34.11823, longitude: -118.26027 },
      },
      {
        id: "cajun",
        title: "Cajun's Famous Fried Chicken",
        status: "Last health inspection 5d ago",
        area: "Crenshaw",
        signal: "Grand opening announced on Instagram",
        signalTone: "good",
        coordinates: {
          latitude: 34.0194219067069,
          longitude: -118.34633572390098,
        },
      },
      {
        id: "shokudo",
        title: "Shokudo",
        status: "Business entity: JK Food Inc.",
        area: "Westchester",
        signal: "No alcohol license",
        signalTone: "bad",
        coordinates: { latitude: 33.9594747, longitude: -118.3945022 },
      },
      {
        id: "egg tuck",
        title: "Egg Tuck",
        status: "Breakfast spot opening in Jan. 2026",
        area: "University Park",
        signal: "Ventilation construction completed 3d ago",
        signalTone: "good",
        coordinates: { latitude: 34.0285821, longitude: -118.2756172 },
      },
      {
        id: "sogo",
        title: "Sogo",
        status: "Casual yet refined neighborhood spot",
        area: "Highland Park",
        signal: "Website launched 1d ago",
        signalTone: "good",
        coordinates: { latitude: 34.1198, longitude: -118.1969 },
      },
      {
        id: "harvest bar",
        title: "Harvest Bar",
        status: "Wine bar opening in April 2026",
        area: "Sherman Oaks",
        signal: "Certificate of occupancy issued 2w ago",
        signalTone: "good",
        coordinates: { latitude: 34.15272, longitude: -118.46063 },
      },
    ],
    []
  );

  useEffect(() => {
    setShowCard(true);
    const hideTimer = setTimeout(() => setShowCard(false), 7000);
    const nextTimer = setTimeout(
      () => setActiveLeadIndex((prev) => (prev + 1) % leads.length),
      4000
    );

    return () => {
      clearTimeout(hideTimer);
      clearTimeout(nextTimer);
    };
  }, [activeLeadIndex, leads.length]);

  const activeLead = leads[activeLeadIndex];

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
    <div className="relative isolate h-[400px] w-full overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-xl shadow-black/5">
      <div className="absolute inset-0">
        <div className="pointer-events-none h-full w-full touch-none">
          <Map
            ref={mapRef}
            reuseMaps
            initialViewState={{
              latitude: LA_COORDS.latitude,
              longitude: LA_COORDS.longitude,
              zoom: 10.2,
              pitch: 60,
              bearing: 0,
            }}
            mapStyle="mapbox://styles/mapbox/streets-v12"
            mapboxAccessToken={token}
            projection="globe"
            style={{ width: "100%", height: "100%" }}
            scrollZoom={false}
            doubleClickZoom={false}
            dragPan={false}
            touchZoomRotate={false}
            keyboard={false}
            interactive={false}
            onLoad={(event) => {
              const map = event.target;
              add3DBuildings(map);
              map.getStyle().layers?.forEach((layer) => {
                if (layer.type === "symbol" && map.getLayer(layer.id)) {
                  map.removeLayer(layer.id);
                }
              });
            }}
          >
            <AnimatePresence mode="wait">
              {showCard && activeLead ? (
                <Marker
                  key={activeLead.id}
                  longitude={activeLead.coordinates.longitude}
                  latitude={activeLead.coordinates.latitude}
                  anchor="bottom"
                >
                  <div className="translate-y-[-12px]">
                    <LeadCard key={activeLead.id} lead={activeLead} />
                  </div>
                </Marker>
              ) : null}
            </AnimatePresence>
          </Map>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-white/70" />
    </div>
  );
}

export default HeroMap;
