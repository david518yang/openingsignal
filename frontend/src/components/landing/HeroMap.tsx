"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Layer,
  MapRef,
  Marker,
  Source,
  type LayerProps,
} from "react-map-gl/mapbox";
import { AnimatePresence } from "framer-motion";
import { MapLeadCard, LeadCard, LeadStatus } from "./MapSignalCard";
import { MapMarkerPin } from "./MapMarkerPin";
import { useMobile } from "@/hooks/useMobile";
import type { AnyLayer } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { showcaseLeads } from "./showcaseLeads";

type HeroMapProps = {
  onReady?: () => void;
  variant?: "preview" | "background";
};

type MarkerLead = Pick<LeadCard, "id" | "status" | "coordinates">;

const BACKGROUND_MARKER_SOURCE_ID = "opening-signal-density-markers";

const backgroundMarkerLayer: LayerProps = {
  id: "opening-signal-density-dots",
  type: "circle",
  paint: {
    "circle-color": [
      "match",
      ["get", "status"],
      "newly_opened",
      "#22c55e",
      "opening_soon",
      "#f59e0b",
      "in_planning",
      "#3b82f6",
      "#64748b",
    ],
    "circle-opacity": 0.9,
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 2.4, 10, 3.8],
    "circle-stroke-color": "#fffdf8",
    "circle-stroke-opacity": 0.92,
    "circle-stroke-width": 1.5,
  },
};

function M(
  id: string,
  status: LeadStatus,
  latitude: number,
  longitude: number,
): MarkerLead {
  return { id, status, coordinates: { latitude, longitude } };
}

