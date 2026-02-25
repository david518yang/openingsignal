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
        primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Dec 2025" },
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
        primarySignal: { type: "permit", data: "Hood ventilation install", detail: "", date: "Issued Dec 2025" },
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
        primarySignal: { type: "instagram", data: "", detail: "", date: "3d ago" },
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
        primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Oct 2025" },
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
        primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Dec 2025" },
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
        primarySignal: { type: "permit", data: "Full build-out with bar", detail: "", date: "Issued Dec 2025" },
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
        primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" },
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
        primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" },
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
        primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Nov 2025" },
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
        primarySignal: { type: "permit", data: "Commercial kitchen build-out", detail: "", date: "Issued Nov 2025" },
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
        primarySignal: { type: "abc", data: "Type 23 approved", detail: "Small beer manufacturer", date: "Approved Oct 2025" },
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
        primarySignal: { type: "permit", data: "Change of use to restaurant", detail: "", date: "Issued Sep 2025" },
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
        primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" },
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
        primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Nov 2025" },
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
        primarySignal: { type: "permit", data: "Full restaurant tenant improvement", detail: "", date: "Issued Oct 2025" },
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
        primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Jan 2026" },
      },
      // 18. Permit
      {
        id: "culver-city-mexican",
        name: "Oaxaca Moon",
        concept: "Modern Oaxacan",
        neighborhood: "Culver City",
        address: "9543 Culver Blvd",
        coordinates: { latitude: 34.0211, longitude: -118.3965 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Kitchen exhaust system install", detail: "", date: "Issued Nov 2025" },
        constructionCost: "$95K",
      },
      // 19. ABC
      {
        id: "brentwood-steakhouse",
        name: "Prime & Proper",
        concept: "Modern Steakhouse",
        neighborhood: "Brentwood",
        address: "11740 San Vicente Blvd",
        coordinates: { latitude: 34.0544, longitude: -118.4705 },
        openingDate: "Opening Apr 2026",
        primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Jan 2026" },
      },
      // 20. Instagram
      {
        id: "arts-district-coffee",
        name: "Voltage Coffee Lab",
        concept: "Third Wave Coffee",
        neighborhood: "Arts District",
        address: "1820 Industrial St",
        coordinates: { latitude: 34.0341, longitude: -118.2316 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "5 hours ago" },
        handle: "voltagecoffeelab",
        postText: "Soft opening this Saturday!",
        likes: 487,
        comments: 52,
      },
      // 21. SOS
      {
        id: "marina-seafood",
        name: "Dockside Kitchen",
        concept: "Sustainable Seafood",
        neighborhood: "Marina del Rey",
        address: "4211 Admiralty Way",
        coordinates: { latitude: 33.9803, longitude: -118.4517 },
        primarySignal: { type: "sos", data: "New LLC registered", detail: "", date: "Filed Dec 2025" },
        entityName: "Dockside Kitchen Group LLC",
      },
      // 22. Permit
      {
        id: "glendale-armenian",
        name: "Ararat Kitchen",
        concept: "Armenian Cuisine",
        neighborhood: "Glendale",
        address: "328 N Brand Blvd",
        coordinates: { latitude: 34.1520, longitude: -118.2551 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "permit", data: "Commercial kitchen build-out", detail: "", date: "Dec 2025" },
        constructionCost: "$175K",
      },
      // 23. Health
      {
        id: "mid-city-thai",
        name: "Khao San Road",
        concept: "Bangkok Street Food",
        neighborhood: "Mid-City",
        address: "5167 W Pico Blvd",
        coordinates: { latitude: 34.0476, longitude: -118.3512 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "health", data: "Passed", detail: "A", date: "Inspected Jan 2026" },
      },
      // 24. Instagram
      {
        id: "sawtelle-ramen",
        name: "Kodawari Ramen",
        concept: "Tokyo-Style Ramen",
        neighborhood: "Sawtelle",
        address: "2031 Sawtelle Blvd",
        coordinates: { latitude: 34.0375, longitude: -118.4428 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "12 hours ago" },
        handle: "kodawari_la",
        postText: "First look at our tonkotsu 🍜",
        likes: 1243,
        comments: 89,
      },
      // 25. ABC
      {
        id: "noho-cocktail",
        name: "The Mixing Glass",
        concept: "Craft Cocktail Lounge",
        neighborhood: "North Hollywood",
        address: "5019 Lankershim Blvd",
        coordinates: { latitude: 34.1678, longitude: -118.3789 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "abc", data: "Type 48 approved", detail: "On-sale general public premises", date: "Jan 2026" },
      },
      // 26. Permit
      {
        id: "larchmont-bakery",
        name: "Flour & Fold",
        concept: "Artisan Bakery",
        neighborhood: "Larchmont",
        address: "236 N Larchmont Blvd",
        coordinates: { latitude: 34.0746, longitude: -118.3238 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "permit", data: "Bakery equipment install", detail: "", date: "Nov 2025" },
        constructionCost: "$120K",
      },
      // 27. SOS
      {
        id: "manhattan-beach-poke",
        name: "South Bay Poke Co",
        concept: "Hawaiian Poke",
        neighborhood: "Manhattan Beach",
        address: "1142 Manhattan Ave",
        coordinates: { latitude: 33.8847, longitude: -118.4109 },
        primarySignal: { type: "sos", data: "New corporation registered", detail: "", date: "Filed Jan 2026" },
        entityName: "South Bay Poke Inc.",
      },
      // 28. Health
      {
        id: "long-beach-vietnamese",
        name: "Pho Nguyen",
        concept: "Vietnamese Noodles",
        neighborhood: "Long Beach",
        address: "1724 E Anaheim St",
        coordinates: { latitude: 33.7866, longitude: -118.1648 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "health", data: "Scheduled", detail: "", date: "Pre-opening Jan 2026" },
      },
      // 29. Permit
      {
        id: "fairfax-jewish-deli",
        name: "Shmear & Nosh",
        concept: "Modern Jewish Deli",
        neighborhood: "Fairfax",
        address: "449 N Fairfax Ave",
        coordinates: { latitude: 34.0802, longitude: -118.3614 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Restaurant conversion", detail: "", date: "Dec 2025" },
        constructionCost: "$210K",
      },
      // 30. Instagram
      {
        id: "torrance-izakaya",
        name: "Yoru Izakaya",
        concept: "Japanese Pub",
        neighborhood: "Torrance",
        address: "21515 Hawthorne Blvd",
        coordinates: { latitude: 33.8352, longitude: -118.3520 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "1 day ago" },
        handle: "yoru_izakaya",
        postText: "Menu preview coming soon!",
        likes: 328,
        comments: 41,
      },
      // 31. ABC
      {
        id: "burbank-gastropub",
        name: "The Hopyard",
        concept: "Gastropub & Beer Garden",
        neighborhood: "Burbank",
        address: "3401 W Magnolia Blvd",
        coordinates: { latitude: 34.1686, longitude: -118.3467 },
        openingDate: "Opening Apr 2026",
        primarySignal: { type: "abc", data: "Type 41 pending", detail: "On-sale beer and wine", date: "Applied Dec 2025" },
      },
      // 32. SOS
      {
        id: "eagle-rock-pizza",
        name: "Stone & Fire Pizza",
        concept: "Neapolitan Pizza",
        neighborhood: "Eagle Rock",
        address: "4852 Eagle Rock Blvd",
        coordinates: { latitude: 34.1389, longitude: -118.2146 },
        primarySignal: { type: "sos", data: "New LLC registered", detail: "", date: "Filed Dec 2025" },
        entityName: "Stone & Fire LA LLC",
      },
      // 33. Permit
      {
        id: "redondo-sushi",
        name: "Umami Sushi Bar",
        concept: "Omakase Experience",
        neighborhood: "Redondo Beach",
        address: "127 N Catalina Ave",
        coordinates: { latitude: 33.8498, longitude: -118.3881 },
        openingDate: "Opening Mar 2026",
        primarySignal: { type: "permit", data: "Sushi bar build-out", detail: "", date: "Jan 2026" },
        constructionCost: "$145K",
      },
      // 34. Health
      {
        id: "west-la-indian",
        name: "Masala House",
        concept: "Modern Indian",
        neighborhood: "West LA",
        address: "11277 Santa Monica Blvd",
        coordinates: { latitude: 34.0383, longitude: -118.4501 },
        openingDate: "Opening Feb 2026",
        primarySignal: { type: "health", data: "Passed", detail: "A", date: "Inspected Jan 2026" },
      },
      // 35. Instagram
      {
        id: "palms-taqueria",
        name: "Tres Carnales",
        concept: "Sonoran Tacos",
        neighborhood: "Palms",
        address: "3850 Motor Ave",
        coordinates: { latitude: 34.0240, longitude: -118.4012 },
        openingDate: "Opening Jan 2026",
        primarySignal: { type: "instagram", data: "", detail: "", date: "4 hours ago" },
        handle: "trescarnales_la",
        postText: "Grand opening tomorrow! 🌮",
        likes: 892,
        comments: 76,
      },
      // 36-75: Additional markers for map density
      { id: "m36", name: "Golden Wok", concept: "Cantonese", neighborhood: "Alhambra", address: "123 W Main St", coordinates: { latitude: 34.0953, longitude: -118.1270 }, primarySignal: { type: "permit", data: "Commercial kitchen build-out", detail: "", date: "Issued Dec 2025" }, constructionCost: "$85K" },
      { id: "m37", name: "Tacos El Rey", concept: "Street Tacos", neighborhood: "Boyle Heights", address: "2415 E 1st St", coordinates: { latitude: 34.0407, longitude: -118.2102 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Jan 2026" }, entityName: "El Rey Foods LLC" },
      { id: "m38", name: "Lotus Garden", concept: "Pho & Banh Mi", neighborhood: "Westminster", address: "9200 Bolsa Ave", coordinates: { latitude: 33.7515, longitude: -117.9939 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "m39", name: "Spice Route", concept: "South Indian", neighborhood: "Artesia", address: "18745 Pioneer Blvd", coordinates: { latitude: 33.8658, longitude: -118.0831 }, primarySignal: { type: "abc", data: "Type 41 pending", detail: "Beer and wine", date: "Applied Dec 2025" } },
      { id: "m40", name: "Seoul Kitchen", concept: "Korean Fried Chicken", neighborhood: "Garden Grove", address: "9872 Garden Grove Blvd", coordinates: { latitude: 33.7743, longitude: -117.9414 }, primarySignal: { type: "permit", data: "Kitchen equipment install", detail: "", date: "Issued Jan 2026" }, constructionCost: "$92K" },
      { id: "m41", name: "Bella Napoli", concept: "Neapolitan Pizza", neighborhood: "San Pedro", address: "645 W 6th St", coordinates: { latitude: 33.7361, longitude: -118.2922 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "bellanapoli_sp", postText: "Wood-fired oven installed!", likes: 234, comments: 19 },
      { id: "m42", name: "Sakana", concept: "Omakase", neighborhood: "Gardena", address: "1425 W Redondo Beach Blvd", coordinates: { latitude: 33.8886, longitude: -118.3090 }, primarySignal: { type: "permit", data: "Tenant improvement", detail: "", date: "Issued Nov 2025" }, constructionCost: "$110K" },
      { id: "m43", name: "Pollos Asados", concept: "Rotisserie Chicken", neighborhood: "Compton", address: "2100 E Compton Blvd", coordinates: { latitude: 33.8969, longitude: -118.2017 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Dec 2025" }, entityName: "Pollos Asados Inc." },
      { id: "m44", name: "Pho 79", concept: "Vietnamese Noodles", neighborhood: "El Monte", address: "3455 Peck Rd", coordinates: { latitude: 34.0686, longitude: -118.0285 }, primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Feb 2026" } },
      { id: "m45", name: "Curry House", concept: "Japanese Curry", neighborhood: "Torrance", address: "21718 Hawthorne Blvd", coordinates: { latitude: 33.8312, longitude: -118.3520 }, primarySignal: { type: "permit", data: "HVAC system install", detail: "", date: "Issued Dec 2025" }, constructionCost: "$65K" },
      { id: "m46", name: "La Casita", concept: "Pupuseria", neighborhood: "Pico-Union", address: "1540 W Pico Blvd", coordinates: { latitude: 34.0476, longitude: -118.2812 }, primarySignal: { type: "abc", data: "Type 41 approved", detail: "Beer and wine", date: "Approved Jan 2026" } },
      { id: "m47", name: "Dim Sum King", concept: "Dim Sum", neighborhood: "Monterey Park", address: "700 Atlantic Blvd", coordinates: { latitude: 34.0492, longitude: -118.1328 }, primarySignal: { type: "permit", data: "Full restaurant build-out", detail: "", date: "Issued Oct 2025" }, constructionCost: "$195K" },
      { id: "m48", name: "Taqueria Jalisco", concept: "Birria & Tacos", neighborhood: "Huntington Park", address: "6350 Pacific Blvd", coordinates: { latitude: 33.9817, longitude: -118.2251 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Nov 2025" }, entityName: "Jalisco Foods LLC" },
      { id: "m49", name: "Thai Orchid", concept: "Royal Thai", neighborhood: "Cerritos", address: "11428 South St", coordinates: { latitude: 33.8642, longitude: -118.0528 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "thaiorchid_ca", postText: "Soft open this weekend!", likes: 156, comments: 12 },
      { id: "m50", name: "Mariscos Sinaloa", concept: "Aguachile & Ceviche", neighborhood: "Lynwood", address: "3200 E Imperial Hwy", coordinates: { latitude: 33.9303, longitude: -118.2017 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "m51", name: "Noodle World", concept: "Hand-Pulled Noodles", neighborhood: "Rowland Heights", address: "18558 E Gale Ave", coordinates: { latitude: 33.9761, longitude: -117.8970 }, primarySignal: { type: "permit", data: "Grease trap installation", detail: "", date: "Issued Dec 2025" }, constructionCost: "$45K" },
      { id: "m52", name: "Burger Joint", concept: "Smash Burgers", neighborhood: "Inglewood", address: "4501 W Century Blvd", coordinates: { latitude: 33.9461, longitude: -118.3417 }, primarySignal: { type: "abc", data: "Type 41 pending", detail: "Beer and wine", date: "Applied Jan 2026" } },
      { id: "m53", name: "Sushi Zen", concept: "Edomae Sushi", neighborhood: "Hermosa Beach", address: "1100 Hermosa Ave", coordinates: { latitude: 33.8622, longitude: -118.3995 }, primarySignal: { type: "permit", data: "Sushi bar build-out", detail: "", date: "Issued Nov 2025" }, constructionCost: "$135K" },
      { id: "m54", name: "Canton Express", concept: "HK Cafe", neighborhood: "San Gabriel", address: "527 W Valley Blvd", coordinates: { latitude: 34.0961, longitude: -118.1058 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Dec 2025" }, entityName: "Canton Express Inc." },
      { id: "m55", name: "Casa Oaxaca", concept: "Mole & Tlayudas", neighborhood: "Downey", address: "8855 Firestone Blvd", coordinates: { latitude: 33.9275, longitude: -118.1317 }, primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Feb 2026" } },
      { id: "m56", name: "Panda Garden", concept: "Szechuan", neighborhood: "Arcadia", address: "168 E Foothill Blvd", coordinates: { latitude: 34.1397, longitude: -118.0353 }, primarySignal: { type: "permit", data: "Kitchen remodel", detail: "", date: "Issued Jan 2026" }, constructionCost: "$78K" },
      { id: "m57", name: "Pollo Campero", concept: "Latin Chicken", neighborhood: "Bell", address: "4300 Florence Ave", coordinates: { latitude: 33.9775, longitude: -118.1875 }, primarySignal: { type: "instagram", data: "", detail: "", date: "3d ago" }, handle: "pollocampero_bell", postText: "Opening next week!", likes: 445, comments: 38 },
      { id: "m58", name: "Kabab House", concept: "Persian Grill", neighborhood: "Westwood", address: "1433 Westwood Blvd", coordinates: { latitude: 34.0522, longitude: -118.4437 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "m59", name: "Green Leaf", concept: "Plant-Based", neighborhood: "Claremont", address: "235 W Foothill Blvd", coordinates: { latitude: 34.0967, longitude: -117.7198 }, primarySignal: { type: "permit", data: "Full restaurant build-out", detail: "", date: "Issued Dec 2025" }, constructionCost: "$95K" },
      { id: "m60", name: "Osaka Kitchen", concept: "Izakaya", neighborhood: "Carson", address: "20700 Avalon Blvd", coordinates: { latitude: 33.8392, longitude: -118.2628 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Jan 2026" }, entityName: "Osaka Kitchen LLC" },
      { id: "m61", name: "Taste of India", concept: "North Indian", neighborhood: "Norwalk", address: "12200 Firestone Blvd", coordinates: { latitude: 33.9022, longitude: -118.0817 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "m62", name: "Seoul BBQ", concept: "KBBQ All-You-Can-Eat", neighborhood: "Fullerton", address: "1400 E Chapman Ave", coordinates: { latitude: 33.8703, longitude: -117.9067 }, primarySignal: { type: "permit", data: "Ventilation system install", detail: "", date: "Issued Nov 2025" }, constructionCost: "$125K" },
      { id: "m63", name: "Tacos Guanajuato", concept: "Carnitas & Birria", neighborhood: "Paramount", address: "8320 Rosecrans Ave", coordinates: { latitude: 33.8892, longitude: -118.1589 }, primarySignal: { type: "instagram", data: "", detail: "", date: "6h ago" }, handle: "tacosguanajuato", postText: "Birria ramen dropping soon 🔥", likes: 678, comments: 54 },
      { id: "m64", name: "Hong Kong Cafe", concept: "Cha Chaan Teng", neighborhood: "Hacienda Heights", address: "1638 S Azusa Ave", coordinates: { latitude: 33.9931, longitude: -117.9689 }, primarySignal: { type: "abc", data: "Type 41 pending", detail: "Beer and wine", date: "Applied Jan 2026" } },
      { id: "m65", name: "Pho Saigon", concept: "Pho & Bun Bo Hue", neighborhood: "Pomona", address: "695 E Foothill Blvd", coordinates: { latitude: 34.0633, longitude: -117.7517 }, primarySignal: { type: "permit", data: "Retail to restaurant conversion", detail: "", date: "Issued Dec 2025" }, constructionCost: "$88K" },
      { id: "m66", name: "Pizza Roma", concept: "NY-Style Slices", neighborhood: "Whittier", address: "6725 Greenleaf Ave", coordinates: { latitude: 33.9792, longitude: -118.0328 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Dec 2025" }, entityName: "Roma Pizza Inc." },
      { id: "m67", name: "Shabu House", concept: "Hot Pot", neighborhood: "West Covina", address: "1040 W Covina Pkwy", coordinates: { latitude: 34.0686, longitude: -117.9389 }, primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Feb 2026" } },
      { id: "m68", name: "Taco Nazo", concept: "Baja Fish Tacos", neighborhood: "South Gate", address: "5820 Firestone Blvd", coordinates: { latitude: 33.9425, longitude: -118.2067 }, primarySignal: { type: "permit", data: "Kitchen equipment install", detail: "", date: "Issued Jan 2026" }, constructionCost: "$52K" },
      { id: "m69", name: "Lucky Dragon", concept: "Dim Sum & BBQ", neighborhood: "Temple City", address: "5845 Rosemead Blvd", coordinates: { latitude: 34.1072, longitude: -118.0578 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "luckydragon_tc", postText: "Grand opening Feb 1!", likes: 312, comments: 27 },
      { id: "m70", name: "Pupuseria Maria", concept: "Salvadoran", neighborhood: "Van Nuys", address: "14156 Vanowen St", coordinates: { latitude: 34.1936, longitude: -118.4489 }, primarySignal: { type: "abc", data: "Type 41 approved", detail: "Beer and wine", date: "Approved Dec 2025" } },
      { id: "m71", name: "Tikka Masala", concept: "Tandoori & Curry", neighborhood: "Northridge", address: "9401 Reseda Blvd", coordinates: { latitude: 34.2381, longitude: -118.5367 }, primarySignal: { type: "permit", data: "Tandoor oven installation", detail: "", date: "Issued Nov 2025" }, constructionCost: "$68K" },
      { id: "m72", name: "Banh Mi & Co", concept: "Vietnamese Sandwiches", neighborhood: "Rosemead", address: "8762 Valley Blvd", coordinates: { latitude: 34.0708, longitude: -118.0728 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Jan 2026" }, entityName: "Banh Mi Co LLC" },
      { id: "m73", name: "El Gallo Negro", concept: "Michoacan Cuisine", neighborhood: "Azusa", address: "812 E Foothill Blvd", coordinates: { latitude: 34.1336, longitude: -117.9067 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "m74", name: "Noodle House", concept: "Lanzhou Lamian", neighborhood: "Diamond Bar", address: "21045 Golden Springs Dr", coordinates: { latitude: 33.9967, longitude: -117.8128 }, primarySignal: { type: "permit", data: "Tenant improvement", detail: "", date: "Issued Dec 2025" }, constructionCost: "$105K" },
      { id: "m75", name: "Ceviche Loco", concept: "Peruvian Seafood", neighborhood: "Hawthorne", address: "4857 El Segundo Blvd", coordinates: { latitude: 33.9161, longitude: -118.3517 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "cevicheloco_la", postText: "Leche de tigre on tap 🐯", likes: 523, comments: 42 },
      // Downtown LA cluster
      { id: "dtla1", name: "Bavel DTLA", concept: "Middle Eastern", neighborhood: "Arts District", address: "500 Mateo St", coordinates: { latitude: 34.0385, longitude: -118.2328 }, primarySignal: { type: "permit", data: "Full restaurant build-out", detail: "", date: "Issued Dec 2025" }, constructionCost: "$280K" },
      { id: "dtla2", name: "Guerrilla Tacos", concept: "Elevated Tacos", neighborhood: "Arts District", address: "2000 E 7th St", coordinates: { latitude: 34.0341, longitude: -118.2282 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Jan 2026" } },
      { id: "dtla3", name: "Howlin' Rays", concept: "Nashville Hot Chicken", neighborhood: "Chinatown", address: "727 N Broadway", coordinates: { latitude: 34.0621, longitude: -118.2401 }, primarySignal: { type: "instagram", data: "", detail: "", date: "4h ago" }, handle: "howlinrays", postText: "New location alert!", likes: 2341, comments: 187 },
      { id: "dtla4", name: "Majordomo", concept: "Korean-American", neighborhood: "Chinatown", address: "1725 Naud St", coordinates: { latitude: 34.0652, longitude: -118.2367 }, primarySignal: { type: "permit", data: "Full restaurant renovation", detail: "", date: "Issued Nov 2025" }, constructionCost: "$420K" },
      { id: "dtla5", name: "Bestia", concept: "Italian", neighborhood: "Arts District", address: "2121 E 7th Pl", coordinates: { latitude: 34.0336, longitude: -118.2264 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "dtla6", name: "Republique", concept: "French Bakery", neighborhood: "DTLA", address: "624 S La Brea Ave", coordinates: { latitude: 34.0512, longitude: -118.2445 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Dec 2025" }, entityName: "Republique DTLA LLC" },
      { id: "dtla7", name: "Broken Spanish", concept: "Modern Mexican", neighborhood: "DTLA", address: "1050 S Flower St", coordinates: { latitude: 34.0438, longitude: -118.2598 }, primarySignal: { type: "permit", data: "Commercial kitchen remodel", detail: "", date: "Issued Jan 2026" }, constructionCost: "$165K" },
      { id: "dtla8", name: "Orsa & Winston", concept: "Japanese-Italian", neighborhood: "DTLA", address: "122 W 4th St", coordinates: { latitude: 34.0489, longitude: -118.2492 }, primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Dec 2025" } },
      { id: "dtla9", name: "Mian", concept: "Hand-Pulled Noodles", neighborhood: "DTLA", address: "369 E 1st St", coordinates: { latitude: 34.0502, longitude: -118.2412 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "mian_la", postText: "Biang biang noodles ready!", likes: 876, comments: 62 },
      { id: "dtla10", name: "Yang's Kitchen", concept: "Xi'an Street Food", neighborhood: "DTLA", address: "819 N Broadway", coordinates: { latitude: 34.0634, longitude: -118.2398 }, primarySignal: { type: "permit", data: "Tenant improvement", detail: "", date: "Issued Jan 2026" }, constructionCost: "$72K" },
      // West Hollywood cluster
      { id: "weho1", name: "Catch LA", concept: "Seafood Rooftop", neighborhood: "West Hollywood", address: "8715 Melrose Ave", coordinates: { latitude: 34.0835, longitude: -118.3842 }, primarySignal: { type: "permit", data: "Rooftop dining build-out", detail: "", date: "Issued Oct 2025" }, constructionCost: "$550K" },
      { id: "weho2", name: "Craig's", concept: "American Grill", neighborhood: "West Hollywood", address: "8826 Melrose Ave", coordinates: { latitude: 34.0838, longitude: -118.3867 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "weho3", name: "Gracias Madre", concept: "Vegan Mexican", neighborhood: "West Hollywood", address: "8905 Melrose Ave", coordinates: { latitude: 34.0841, longitude: -118.3889 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "graciasmadreweho", postText: "Cashew queso perfected 🌱", likes: 1523, comments: 98 },
      { id: "weho4", name: "Pump Restaurant", concept: "Mediterranean", neighborhood: "West Hollywood", address: "8948 Santa Monica Blvd", coordinates: { latitude: 34.0902, longitude: -118.3821 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "weho5", name: "Olivetta", concept: "Italian-American", neighborhood: "West Hollywood", address: "9010 Melrose Ave", coordinates: { latitude: 34.0844, longitude: -118.3912 }, primarySignal: { type: "permit", data: "Outdoor patio expansion", detail: "", date: "Issued Dec 2025" }, constructionCost: "$185K" },
      { id: "weho6", name: "Sushi Park", concept: "Omakase", neighborhood: "West Hollywood", address: "8539 Sunset Blvd", coordinates: { latitude: 34.0932, longitude: -118.3756 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Jan 2026" }, entityName: "Sushi Park WeHo Inc." },
      { id: "weho7", name: "Crossroads Kitchen", concept: "Upscale Vegan", neighborhood: "West Hollywood", address: "8284 Melrose Ave", coordinates: { latitude: 34.0831, longitude: -118.3712 }, primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Jan 2026" } },
      { id: "weho8", name: "EP/LP", concept: "Asian Rooftop", neighborhood: "West Hollywood", address: "603 N La Cienega Blvd", coordinates: { latitude: 34.0812, longitude: -118.3767 }, primarySignal: { type: "instagram", data: "", detail: "", date: "5h ago" }, handle: "eplp_la", postText: "Sunset views + sake flights", likes: 934, comments: 71 },
      // Culver City cluster
      { id: "cc1", name: "Vespertine", concept: "Avant-Garde", neighborhood: "Culver City", address: "3599 Hayden Ave", coordinates: { latitude: 34.0267, longitude: -118.3912 }, primarySignal: { type: "permit", data: "Experimental kitchen build-out", detail: "", date: "Issued Nov 2025" }, constructionCost: "$380K" },
      { id: "cc2", name: "Destroyer", concept: "Modern American", neighborhood: "Culver City", address: "3578 Hayden Ave", coordinates: { latitude: 34.0264, longitude: -118.3908 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "cc3", name: "Margot", concept: "California French", neighborhood: "Culver City", address: "9737 Culver Blvd", coordinates: { latitude: 34.0231, longitude: -118.3967 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "cc4", name: "Hatchet Hall", concept: "Southern-Inspired", neighborhood: "Culver City", address: "12581 Washington Blvd", coordinates: { latitude: 34.0189, longitude: -118.4012 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "hatchethall", postText: "Whole hog Sunday!", likes: 687, comments: 45 },
      { id: "cc5", name: "Lukshon", concept: "Asian Fusion", neighborhood: "Culver City", address: "3239 Helms Ave", coordinates: { latitude: 34.0234, longitude: -118.3845 }, primarySignal: { type: "permit", data: "Interior renovation", detail: "", date: "Issued Dec 2025" }, constructionCost: "$145K" },
      { id: "cc6", name: "Lodge Bread", concept: "Artisan Bakery", neighborhood: "Culver City", address: "11745 Washington Blvd", coordinates: { latitude: 34.0192, longitude: -118.3923 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Jan 2026" }, entityName: "Lodge Bread CC LLC" },
      { id: "cc7", name: "Tatsu Ramen", concept: "Tonkotsu", neighborhood: "Culver City", address: "9511 Culver Blvd", coordinates: { latitude: 34.0228, longitude: -118.3934 }, primarySignal: { type: "permit", data: "Kitchen equipment install", detail: "", date: "Issued Jan 2026" }, constructionCost: "$68K" },
      // Pasadena cluster
      { id: "pas1", name: "Union", concept: "Seasonal Italian", neighborhood: "Pasadena", address: "37 E Union St", coordinates: { latitude: 34.1456, longitude: -118.1478 }, primarySignal: { type: "permit", data: "Full restaurant build-out", detail: "", date: "Issued Nov 2025" }, constructionCost: "$225K" },
      { id: "pas2", name: "Bone Kettle", concept: "Southeast Asian", neighborhood: "Pasadena", address: "67 N Raymond Ave", coordinates: { latitude: 34.1462, longitude: -118.1489 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "pas3", name: "Sushi Kimagure", concept: "Omakase", neighborhood: "Pasadena", address: "172 E Colorado Blvd", coordinates: { latitude: 34.1458, longitude: -118.1456 }, primarySignal: { type: "instagram", data: "", detail: "", date: "3h ago" }, handle: "sushikimagure", postText: "A5 wagyu special tonight", likes: 1245, comments: 89 },
      { id: "pas4", name: "Republique Pasadena", concept: "French Bakery", neighborhood: "Pasadena", address: "46 S De Lacey Ave", coordinates: { latitude: 34.1442, longitude: -118.1512 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "pas5", name: "The Raymond", concept: "American Craftsman", neighborhood: "Pasadena", address: "1250 S Fair Oaks Ave", coordinates: { latitude: 34.1289, longitude: -118.1534 }, primarySignal: { type: "permit", data: "Outdoor patio expansion", detail: "", date: "Issued Dec 2025" }, constructionCost: "$195K" },
      { id: "pas6", name: "Din Tai Fung", concept: "Taiwanese Dumplings", neighborhood: "Pasadena", address: "1108 S Baldwin Ave", coordinates: { latitude: 34.1312, longitude: -118.1312 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Jan 2026" }, entityName: "DTF Pasadena Inc." },
      { id: "pas7", name: "Cafe Santorini", concept: "Mediterranean", neighborhood: "Pasadena", address: "64 W Union St", coordinates: { latitude: 34.1458, longitude: -118.1498 }, primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Jan 2026" } },
      { id: "pas8", name: "Maestro", concept: "Modern Italian", neighborhood: "Pasadena", address: "110 E Union St", coordinates: { latitude: 34.1454, longitude: -118.1467 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "maestro_pas", postText: "Fresh pasta daily!", likes: 567, comments: 38 },
      // Silver Lake / Echo Park / Los Feliz cluster
      { id: "sl1", name: "Sqirl", concept: "All-Day Cafe", neighborhood: "Silver Lake", address: "720 N Virgil Ave", coordinates: { latitude: 34.0876, longitude: -118.2867 }, primarySignal: { type: "permit", data: "Patio expansion and kitchen upgrade", detail: "", date: "Issued Dec 2025" }, constructionCost: "$92K" },
      { id: "sl2", name: "Pine & Crane", concept: "Taiwanese", neighborhood: "Silver Lake", address: "1521 Griffith Park Blvd", coordinates: { latitude: 34.0912, longitude: -118.2734 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "sl3", name: "Alimento", concept: "Italian", neighborhood: "Silver Lake", address: "1710 Silver Lake Blvd", coordinates: { latitude: 34.0867, longitude: -118.2689 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "sl4", name: "Night + Market Song", concept: "Thai", neighborhood: "Silver Lake", address: "3322 Sunset Blvd", coordinates: { latitude: 34.0856, longitude: -118.2812 }, primarySignal: { type: "instagram", data: "", detail: "", date: "6h ago" }, handle: "nightmarketsong", postText: "Larb game strong 🌶️", likes: 1876, comments: 134 },
      { id: "ep1", name: "Masa of Echo Park", concept: "Deep Dish Pizza", neighborhood: "Echo Park", address: "1800 W Sunset Blvd", coordinates: { latitude: 34.0778, longitude: -118.2634 }, primarySignal: { type: "permit", data: "Pizza oven installation", detail: "", date: "Issued Jan 2026" }, constructionCost: "$55K" },
      { id: "ep2", name: "Tacos Delta", concept: "Tijuana Tacos", neighborhood: "Echo Park", address: "1612 W Sunset Blvd", coordinates: { latitude: 34.0772, longitude: -118.2598 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Dec 2025" }, entityName: "Tacos Delta LA LLC" },
      { id: "lf1", name: "Little Dom's", concept: "Italian Deli", neighborhood: "Los Feliz", address: "2128 Hillhurst Ave", coordinates: { latitude: 34.1067, longitude: -118.2878 }, primarySignal: { type: "permit", data: "Restaurant expansion and patio addition", detail: "", date: "Issued Nov 2025" }, constructionCost: "$115K" },
      { id: "lf2", name: "Jeni's Ice Creams", concept: "Artisan Ice Cream", neighborhood: "Los Feliz", address: "1954 Hillhurst Ave", coordinates: { latitude: 34.1045, longitude: -118.2889 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "lf3", name: "All Time", concept: "Neighborhood Cafe", neighborhood: "Los Feliz", address: "2040 Hillhurst Ave", coordinates: { latitude: 34.1056, longitude: -118.2883 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "alltimelosfeliz", postText: "New spring menu dropping", likes: 723, comments: 51 },
      // Santa Monica / Venice cluster
      { id: "sm1", name: "Rustic Canyon", concept: "Wine Country", neighborhood: "Santa Monica", address: "1119 Wilshire Blvd", coordinates: { latitude: 34.0234, longitude: -118.4956 }, primarySignal: { type: "permit", data: "Full restaurant renovation", detail: "", date: "Issued Dec 2025" }, constructionCost: "$175K" },
      { id: "sm2", name: "Cassia", concept: "Southeast Asian", neighborhood: "Santa Monica", address: "1314 7th St", coordinates: { latitude: 34.0198, longitude: -118.4934 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Jan 2026" } },
      { id: "sm3", name: "Tar & Roses", concept: "Wood-Fired", neighborhood: "Santa Monica", address: "602 Santa Monica Blvd", coordinates: { latitude: 34.0212, longitude: -118.4878 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "ven1", name: "Gjusta", concept: "Bakery & Deli", neighborhood: "Venice", address: "320 Sunset Ave", coordinates: { latitude: 33.9934, longitude: -118.4623 }, primarySignal: { type: "permit", data: "Bakery expansion and seating area", detail: "", date: "Issued Jan 2026" }, constructionCost: "$88K" },
      { id: "ven2", name: "Felix", concept: "Trattoria", neighborhood: "Venice", address: "1023 Abbot Kinney Blvd", coordinates: { latitude: 33.9912, longitude: -118.4667 }, primarySignal: { type: "instagram", data: "", detail: "", date: "4h ago" }, handle: "felixla", postText: "Cacio e pepe perfection", likes: 2134, comments: 156 },
      { id: "ven3", name: "Gjelina", concept: "California", neighborhood: "Venice", address: "1429 Abbot Kinney Blvd", coordinates: { latitude: 33.9889, longitude: -118.4712 }, primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Dec 2025" } },
      // Beverly Hills / Beverly Grove
      { id: "bh1", name: "Spago", concept: "California Fine Dining", neighborhood: "Beverly Hills", address: "176 N Canon Dr", coordinates: { latitude: 34.0702, longitude: -118.3989 }, primarySignal: { type: "permit", data: "Dining room and kitchen renovation", detail: "", date: "Issued Oct 2025" }, constructionCost: "$320K" },
      { id: "bh2", name: "Matsuhisa", concept: "Japanese-Peruvian", neighborhood: "Beverly Hills", address: "129 N La Cienega Blvd", coordinates: { latitude: 34.0712, longitude: -118.3756 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "bh3", name: "Wally's", concept: "Wine Bar & Cheese", neighborhood: "Beverly Hills", address: "447 N Canon Dr", coordinates: { latitude: 34.0734, longitude: -118.3998 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "bg1", name: "Jon & Vinny's", concept: "Italian-American", neighborhood: "Beverly Grove", address: "412 N Fairfax Ave", coordinates: { latitude: 34.0798, longitude: -118.3612 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "jonandvinnys", postText: "Vodka rigatoni szn", likes: 3421, comments: 234 },
      { id: "bg2", name: "Animal", concept: "Offal & Meat", neighborhood: "Beverly Grove", address: "435 N Fairfax Ave", coordinates: { latitude: 34.0802, longitude: -118.3614 }, primarySignal: { type: "permit", data: "Commercial kitchen remodel", detail: "", date: "Issued Dec 2025" }, constructionCost: "$145K" },
      // Koreatown cluster
      { id: "kt1", name: "Park's BBQ", concept: "Premium KBBQ", neighborhood: "Koreatown", address: "955 S Vermont Ave", coordinates: { latitude: 34.0567, longitude: -118.2912 }, primarySignal: { type: "permit", data: "Ventilation and exhaust system upgrade", detail: "", date: "Issued Dec 2025" }, constructionCost: "$185K" },
      { id: "kt2", name: "Quarters Korean BBQ", concept: "All-You-Can-Eat KBBQ", neighborhood: "Koreatown", address: "3465 W 6th St", coordinates: { latitude: 34.0635, longitude: -118.2989 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Jan 2026" } },
      { id: "kt3", name: "Sun Nong Dan", concept: "Galbi-Jjim", neighborhood: "Koreatown", address: "3470 W 6th St", coordinates: { latitude: 34.0634, longitude: -118.2995 }, primarySignal: { type: "instagram", data: "", detail: "", date: "3h ago" }, handle: "sunnongdan", postText: "24hr braised short rib 🔥", likes: 2876, comments: 198 },
      { id: "kt4", name: "Kobawoo House", concept: "Bossam & Jokbal", neighborhood: "Koreatown", address: "698 S Vermont Ave", coordinates: { latitude: 34.0612, longitude: -118.2914 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "kt5", name: "Hangari Kalguksu", concept: "Hand-Cut Noodles", neighborhood: "Koreatown", address: "3470 W 6th St", coordinates: { latitude: 34.0632, longitude: -118.3012 }, primarySignal: { type: "permit", data: "Interior tenant improvement", detail: "", date: "Issued Jan 2026" }, constructionCost: "$62K" },
      { id: "kt6", name: "Soban", concept: "Korean Home Cooking", neighborhood: "Koreatown", address: "4001 W Olympic Blvd", coordinates: { latitude: 34.0534, longitude: -118.3078 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Dec 2025" }, entityName: "Soban LA LLC" },
      { id: "kt7", name: "Genwa", concept: "Upscale KBBQ", neighborhood: "Koreatown", address: "5115 Wilshire Blvd", coordinates: { latitude: 34.0623, longitude: -118.3234 }, primarySignal: { type: "abc", data: "Type 47 pending", detail: "On-sale general liquor", date: "Applied Jan 2026" } },
      { id: "kt8", name: "BCD Tofu House", concept: "Soon Tofu", neighborhood: "Koreatown", address: "3575 Wilshire Blvd", coordinates: { latitude: 34.0618, longitude: -118.3045 }, primarySignal: { type: "permit", data: "Kitchen equipment upgrade", detail: "", date: "Issued Nov 2025" }, constructionCost: "$78K" },
      { id: "kt9", name: "Ham Ji Park", concept: "Pork Neck Stew", neighborhood: "Koreatown", address: "3407 W 6th St", coordinates: { latitude: 34.0637, longitude: -118.2967 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "hamjipark_la", postText: "Gamjatang weather ❄️", likes: 1234, comments: 87 },
      { id: "kt10", name: "Ondal 2", concept: "24hr Korean", neighborhood: "Koreatown", address: "4566 W Washington Blvd", coordinates: { latitude: 34.0412, longitude: -118.3123 }, primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Feb 2026" } },
      { id: "kt11", name: "Yuchun", concept: "Cold Noodles", neighborhood: "Koreatown", address: "3185 W Olympic Blvd", coordinates: { latitude: 34.0534, longitude: -118.2967 }, primarySignal: { type: "permit", data: "Interior renovation", detail: "", date: "Issued Dec 2025" }, constructionCost: "$45K" },
      { id: "kt12", name: "Mapo Kkak Du Gi", concept: "Kimchi Stew", neighborhood: "Koreatown", address: "3611 W 6th St", coordinates: { latitude: 34.0631, longitude: -118.3034 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Jan 2026" }, entityName: "Mapo Inc." },
      // More dispersed throughout LA
      { id: "d1", name: "Pizzeria Mozza", concept: "Neapolitan Pizza", neighborhood: "Hancock Park", address: "641 N Highland Ave", coordinates: { latitude: 34.0834, longitude: -118.3389 }, primarySignal: { type: "permit", data: "Pizza oven replacement and kitchen upgrade", detail: "", date: "Issued Dec 2025" }, constructionCost: "$165K" },
      { id: "d2", name: "Providence", concept: "Seafood Fine Dining", neighborhood: "Hollywood", address: "5955 Melrose Ave", coordinates: { latitude: 34.0833, longitude: -118.3234 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Jan 2026" } },
      { id: "d3", name: "Chi Spacca", concept: "Meat-Focused Italian", neighborhood: "Hancock Park", address: "6610 Melrose Ave", coordinates: { latitude: 34.0835, longitude: -118.3412 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "d4", name: "Petty Cash", concept: "Modern Taqueria", neighborhood: "Beverly", address: "7360 Beverly Blvd", coordinates: { latitude: 34.0756, longitude: -118.3512 }, primarySignal: { type: "instagram", data: "", detail: "", date: "5h ago" }, handle: "pettycash_la", postText: "Mezcal flight Fridays 🥃", likes: 876, comments: 62 },
      { id: "d5", name: "Fundamental LA", concept: "New American", neighborhood: "Westwood", address: "1303 Westwood Blvd", coordinates: { latitude: 34.0534, longitude: -118.4412 }, primarySignal: { type: "permit", data: "Restaurant build-out", detail: "", date: "Issued Jan 2026" }, constructionCost: "$95K" },
      { id: "d6", name: "Tsujita LA", concept: "Tsukemen Ramen", neighborhood: "Sawtelle", address: "2057 Sawtelle Blvd", coordinates: { latitude: 34.0389, longitude: -118.4423 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Dec 2025" }, entityName: "Tsujita West LLC" },
      { id: "d7", name: "Langer's Deli", concept: "Jewish Deli", neighborhood: "Westlake", address: "704 S Alvarado St", coordinates: { latitude: 34.0567, longitude: -118.2756 }, primarySignal: { type: "permit", data: "Kitchen and dining renovation", detail: "", date: "Issued Nov 2025" }, constructionCost: "$55K" },
      { id: "d8", name: "El Compadre", concept: "Mexican Cantina", neighborhood: "East Hollywood", address: "7408 Sunset Blvd", coordinates: { latitude: 34.0978, longitude: -118.3512 }, primarySignal: { type: "abc", data: "Type 47 approved", detail: "On-sale general liquor", date: "Approved Dec 2025" } },
      { id: "d9", name: "Sonoratown", concept: "Sonoran Tacos", neighborhood: "DTLA", address: "208 E 8th St", coordinates: { latitude: 34.0412, longitude: -118.2534 }, primarySignal: { type: "instagram", data: "", detail: "", date: "2d ago" }, handle: "sonoratown", postText: "Sobaquera flour tortillas", likes: 1567, comments: 112 },
      { id: "d10", name: "Musso & Frank", concept: "Classic American", neighborhood: "Hollywood", address: "6667 Hollywood Blvd", coordinates: { latitude: 34.1016, longitude: -118.3345 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "d11", name: "AOC", concept: "Mediterranean Wine Bar", neighborhood: "Beverly Grove", address: "8700 W 3rd St", coordinates: { latitude: 34.0723, longitude: -118.3789 }, primarySignal: { type: "permit", data: "Outdoor patio construction", detail: "", date: "Issued Dec 2025" }, constructionCost: "$125K" },
      { id: "d12", name: "Baco Mercat", concept: "Mediterranean", neighborhood: "DTLA", address: "408 S Main St", coordinates: { latitude: 34.0489, longitude: -118.2512 }, primarySignal: { type: "sos", data: "New corporation", detail: "", date: "Filed Jan 2026" }, entityName: "Baco DTLA Inc." },
      { id: "d13", name: "HomeState", concept: "Texas Tacos", neighborhood: "Highland Park", address: "5922 N Figueroa St", coordinates: { latitude: 34.1234, longitude: -118.1923 }, primarySignal: { type: "instagram", data: "", detail: "", date: "4h ago" }, handle: "homestate", postText: "Brisket taco Tuesday!", likes: 945, comments: 67 },
      { id: "d14", name: "Holbox", concept: "Mariscos", neighborhood: "Mercado La Paloma", address: "3655 S Grand Ave", coordinates: { latitude: 34.0178, longitude: -118.2789 }, primarySignal: { type: "permit", data: "Market stall build-out", detail: "", date: "Issued Jan 2026" }, constructionCost: "$42K" },
      { id: "d15", name: "Sticky Rice", concept: "Thai Isaan", neighborhood: "Thai Town", address: "4018 Sunset Blvd", coordinates: { latitude: 34.0912, longitude: -118.2823 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
      { id: "d16", name: "Pann's", concept: "Soul Food Diner", neighborhood: "Ladera Heights", address: "6710 La Tijera Blvd", coordinates: { latitude: 33.9789, longitude: -118.3678 }, primarySignal: { type: "abc", data: "Type 41 approved", detail: "On-sale beer and wine", date: "Approved Dec 2025" } },
      { id: "d17", name: "Jitlada", concept: "Southern Thai", neighborhood: "Thai Town", address: "5233 Sunset Blvd", coordinates: { latitude: 34.0945, longitude: -118.3023 }, primarySignal: { type: "instagram", data: "", detail: "", date: "1d ago" }, handle: "jitlada_la", postText: "Crying tiger 🌶️🌶️🌶️", likes: 2134, comments: 156 },
      { id: "d18", name: "Versailles", concept: "Cuban", neighborhood: "Mar Vista", address: "10319 Venice Blvd", coordinates: { latitude: 34.0089, longitude: -118.4123 }, primarySignal: { type: "permit", data: "Interior tenant improvement", detail: "", date: "Issued Nov 2025" }, constructionCost: "$72K" },
      { id: "d19", name: "El Chato", concept: "Tijuana Tacos", neighborhood: "Olympic Park", address: "5300 W Olympic Blvd", coordinates: { latitude: 34.0512, longitude: -118.3423 }, primarySignal: { type: "sos", data: "New LLC", detail: "", date: "Filed Dec 2025" }, entityName: "El Chato LA LLC" },
      { id: "d20", name: "Carnitas El Momo", concept: "Michoacan Carnitas", neighborhood: "Cypress Park", address: "3515 N Figueroa St", coordinates: { latitude: 34.0989, longitude: -118.2012 }, primarySignal: { type: "health", data: "Pre-opening scheduled", detail: "", date: "Scheduled Feb 2026" } },
      { id: "d21", name: "Guisados", concept: "Braised Tacos", neighborhood: "Boyle Heights", address: "2100 E Cesar Chavez Ave", coordinates: { latitude: 34.0534, longitude: -118.2134 }, primarySignal: { type: "permit", data: "Kitchen equipment installation", detail: "", date: "Issued Jan 2026" }, constructionCost: "$58K" },
      { id: "d22", name: "Meals by Genet", concept: "Ethiopian", neighborhood: "Little Ethiopia", address: "1053 S Fairfax Ave", coordinates: { latitude: 34.0567, longitude: -118.3623 }, primarySignal: { type: "abc", data: "Type 41 pending", detail: "On-sale beer and wine", date: "Applied Jan 2026" } },
      { id: "d23", name: "Rossoblu", concept: "Bolognese", neighborhood: "DTLA", address: "1124 San Julian St", coordinates: { latitude: 34.0423, longitude: -118.2478 }, primarySignal: { type: "instagram", data: "", detail: "", date: "6h ago" }, handle: "rossoblula", postText: "Tortellini en brodo season", likes: 1456, comments: 98 },
      { id: "d24", name: "Chengdu Taste", concept: "Sichuan", neighborhood: "Alhambra", address: "828 W Valley Blvd", coordinates: { latitude: 34.0889, longitude: -118.1356 }, primarySignal: { type: "permit", data: "Restaurant build-out", detail: "", date: "Issued Dec 2025" }, constructionCost: "$88K" },
      { id: "d25", name: "Burritos La Palma", concept: "Sonoran Burritos", neighborhood: "Santa Ana", address: "726 S Atlantic Blvd", coordinates: { latitude: 34.0412, longitude: -118.1278 }, primarySignal: { type: "health", data: "Grade A", detail: "A", date: "Inspected Jan 2026" } },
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
