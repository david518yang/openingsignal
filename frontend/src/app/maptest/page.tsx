"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

export default function MapTest() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log("Creating map with token:", MAPBOX_TOKEN.substring(0, 20) + "...");

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mapInstance = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v11",
      center: [-118.2437, 34.0522],
      zoom: 10,
    });

    map.current = mapInstance;

    mapInstance.on("load", () => {
      console.log("Map loaded!");
    });

    mapInstance.on("error", (e) => {
      console.error("Map error:", e);
    });

    // Log all network activity
    mapInstance.on("data", (e: any) => {
      console.log("Data event:", e.dataType, e.sourceId || "");
    });

    return () => {
      mapInstance.remove();
      map.current = null;
    };
  }, []);

  return (
    <div className="w-screen h-screen">
      <div ref={mapContainer} className="w-full h-full" />
    </div>
  );
}