const backgroundMarkers: MarkerLead[] = [
  M("slice-house", "newly_opened", 34.275, -118.5634),
  M("golden-chopstix", "newly_opened", 33.9163, -117.5901),
  M("mi-alma", "newly_opened", 34.0311, -118.266),
  M("raising-canes", "newly_opened", 34.1017, -118.3416),
  M("myx-brew", "newly_opened", 34.1014, -118.3264),
  M("smash-bunz", "newly_opened", 34.1957, -118.536),
  M("burts-burgers", "newly_opened", 33.6583, -118.0009),
  M("pho-n-mor", "newly_opened", 34.114, -117.8394),
  M("toastique", "newly_opened", 34.0423, -118.2596),
  M("marias-503", "newly_opened", 34.1792, -118.4047),
  M("lytebite", "newly_opened", 34.1151, -117.8291),
  M("gancias-craft", "newly_opened", 34.0813, -118.1623),
  M("silvias-pupuseria", "newly_opened", 33.9932, -118.265),
  M("orchid-kitchen", "newly_opened", 34.0688, -118.2988),
  M("aracely-bakery", "newly_opened", 34.009, -118.2739),
  M("kings-donuts", "newly_opened", 34.0538, -117.9542),
  M("roslyns-kitchen", "newly_opened", 34.0084, -118.3301),
  M("monster-burger", "newly_opened", 33.9568, -118.2919),
  M("baja-tacos", "newly_opened", 34.0703, -118.2917),
  M("graze-craze", "newly_opened", 32.7674, -117.1951),
  M("makanai", "newly_opened", 34.2012, -118.5836),
  M("la-antorcha", "newly_opened", 33.994, -118.2741),
  M("on-and-on", "newly_opened", 34.058, -117.9357),
  M("el-toro-birria", "newly_opened", 34.465, -118.4815),
  M("read-the-room", "opening_soon", 33.9586, -118.394),
  M("dough-bros", "opening_soon", 33.9084, -117.5614),
  M("ecuador-sabor", "opening_soon", 34.228, -118.5599),
  M("huh-daegam", "opening_soon", 33.8814, -118.0825),
  M("euphoria-cocina", "opening_soon", 34.2232, -118.5026),
  M("al-natural", "opening_soon", 34.0419, -118.2564),
  M("ember-grill", "opening_soon", 34.1508, -118.4489),
  M("dim-sum-co", "opening_soon", 34.0961, -118.1058),
  M("fogo-verde", "opening_soon", 34.0038, -118.429),
  M("boulangerie-west", "opening_soon", 34.0594, -118.4726),
  M("szechuan-fire", "opening_soon", 34.0953, -118.127),
  M("hana-izakaya", "opening_soon", 33.8358, -118.3406),
  M("verde-taqueria", "opening_soon", 34.1182, -118.2603),
  M("coastal-poke", "opening_soon", 33.8847, -118.4109),
  M("tabla-pasadena", "opening_soon", 34.1478, -118.1445),
  M("smoked-oak", "opening_soon", 34.1808, -118.309),
  M("levant-kitchen", "opening_soon", 34.1017, -118.2892),
  M("grillers-den", "opening_soon", 34.187, -118.3813),
  M("brooklyn-slice", "opening_soon", 34.1684, -118.6059),
  M("roots-bowls", "opening_soon", 33.9192, -118.4165),
  M("mariscos-bahia", "opening_soon", 33.7701, -118.1937),
  M("cha-yen-thai", "opening_soon", 34.1019, -118.304),
  M("petite-chou", "opening_soon", 34.036, -118.5264),
  M("old-vine", "opening_soon", 34.156, -118.155),
  M("dak-galbi", "opening_soon", 34.058, -118.298),
  M("calabria-pizza", "opening_soon", 34.2284, -118.5368),
  M("cloud-nine-tea", "opening_soon", 33.9762, -117.9054),
  M("terreno", "in_planning", 34.0402, -118.2351),
  M("cafe-verdant", "in_planning", 34.0211, -118.3965),
  M("moonstone-bar", "in_planning", 34.1389, -118.2145),
  M("pearl-oyster", "in_planning", 33.953, -118.443),
  M("sunflower-vegan", "in_planning", 34.1525, -118.2351),
  M("tulum-cantina", "in_planning", 34.088, -118.2275),
  M("umi-sushi-lab", "in_planning", 34.0329, -118.439),
  M("crisp-rotisserie", "in_planning", 34.1592, -118.5015),
  M("han-oak-la", "in_planning", 34.1195, -118.2328),
  M("fuego-negro", "in_planning", 34.0475, -118.2782),
  M("petal-bakery", "in_planning", 34.1442, -117.999),
  M("baja-fish-co", "in_planning", 33.8622, -118.3995),
  M("dosa-republic", "in_planning", 34.1306, -118.0365),
  M("paloma-cafe", "in_planning", 34.0745, -118.1835),
  M("aegean-table", "in_planning", 34.1731, -118.5537),
  M("curry-leaf", "in_planning", 34.1395, -117.9773),
  M("miso-morning", "in_planning", 34.084, -118.275),
  M("fig-honey", "in_planning", 34.048, -118.249),
  M("orchid-thai", "in_planning", 34.1156, -118.1504),
  M("casa-del-mar", "in_planning", 33.9617, -118.3531),
  M("jade-dumpling", "in_planning", 34.1073, -118.0579),
  M("rooftop-greens", "in_planning", 34.052, -118.243),
  M("bakers-bench", "in_planning", 34.2328, -118.2359),
  M("red-pepper-bbq", "in_planning", 33.8894, -118.309),
  M("basil-bloom", "in_planning", 34.107, -118.284),
  M("anaheim-noodle-house", "opening_soon", 33.8353, -117.9145),
  M("fullerton-deli", "in_planning", 33.8704, -117.9242),
  M("orange-market-cafe", "opening_soon", 33.7879, -117.8531),
  M("santa-ana-taqueria", "newly_opened", 33.7455, -117.8677),
  M("costa-mesa-osteria", "opening_soon", 33.6411, -117.9187),
  M("newport-harbor-grill", "in_planning", 33.6189, -117.9298),
  M("irvine-hotpot", "opening_soon", 33.6846, -117.8265),
  M("tustin-bakery", "newly_opened", 33.7459, -117.8262),
  M("garden-grove-pho", "opening_soon", 33.7743, -117.9378),
  M("westminster-banh-mi", "in_planning", 33.7513, -117.9939),
  M("huntington-ramen", "opening_soon", 33.6595, -117.9988),
  M("fountain-valley-bowls", "newly_opened", 33.709, -117.9537),
  M("lake-forest-cantina", "opening_soon", 33.6469, -117.6892),
  M("mission-viejo-cafe", "in_planning", 33.6001, -117.672),
  M("laguna-niguel-izakaya", "opening_soon", 33.5225, -117.7076),
  M("laguna-beach-pasta", "newly_opened", 33.5427, -117.7854),
  M("danapoint-seafood", "opening_soon", 33.4672, -117.6981),
  M("yorba-linda-pizza", "in_planning", 33.8886, -117.8131),
  M("brea-smokehouse", "opening_soon", 33.9167, -117.9001),
  M("buena-park-chicken", "newly_opened", 33.8675, -117.9981),
  M("seal-beach-sushi", "in_planning", 33.7414, -118.1048),
  M("aliso-viejo-gelato", "opening_soon", 33.5677, -117.7256),
  M("san-diego-gaslamp-kitchen", "opening_soon", 32.7118, -117.1601),
  M("little-italy-panino", "in_planning", 32.7246, -117.1682),
  M("north-park-tacos", "opening_soon", 32.7479, -117.1299),
  M("convoy-hot-chicken", "newly_opened", 32.8257, -117.1547),
  M("la-jolla-cafe", "opening_soon", 32.8328, -117.2713),
  M("pacific-beach-wraps", "in_planning", 32.7978, -117.2403),
  M("mission-valley-grill", "opening_soon", 32.771, -117.1514),
  M("coronado-bistro", "newly_opened", 32.6859, -117.1831),
  M("chula-vista-birria", "opening_soon", 32.6401, -117.0842),
  M("national-city-filipino", "in_planning", 32.6781, -117.0992),
  M("del-mar-wine-bar", "opening_soon", 32.9595, -117.2653),
  M("encinitas-juice", "newly_opened", 33.0369, -117.292),
  M("carlsbad-poke", "opening_soon", 33.1581, -117.3506),
  M("oceanside-brew-kitchen", "in_planning", 33.1959, -117.3795),
  M("vista-taqueria", "opening_soon", 33.2009, -117.2425),
  M("san-marcos-curry", "newly_opened", 33.1434, -117.1661),
  M("escondido-bbq", "opening_soon", 33.1192, -117.0864),
  M("poway-noodle-bar", "in_planning", 32.9628, -117.0359),
  M("santee-smashburger", "opening_soon", 32.8384, -116.9739),
  M("rancho-cucamonga-ramen", "opening_soon", 34.1064, -117.5931),
  M("ontario-steakhouse", "in_planning", 34.0633, -117.6509),
  M("fontana-bakery", "opening_soon", 34.0922, -117.435),
  M("san-bernardino-cafe", "newly_opened", 34.1083, -117.2898),
  M("redlands-wine-kitchen", "opening_soon", 34.0556, -117.1825),
  M("rialto-tacos", "in_planning", 34.1064, -117.3703),
  M("upland-brunch", "opening_soon", 34.0975, -117.6484),
  M("chino-hills-sushi", "newly_opened", 33.9898, -117.7326),
  M("montclair-hotpot", "opening_soon", 34.0775, -117.6898),
  M("chino-pizza", "in_planning", 34.0122, -117.6889),
  M("loma-linda-vegan", "opening_soon", 34.0483, -117.2612),
  M("colton-grill", "newly_opened", 34.0739, -117.3137),
  M("highland-taqueria", "opening_soon", 34.1283, -117.2086),
  M("yucaipa-breakfast", "in_planning", 34.0336, -117.0431),
  M("victorville-burger", "opening_soon", 34.5361, -117.2912),
  M("hesperia-cafe", "newly_opened", 34.4264, -117.3009),
  M("apple-valley-bowls", "in_planning", 34.5008, -117.1859),
];

