"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, { MapRef, Marker } from "react-map-gl/mapbox";
import { AnimatePresence } from "framer-motion";
import { MapLeadCard, LeadCard } from "./MapSignalCard";
import { MapMarkerPin } from "./MapMarkerPin";
import { useMobile } from "@/hooks/useMobile";
import type { AnyLayer, Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

const LA_COORDS = { latitude: 34.05, longitude: -118.35 };

function add3DBuildings(map: MapboxMap) {
  if (!map.isStyleLoaded()) return;
  const layers = map.getStyle()?.layers as AnyLayer[] | undefined;
  if (!layers) return;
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

/* ── Concise lead builder ────────────────────────────────────── */
function L(
  id: string, restaurantName: string,
  ownerName: string | null, ownerPhone: string | null,
  neighborhood: string,
  status: "newly_opened" | "opening_soon" | "in_planning",
  sources: string[], estimatedOpening: string | null,
  lat: number, lng: number,
): LeadCard {
  return { id, restaurantName, ownerName, ownerPhone, neighborhood, status, sources, estimatedOpening, coordinates: { latitude: lat, longitude: lng } };
}

export function HeroMap() {
  const mapRef = useRef<MapRef | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCard, setShowCard] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const { isMobile } = useMobile();

  /* ────────────────────────────────────────────────────────────
   *  Demo leads — source labels mirror real evidence sources:
   *  ABC License, Building Permit, Business License, CA SOS,
   *  CUB Entitlement, FBN Filing, Google Maps, Health Inspection,
   *  Instagram, Media Feed, Plan Check, Web Presence, Yelp, Website
   * ──────────────────────────────────────────────────────────── */
  const leads = useMemo<LeadCard[]>(() => [

    // ── NEWLY OPENED (green) — operational, inspections done ───
    L("slice-house", "Slice House by Tony G.", "Cindy Patai", "(818) 555-0142", "Porter Ranch", "newly_opened",
      ["ABC License", "CA SOS", "CUB Entitlement", "Google Maps", "Instagram", "Web Presence"], null, 34.2750, -118.5634),
    L("golden-chopstix", "Golden Chopstix", "Agustin Antonio", "(951) 555-0267", "Norco", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Instagram", "Yelp", "Web Presence"], null, 33.9163, -117.5901),
    L("mi-alma", "Mi Alma Cafe", "Emmanuel Dossetti", "(213) 555-0388", "South LA", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Instagram", "Web Presence"], null, 34.0311, -118.2660),
    L("raising-canes", "Raising Cane's #1139", "John Kurtz", "(323) 555-0471", "Hollywood", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Web Presence"], null, 34.1017, -118.3416),
    L("myx-brew", "MYX Brew", null, null, "East Hollywood", "newly_opened",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Web Presence", "Website"], null, 34.1014, -118.3264),
    L("smash-bunz", "Smash N' Bunz", "Naoki Shinozuka", "(818) 555-0512", "Reseda", "newly_opened",
      ["ABC License", "Business License", "CA SOS", "Google Maps"], null, 34.1957, -118.5360),
    L("burts-burgers", "Burt's Burgers", "Ryan VanTuyl", "(714) 555-0644", "Huntington Beach", "newly_opened",
      ["ABC License", "Business License", "CA SOS", "Google Maps", "Health Inspection", "Web Presence"], null, 33.6583, -118.0009),
    L("pho-n-mor", "Pho N Mor", null, null, "Glendora", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Instagram", "Yelp", "Web Presence"], null, 34.1140, -117.8394),
    L("toastique", "Toastique", "Karla Nunez", "(213) 555-0187", "Downtown LA", "newly_opened",
      ["ABC License", "Building Permit", "Business License", "CA SOS", "Google Maps", "Health Inspection"], null, 34.0423, -118.2596),
    L("marias-503", "Maria's 503 Cafe", null, null, "North Hollywood", "newly_opened",
      ["ABC License", "CA SOS", "FBN Filing", "Google Maps", "Health Inspection", "Instagram", "Web Presence"], null, 34.1792, -118.4047),
    L("lytebite", "LyteBite", "Ralph Rubio", "(626) 555-0338", "Glendora", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection"], null, 34.1151, -117.8291),
    L("gancias-craft", "Gancia's Craft Kitchen", null, null, "East LA", "newly_opened",
      ["FBN Filing", "Google Maps"], null, 34.0813, -118.1623),
    L("silvias-pupuseria", "Silvia's Pupuseria", "Patricia Alonso", "(323) 555-0558", "South LA", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection"], null, 33.9932, -118.2650),
    L("orchid-kitchen", "Orchid Kitchen", "Jungmin Oh", "(213) 555-0290", "Koreatown", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Web Presence", "Website"], null, 34.0688, -118.2988),
    L("aracely-bakery", "Aracely's Bakery", null, null, "South Central", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection", "Web Presence", "Website"], null, 34.0090, -118.2739),
    L("kings-donuts", "King's Donuts & Bagel", null, null, "West Covina", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection", "Instagram", "Yelp", "Web Presence"], null, 34.0538, -117.9542),
    L("roslyns-kitchen", "Roslyn's Comfort Kitchen", "Allison LaBaud", "(323) 555-0614", "Baldwin Hills", "newly_opened",
      ["CA SOS", "Google Maps", "Web Presence"], null, 34.0084, -118.3301),
    L("monster-burger", "Monster Burger & Fryer", "Miok Yoo", "(310) 555-0437", "Inglewood", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps"], null, 33.9568, -118.2919),
    L("baja-tacos", "Baja Tacos & Burrito Factory", "Leonardo Lopez", "(213) 555-0823", "Koreatown", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection"], null, 34.0703, -118.2917),
    L("graze-craze", "Graze Craze", "James Johnson", "(619) 555-0671", "Downtown San Diego", "newly_opened",
      ["ABC License", "Business License", "CA SOS", "Google Maps", "Instagram", "Web Presence", "Website"], null, 32.7674, -117.1951),
    L("makanai", "Makanai Is Ready", "Alfonso Garcia", "(818) 555-0901", "Winnetka", "newly_opened",
      ["ABC License", "Building Permit", "Business License", "CA SOS", "Google Maps", "Health Inspection", "Instagram", "Web Presence"], null, 34.2012, -118.5836),
    L("la-antorcha", "La Antorcha Pupusería", null, null, "South LA", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps"], null, 33.9940, -118.2741),
    L("on-and-on", "On + On", "Haejin Jang", "(626) 555-0344", "West Covina", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps"], null, 34.0580, -117.9357),
    L("el-toro-birria", "El Toro Mexican & Birria", "Richard Delong", "(661) 555-0776", "Santa Clarita", "newly_opened",
      ["ABC License", "CA SOS", "Google Maps", "Health Inspection", "Web Presence"], null, 34.4650, -118.4815),

    // ── OPENING SOON (amber) — permits active, timeline visible ──
    L("read-the-room", "Read The Room", "Ayut Asapahu", "(310) 555-0319", "Playa Del Rey", "opening_soon",
      ["ABC License", "Business License", "CA SOS", "Google Maps", "Instagram", "Yelp", "Web Presence"], "Apr 2026", 33.9586, -118.3940),
    L("dough-bros", "Dough Bros Pizza & Pints", "Micah Mooney", "(951) 555-0442", "Norco", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Instagram", "Yelp", "Web Presence"], "May 2026", 33.9084, -117.5614),
    L("sobremesa", "Sobremesa Bread & Pastry", "Rami Tobiya", "(619) 555-0271", "San Diego", "opening_soon",
      ["ABC License", "Business License", "CA SOS", "Google Maps", "Health Inspection", "Web Presence"], "Jun 2026", 32.7222, -117.1087),
    L("ecuador-sabor", "Ecuador Con Sabor", "Juan Flores Jr", "(818) 555-0599", "Northridge", "opening_soon",
      ["ABC License", "Building Permit", "Business License", "CA SOS", "Google Maps", "Health Inspection"], "May 2026", 34.2280, -118.5599),
    L("huh-daegam", "Huh Daegam Restaurant", "Young Shin Park", "(562) 555-0117", "Norwalk", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Web Presence", "Website"], "Jul 2026", 33.8814, -118.0825),
    L("euphoria-cocina", "Euphoria Cocina Urbana", "Adam Rymer", "(818) 555-0832", "Northridge", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection"], "Jun 2026", 34.2232, -118.5026),
    L("al-natural", "Al Natural Juice", "Karla Nunez", "(213) 555-0463", "Downtown LA", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection"], "May 2026", 34.0419, -118.2564),
    L("ember-grill", "Ember & Char Grill", "Michael Torres", "(818) 555-0744", "Sherman Oaks", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Instagram", "Media Feed"], "Jun 2026", 34.1508, -118.4489),
    L("dim-sum-co", "Dim Sum Co.", "Helen Wong", "(626) 555-0928", "San Gabriel", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Plan Check"], "Aug 2026", 34.0961, -118.1058),
    L("fogo-verde", "Fogo Verde", "Lucas Silva", "(310) 555-0116", "Mar Vista", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Jun 2026", 34.0038, -118.4290),
    L("boulangerie-west", "Boulangerie West", "Claire Dupont", "(310) 555-0655", "Brentwood", "opening_soon",
      ["Building Permit", "CA SOS", "FBN Filing", "Google Maps"], "Jul 2026", 34.0594, -118.4726),
    L("szechuan-fire", "Szechuan Fire", "Wei Zhang", "(626) 555-0882", "Alhambra", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Health Inspection"], "May 2026", 34.0953, -118.1270),
    L("hana-izakaya", "Hana Izakaya", "Rina Sato", "(424) 555-0198", "Torrance", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps"], "Aug 2026", 33.8358, -118.3406),
    L("verde-taqueria", "Verde Taqueria", "Carlos Mendez", "(323) 555-0519", "Atwater Village", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Jun 2026", 34.1182, -118.2603),
    L("coastal-poke", "Coastal Poke House", "Kai Nakamura", "(310) 555-0368", "Manhattan Beach", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Yelp", "Web Presence"], "Jul 2026", 33.8847, -118.4109),
    L("tabla-pasadena", "Tabla", "Priya Sharma", "(626) 555-0401", "Pasadena", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "CUB Entitlement", "Google Maps", "Media Feed"], "May 2026", 34.1478, -118.1445),
    L("smoked-oak", "Smoked Oak BBQ", "Travis Webb", "(818) 555-0210", "Burbank", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Aug 2026", 34.1808, -118.3090),
    L("levant-kitchen", "Levant Kitchen", "Sami Khoury", "(323) 555-0748", "Los Feliz", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Instagram", "Media Feed", "Web Presence"], "Jun 2026", 34.1017, -118.2892),
    L("grillers-den", "The Griller's Den", "Antonio Ruiz", "(818) 555-0245", "North Hollywood", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Jun 2026", 34.1870, -118.3813),
    L("brooklyn-slice", "Brooklyn Slice Pizza", "Tony Marciano", "(818) 555-0890", "Woodland Hills", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram"], "Aug 2026", 34.1684, -118.6059),
    L("roots-bowls", "Roots & Bowls", "Jasmine Liu", "(310) 555-0161", "El Segundo", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "May 2026", 33.9192, -118.4165),
    L("mariscos-bahia", "Mariscos Bahia", "Ernesto Salinas", "(562) 555-0423", "Long Beach", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Jun 2026", 33.7701, -118.1937),
    L("cha-yen-thai", "Cha Yen Thai Eatery", "Napat Suwan", "(323) 555-0708", "Thai Town", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Health Inspection", "Yelp"], "Jul 2026", 34.1019, -118.3040),
    L("petite-chou", "Petite Chou Bakery", "Margaux Beaumont", "(424) 555-0345", "Pacific Palisades", "opening_soon",
      ["Building Permit", "CA SOS", "FBN Filing", "Google Maps"], "Aug 2026", 34.0360, -118.5264),
    L("old-vine", "Old Vine Bistro", "Thomas Keane", "(818) 555-0812", "Pasadena", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps", "Instagram", "Media Feed", "Web Presence"], "May 2026", 34.1560, -118.1550),
    L("dak-galbi", "Dak Galbi House", "Joon Park", "(213) 555-0332", "Koreatown", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Instagram", "Web Presence"], "Jun 2026", 34.0580, -118.2980),
    L("calabria-pizza", "Calabria Pizza Co.", "Luca Romano", "(818) 555-0411", "Northridge", "opening_soon",
      ["ABC License", "Building Permit", "CA SOS", "Google Maps"], "Sep 2026", 34.2284, -118.5368),
    L("cloud-nine-tea", "Cloud Nine Tea", "Iris Huang", "(626) 555-0283", "Rowland Heights", "opening_soon",
      ["Building Permit", "CA SOS", "Google Maps", "Web Presence"], "Sep 2026", 33.9762, -117.9054),

    // ── IN PLANNING (blue) — SOS filed, permits early, no inspection ──
    L("terreno", "Terreno", null, null, "Arts District", "in_planning",
      ["CA SOS", "Building Permit"], "Oct 2026", 34.0402, -118.2351),
    L("cafe-verdant", "Cafe Verdant", "Sophie Laurent", "(424) 555-0184", "Culver City", "in_planning",
      ["CA SOS", "FBN Filing", "Google Maps"], null, 34.0211, -118.3965),
    L("moonstone-bar", "Moonstone Wine Bar", null, null, "Eagle Rock", "in_planning",
      ["ABC License", "CA SOS"], "Nov 2026", 34.1389, -118.2145),
    L("pearl-oyster", "Pearl Oyster Co.", "James Whitfield", "(310) 555-0773", "Playa Del Rey", "in_planning",
      ["CA SOS", "Google Maps"], "Dec 2026", 33.9530, -118.4430),
    L("sunflower-vegan", "Sunflower Vegan", null, null, "Glendale", "in_planning",
      ["CA SOS", "Building Permit"], null, 34.1525, -118.2351),
    L("tulum-cantina", "Tulum Cantina", "Alejandra Flores", "(323) 555-0639", "Cypress Park", "in_planning",
      ["ABC License", "CA SOS", "Building Permit"], "Sep 2026", 34.0880, -118.2275),
    L("umi-sushi-lab", "Umi Sushi Lab", null, null, "Sawtelle", "in_planning",
      ["CA SOS"], "2027", 34.0329, -118.4390),
    L("crisp-rotisserie", "Crisp Rotisserie", "David Nazarian", "(818) 555-0557", "Encino", "in_planning",
      ["CA SOS", "Building Permit", "Google Maps"], "Oct 2026", 34.1592, -118.5015),
    L("han-oak-la", "Han Oak LA", null, null, "Glassell Park", "in_planning",
      ["CA SOS", "Instagram"], null, 34.1195, -118.2328),
    L("fuego-negro", "Fuego Negro", "Marco Ibarra", "(213) 555-0529", "Pico-Union", "in_planning",
      ["CA SOS", "Building Permit"], "Nov 2026", 34.0475, -118.2782),
    L("petal-bakery", "Petal Bakery & Cafe", "Lily Tran", "(626) 555-0904", "Monrovia", "in_planning",
      ["CA SOS", "FBN Filing"], "2027", 34.1442, -117.9990),
    L("baja-fish-co", "Baja Fish Co.", null, null, "Hermosa Beach", "in_planning",
      ["CA SOS", "Building Permit", "Plan Check"], "Dec 2026", 33.8622, -118.3995),
    L("dosa-republic", "Dosa Republic", "Arjun Patel", "(626) 555-0826", "Arcadia", "in_planning",
      ["CA SOS"], null, 34.1306, -118.0365),
    L("paloma-cafe", "Paloma Cafe", null, null, "El Sereno", "in_planning",
      ["CA SOS", "FBN Filing"], null, 34.0745, -118.1835),
    L("aegean-table", "Aegean Table", "Nikos Papadopoulos", "(818) 555-0135", "Tarzana", "in_planning",
      ["CA SOS", "Building Permit"], "2027", 34.1731, -118.5537),
    L("curry-leaf", "Curry Leaf Express", "Anita Desai", "(626) 555-0219", "Duarte", "in_planning",
      ["CA SOS", "Google Maps"], null, 34.1395, -117.9773),
    L("miso-morning", "Miso Morning", null, null, "Silver Lake", "in_planning",
      ["CA SOS"], "Nov 2026", 34.0840, -118.2750),
    L("fig-honey", "Fig & Honey Bistro", "Zara Mikael", "(213) 555-0293", "Downtown LA", "in_planning",
      ["CA SOS", "Building Permit", "Plan Check"], "Oct 2026", 34.0480, -118.2490),
    L("orchid-thai", "Orchid Thai Kitchen", null, null, "South Pasadena", "in_planning",
      ["CA SOS", "FBN Filing"], "2027", 34.1156, -118.1504),
    L("casa-del-mar", "Casa Del Mar Tacos", "Felipe Romero", "(310) 555-0198", "Inglewood", "in_planning",
      ["CA SOS", "Building Permit"], "Dec 2026", 33.9617, -118.3531),
    L("jade-dumpling", "Jade Dumpling House", null, null, "Temple City", "in_planning",
      ["CA SOS"], null, 34.1073, -118.0579),
    L("rooftop-greens", "Rooftop Greens", "Amy Chen", "(213) 555-0512", "DTLA", "in_planning",
      ["CA SOS", "Instagram"], "Nov 2026", 34.0520, -118.2430),
    L("bakers-bench", "The Baker's Bench", "Paul Moreau", "(818) 555-0463", "La Crescenta", "in_planning",
      ["CA SOS", "FBN Filing"], "2027", 34.2328, -118.2359),
    L("red-pepper-bbq", "Red Pepper BBQ", null, null, "Gardena", "in_planning",
      ["CA SOS", "Building Permit"], null, 33.8894, -118.3090),
    L("basil-bloom", "Basil & Bloom", "Chloe Park", "(323) 555-0655", "Los Feliz", "in_planning",
      ["CA SOS"], "Dec 2026", 34.1070, -118.2840),
  ], []);

  // Cycle through leads
  useEffect(() => {
    setShowCard(true);
    const hideTimer = setTimeout(() => setShowCard(false), 4000);
    const nextTimer = setTimeout(
      () => setActiveIndex((prev) => (prev + 1) % leads.length),
      4500
    );
    return () => { clearTimeout(hideTimer); clearTimeout(nextTimer); };
  }, [activeIndex, leads.length]);

  const activeLead = leads[activeIndex];

  // Pan map to active lead
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    mapRef.current.getMap().easeTo({
      center: [activeLead.coordinates.longitude, activeLead.coordinates.latitude],
      zoom: isMobile ? 10.5 : 11.5,
      duration: 1500,
      easing: (t) => t * (2 - t),
    });
  }, [activeIndex, activeLead, mapLoaded, isMobile]);

  // Map load timeout
  useEffect(() => {
    if (!token || mapLoaded) return;
    const timeout = window.setTimeout(() => {
      setMapError((prev) => prev || "Map is taking longer than expected to load. Please wait or refresh the page.");
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [token, mapLoaded]);

  if (!token) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center rounded-3xl border border-black/10 bg-white text-black">
        <div className="max-w-xl text-center">
          <p className="text-lg font-semibold">Add your Mapbox token to render the map.</p>
          <p className="mt-2 text-sm text-black/70">Set NEXT_PUBLIC_MAPBOX_TOKEN in .env.local and restart the dev server.</p>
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
          initialViewState={{ longitude: LA_COORDS.longitude, latitude: LA_COORDS.latitude, pitch: 55, bearing: 0 }}
          zoom={isMobile ? 9.5 : 10.5}
          style={{ width: "100%", height: "100%", cursor: "default" }}
          mapStyle="mapbox://styles/mapbox/streets-v11"
          interactive={false} scrollZoom={false} dragPan={false} dragRotate={false}
          doubleClickZoom={false} touchZoomRotate={false} touchPitch={false}
          onLoad={(event) => {
            const map = event.target;
            setMapLoaded(true);
            setMapError(null);
            setTimeout(() => {
              map.resize();
              map.jumpTo({ center: [LA_COORDS.longitude, LA_COORDS.latitude], zoom: isMobile ? 9.5 : 10.5, pitch: 55, bearing: 0 });
            }, 100);
            map.once("styledata", () => {
              add3DBuildings(map);
              const style = map.getStyle();
              if (style && style.layers) {
                style.layers.forEach((layer: AnyLayer) => {
                  if (layer.type === "symbol" && map.getLayer(layer.id)) map.removeLayer(layer.id);
                });
              }
            });
          }}
          onError={(event) => { setMapError(event?.error?.message || "Map failed to load. Check Mapbox token."); }}
        >
          {leads.map((lead) => (
            <Marker key={`marker-${lead.id}`} longitude={lead.coordinates.longitude} latitude={lead.coordinates.latitude} anchor="center">
              <MapMarkerPin status={lead.status} isActive={lead.id === activeLead.id} />
            </Marker>
          ))}
          <AnimatePresence mode="wait">
            {showCard && activeLead ? (
              <Marker key={`card-${activeLead.id}`} longitude={activeLead.coordinates.longitude} latitude={activeLead.coordinates.latitude} anchor="bottom">
                <div className="translate-y-[-20px] pointer-events-none cursor-default">
                  <MapLeadCard lead={activeLead} />
                </div>
              </Marker>
            ) : null}
          </AnimatePresence>
        </Map>
      </div>

      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-slate-600">Loading map...</div>
      )}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/85 text-sm text-red-600 px-6 text-center">{mapError}</div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-white/70" />
      <style>{`.mapboxgl-canvas-container, .mapboxgl-canvas-container * { cursor: default !important; }`}</style>
    </div>
  );
}

export default HeroMap;