const staticPreviewMarkers = [
  { left: "18%", top: "24%", color: "#10B981" },
  { left: "28%", top: "42%", color: "#f59e0b" },
  { left: "39%", top: "31%", color: "#3b82f6" },
  { left: "47%", top: "56%", color: "#10B981" },
  { left: "58%", top: "37%", color: "#f59e0b" },
  { left: "68%", top: "51%", color: "#10B981" },
  { left: "77%", top: "29%", color: "#3b82f6" },
  { left: "84%", top: "63%", color: "#10B981" },
];

function StaticHeroMapPreview({
  variant = "preview",
}: {
  variant?: HeroMapProps["variant"];
}) {
  const isBackground = variant === "background";

  return (
    <div
      className={`relative isolate w-full select-none overflow-hidden bg-[#eef3ed] ${
        isBackground
          ? "h-full min-h-full rounded-none shadow-none"
          : "aspect-[1.05/1] rounded-[1.65rem] shadow-[0_18px_50px_rgba(36,42,38,0.08)] sm:aspect-[1.4/1] md:h-[480px] md:aspect-auto lg:h-[600px]"
      }`}
    >
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.12)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.12)_1px,transparent_1px)] bg-[size:84px_84px]" />
      <div className="absolute left-[-8%] top-[18%] h-16 w-[116%] rotate-[-8deg] rounded-full border-y border-[#cfdacb] bg-[#fffdf8]/42" />
      <div className="absolute left-[8%] top-[58%] h-12 w-[92%] rotate-[5deg] rounded-full border-y border-[#cfdacb] bg-[#fffdf8]/38" />
      <div className="absolute left-[43%] top-[-10%] h-[122%] w-14 rotate-[16deg] rounded-full border-x border-[#cfdacb] bg-[#fffdf8]/36" />
      {staticPreviewMarkers.map((marker, index) => (
        <div
          key={`${marker.left}-${marker.top}`}
          className="absolute h-3.5 w-3.5 rounded-full border-2 border-[#fffdf8] shadow-[0_8px_18px_rgba(36,42,38,0.18)]"
          style={{
            backgroundColor: marker.color,
            left: marker.left,
            top: marker.top,
          }}
        >
          {index === 3 ? (
            <span className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#10B981]/35" />
          ) : null}
        </div>
      ))}
      <div className="absolute left-5 top-5 rounded-[0.9rem] border border-[#d9e2d6] bg-[#fffdf8]/88 px-3 py-2 text-xs font-semibold text-[#354238] shadow-[0_12px_28px_rgba(36,42,38,0.08)] sm:left-7 sm:top-7">
        RestaurantMap
      </div>
      <div className="absolute bottom-6 right-6 w-[17rem] rounded-[1rem] border border-[#d9e2d6] bg-[#fffdf8]/92 p-3 shadow-[0_18px_42px_rgba(36,42,38,0.14)] sm:bottom-8 sm:right-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#17211c]">Alma Cocina</p>
            <p className="mt-1 text-xs leading-5 text-[#667067]">
              Opening soon with owner contact and permit evidence.
            </p>
          </div>
          <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#10B981]" />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#fffdf8]/15 via-transparent to-[#fffdf8]/50" />
    </div>
  );
}

export function HeroMap({ onReady, variant = "preview" }: HeroMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCard, setShowCard] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const { isMobile } = useMobile();
  const baseZoom = isMobile ? 8.8 : 9.1;
  const focusZoom = isMobile ? 9.1 : 9.45;
  const isBackground = variant === "background";
  // Pushes the focused lead below the hero card so its signal card lands in
  // the clear lower band. The phone value was tuned for the old ~424px hero
  // container; the frame is taller now, so the card needs to sit lower.
  const mapTargetOffset = useMemo<[number, number]>(
    () => (isBackground ? [0, isMobile ? 360 : 430] : [0, 0]),
    [isBackground, isMobile],
  );

  useEffect(() => {
    if (!token) onReady?.();
  }, [token, onReady]);

  const leads = useMemo<LeadCard[]>(
    () =>
      showcaseLeads.map(
        (lead): LeadCard => ({
          id: lead.id,
          restaurantName: lead.shortName,
          ownerName: lead.contactName,
          ownerPhone: lead.mapPhone,
          neighborhood: lead.neighborhood,
          status: lead.status,
          sources: lead.sources,
          estimatedOpening: lead.openingWindow,
          coordinates: lead.coordinates,
        }),
      ),
    [],
  );

  const activeLead = leads[activeIndex] ?? leads[0];
  const backgroundMarkerSource = useMemo(
    () => ({
      features: backgroundMarkers.map((lead) => ({
        geometry: {
          coordinates: [
            lead.coordinates.longitude,
            lead.coordinates.latitude,
          ] as [number, number],
          type: "Point" as const,
        },
        properties: {
          status: lead.status,
        },
        type: "Feature" as const,
      })),
      type: "FeatureCollection" as const,
    }),
    [],
  );

  useEffect(() => {
    if (!leads.length) return;
    setShowCard(true);
    const nextTimer = window.setTimeout(
      () => setActiveIndex((prev) => (prev + 1) % leads.length),
      4500,
    );
    return () => {
      window.clearTimeout(nextTimer);
    };
  }, [activeIndex, leads.length]);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !activeLead) return;
    mapRef.current.getMap().easeTo({
      center: [
        activeLead.coordinates.longitude,
        activeLead.coordinates.latitude,
      ],
      offset: mapTargetOffset,
      zoom: focusZoom,
      duration: 1500,
      easing: (t) => t * (2 - t),
    });
  }, [activeIndex, activeLead, focusZoom, mapLoaded, mapTargetOffset]);

  useEffect(() => {
    if (!token || mapLoaded) return;
    const timeout = window.setTimeout(() => {
      setMapError(
        (prev) =>
          prev ||
          "Map is taking longer than expected to load. Please wait or refresh the page.",
      );
      onReady?.();
    }, 3500);
    return () => window.clearTimeout(timeout);
  }, [token, mapLoaded, onReady]);

  if (!token) {
    return <StaticHeroMapPreview variant={variant} />;
  }

  if (!activeLead) return null;

  return (
    <div
      className={`relative isolate w-full select-none overflow-hidden bg-[#fffdf8] ${
        isBackground
          ? "h-full min-h-full rounded-none shadow-none"
          : "aspect-[1.05/1] rounded-[1.65rem] shadow-[0_18px_50px_rgba(36,42,38,0.08)] sm:aspect-[1.4/1] md:h-[480px] md:aspect-auto lg:h-[600px]"
      }`}
    >
      <div className="absolute inset-x-0 top-0 -bottom-8">
        <Map
          ref={mapRef}
          mapboxAccessToken={token}
          initialViewState={{
            longitude: activeLead.coordinates.longitude,
            latitude: activeLead.coordinates.latitude,
            pitch: 55,
            bearing: 0,
          }}
          zoom={baseZoom}
          style={{ width: "100%", height: "100%", cursor: "default" }}
          mapStyle="mapbox://styles/mapbox/streets-v11"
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
            onReady?.();
            window.setTimeout(() => {
              map.resize();
              map.jumpTo({
                center: [
                  activeLead.coordinates.longitude,
                  activeLead.coordinates.latitude,
                ],
                zoom: baseZoom,
                pitch: 55,
                bearing: 0,
              });
            }, 100);
            map.once("styledata", () => {
              const style = map.getStyle();
              if (style && style.layers) {
                style.layers.forEach((layer: AnyLayer) => {
                  if (layer.type === "symbol" && map.getLayer(layer.id)) {
                    map.removeLayer(layer.id);
                  }
                });
              }
            });
          }}
          onError={(event) => {
            setMapError(
              event?.error?.message ||
                "Map failed to load. Check Mapbox token.",
            );
            onReady?.();
          }}
        >
          <Source
            data={backgroundMarkerSource}
            id={BACKGROUND_MARKER_SOURCE_ID}
            type="geojson"
          >
            <Layer {...backgroundMarkerLayer} />
          </Source>
          {leads
            .filter((lead) => lead.id !== activeLead.id)
            .map((lead) => (
              <Marker
                key={`marker-${lead.id}`}
                longitude={lead.coordinates.longitude}
                latitude={lead.coordinates.latitude}
                anchor="center"
              >
                <MapMarkerPin status={lead.status} isActive={false} />
              </Marker>
            ))}
          <AnimatePresence mode="wait">
            {showCard ? (
              <Marker
                key={`card-${activeLead.id}`}
                longitude={activeLead.coordinates.longitude}
                latitude={activeLead.coordinates.latitude}
                anchor="bottom"
              >
                <div className="pointer-events-none translate-y-[-20px] cursor-default">
                  <MapLeadCard lead={activeLead} />
                </div>
              </Marker>
            ) : null}
          </AnimatePresence>
          <Marker
            key={`active-marker-${activeLead.id}`}
            longitude={activeLead.coordinates.longitude}
            latitude={activeLead.coordinates.latitude}
            anchor="center"
          >
            <MapMarkerPin status={activeLead.status} isActive />
          </Marker>
        </Map>
      </div>

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#fffdf8]/85 px-6 text-center text-sm text-[#b0473d]">
          {mapError}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#fffdf8]/12 via-transparent to-[#fffdf8]/24" />
      <style>{`.mapboxgl-canvas-container, .mapboxgl-canvas-container * { cursor: default !important; }`}</style>
    </div>
  );
}

export default HeroMap;
