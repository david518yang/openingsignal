"use client";

import { memo, useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  territoryLabelPoints,
  type ClientCoverageArea,
} from "./coverage-ui-helpers";
import styles from "./coverage.module.css";

type BBox = [number, number, number, number];

type Point = [number, number];

const MAPBOX_TOKEN =
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN ||
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

// In-memory GeoJSON cache keyed by area.id (each split file is ~5-190 KB raw, ~1-40 KB gz)
const areaGeoCache = new Map<string, Promise<GeoJSON.FeatureCollection>>();
const cityGeoCache = new Map<string, Promise<GeoJSON.FeatureCollection>>();

function fetchCachedGeoJson(
  cache: Map<string, Promise<GeoJSON.FeatureCollection>>,
  key: string,
  url: string,
): Promise<GeoJSON.FeatureCollection> {
  const existing = cache.get(key);

  if (existing) return existing;

  const req = fetch(url)
    .then((res) => (res.ok ? (res.json() as Promise<GeoJSON.FeatureCollection>) : EMPTY_FC))
    .catch(() => EMPTY_FC);

  cache.set(key, req);

  return req;
}

function centerOfBBox(bbox: BBox): Point {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

function makeAllPointFeatures(area: ClientCoverageArea): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: area.zipPoints.map((point) => ({
      type: "Feature",
      properties: { zip: point.zip },
      geometry: {
        type: "Point",
        coordinates: [point.lon, point.lat],
      },
    })),
  };
}

function makeTerritoryLabelFeatures(
  area: ClientCoverageArea,
  activeTerritoryId: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: territoryLabelPoints(area, activeTerritoryId).map((point) => ({
      type: "Feature",
      properties: { id: point.id, label: point.name, rank: point.rank },
      geometry: {
        type: "Point",
        coordinates: [point.lon, point.lat],
      },
    })),
  };
}

function hideBaseMapLabels(map: mapboxgl.Map) {
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type === "symbol") {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}

const requiredCoverageMapLayers = [
  "coverage-fill",
  "coverage-line",
  "territory-fill",
  "territory-line",
  "zip-points",
  "territory-label",
];

function isCoverageMapReady(map: mapboxgl.Map) {
  return (
    map.isStyleLoaded() &&
    Boolean(map.getSource("zip-centroids")) &&
    requiredCoverageMapLayers.every((layerId) => Boolean(map.getLayer(layerId)))
  );
}

function coverageFitPadding(map: mapboxgl.Map, tight: boolean) {
  const { width, height } = map.getContainer().getBoundingClientRect();
  const minSide = Math.min(width, height);

  if (minSide < 2) return 0;
  const cap = tight ? 48 : 36;

  return Math.round(Math.max(16, Math.min(cap, minSide * (tight ? 0.12 : 0.09))));
}

function fitCoverageMap(
  map: mapboxgl.Map,
  bbox: BBox,
  options: { duration: number; tight?: boolean },
) {
  const { width, height } = map.getContainer().getBoundingClientRect();

  if (width < 2 || height < 2) return false;

  map.fitBounds(bbox, {
    duration: options.duration,
    easing: (time) => 1 - (1 - time) ** 3,
    essential: true,
    padding: coverageFitPadding(map, Boolean(options.tight)),
  });

  return true;
}

const CoverageMap = memo(function CoverageMap({
  activeTerritoryId,
  activeZips,
  area,
  zoomTerritoryId,
  onTerritoryClick,
  onTerritoryHover,
}: {
  activeTerritoryId: string | null;
  activeZips: string[];
  area: ClientCoverageArea;
  /** Explicit clicked territory id that should trigger camera fitBounds (null on hover). */
  zoomTerritoryId: string | null;
  onTerritoryClick: (territoryId: string) => void;
  onTerritoryHover: (territoryId: string) => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const hoveredTerritoryIdRef = useRef<string | null>(null);
  const loadedAreaIdRef = useRef<string | null>(null);

  const pendingFitRef = useRef<{
    bbox: BBox;
    duration: number;
    tight: boolean;
  } | null>(null);

  const onTerritoryClickRef = useRef(onTerritoryClick);
  const onTerritoryHoverRef = useRef(onTerritoryHover);
  const [mapReadyTick, setMapReadyTick] = useState(0);
  const [mapUnavailable, setMapUnavailable] = useState(false);

  useEffect(() => {
    onTerritoryClickRef.current = onTerritoryClick;
  }, [onTerritoryClick]);

  useEffect(() => {
    onTerritoryHoverRef.current = onTerritoryHover;
  }, [onTerritoryHover]);

  useEffect(() => {
    const container = mapContainerRef.current;

    if (!container) return;

    let cancelled = false;
    let map: mapboxgl.Map | null = null;
    let lastWidth = 0;
    let lastHeight = 0;

    const observer = new ResizeObserver((entries) => {
      const current = mapRef.current;

      if (!current) return;
      const size = entries[0]?.contentRect;
      const width = size?.width ?? 0;
      const height = size?.height ?? 0;
      const wasInvalid = lastWidth < 2 || lastHeight < 2;

      const sizeChanged =
        Math.abs(width - lastWidth) > 8 || Math.abs(height - lastHeight) > 8;

      lastWidth = width;
      lastHeight = height;
      current.resize();

      if (
        (wasInvalid || sizeChanged) &&
        width >= 2 &&
        height >= 2 &&
        pendingFitRef.current
      ) {
        const pending = pendingFitRef.current;
        fitCoverageMap(current, pending.bbox, {
          duration: 0,
          tight: pending.tight,
        });
      }
    });

    observer.observe(container);

    const frame = window.requestAnimationFrame(() => {
      if (cancelled || !mapContainerRef.current) return;

      mapboxgl.accessToken = MAPBOX_TOKEN;
      const [lon, lat] = centerOfBBox(area.bbox);

      try {
        if (!mapboxgl.supported()) {
          setMapUnavailable(true);

          return;
        }

        map = new mapboxgl.Map({
          attributionControl: false,
          boxZoom: false,
          center: [lon, lat],
          container: mapContainerRef.current,
          doubleClickZoom: false,
          dragPan: false,
          dragRotate: false,
          failIfMajorPerformanceCaveat: false,
          keyboard: false,
          pitchWithRotate: false,
          scrollZoom: false,
          style: "mapbox://styles/mapbox/light-v11",
          touchPitch: false,
          touchZoomRotate: false,
          zoom: 8,
        });
      } catch {
        setMapUnavailable(true);

        return;
      }

      if (!map) return;

      const created = map;
      mapRef.current = created;

      // Kick off only the active area's split GeoJSONs immediately in parallel with map style load
      const initialAreaId = area.id;

      const initialAreaGeoPromise = fetchCachedGeoJson(
        areaGeoCache,
        initialAreaId,
        `/data/coverage/areas/${initialAreaId}.geojson`,
      );

      const initialCityGeoPromise = fetchCachedGeoJson(
        cityGeoCache,
        initialAreaId,
        `/data/coverage/cities/${initialAreaId}.geojson`,
      );

      created.on("load", async () => {
        if (cancelled) return;
        hideBaseMapLabels(created);
        created.resize();

        const [areaGeo, cityGeo] = await Promise.all([
          initialAreaGeoPromise,
          initialCityGeoPromise,
        ]);

        if (cancelled || mapRef.current !== created) return;
        loadedAreaIdRef.current = initialAreaId;

        created.addSource("coverage-boundaries", {
          type: "geojson",
          data: areaGeo,
          promoteId: "id",
        });
        created.addSource("territory-boundaries", {
          type: "geojson",
          data: cityGeo,
          promoteId: "id",
        });
        created.addSource("zip-centroids", {
          type: "geojson",
          data: makeAllPointFeatures(area),
        });
        created.addSource("territory-label-points", {
          type: "geojson",
          data: makeTerritoryLabelFeatures(area, activeTerritoryId),
        });

        created.addLayer({
          id: "coverage-fill",
          type: "fill",
          source: "coverage-boundaries",
          paint: {
            "fill-color": "#d8ead8",
            "fill-opacity": 0.32,
          },
        });

        created.addLayer({
          id: "coverage-line",
          type: "line",
          source: "coverage-boundaries",
          paint: {
            "line-color": "#157a45",
            "line-opacity": 0.72,
            "line-width": 1.6,
          },
        });

        created.addLayer({
          id: "territory-fill",
          type: "fill",
          source: "territory-boundaries",
          paint: {
            "fill-color": "#1f9d57",
            "fill-opacity": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              0.34,
              0.08,
            ],
          },
        });

        created.addLayer({
          id: "territory-line",
          type: "line",
          source: "territory-boundaries",
          paint: {
            "line-color": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              "#157a45",
              "#6f9575",
            ],
            "line-opacity": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              1,
              0.45,
            ],
            "line-width": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              2.4,
              1,
            ],
          },
        });

        created.addLayer({
          id: "zip-points",
          type: "circle",
          source: "zip-centroids",
          paint: {
            "circle-color": "#16281d",
            "circle-opacity": 0.42,
            "circle-radius": 2.2,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-opacity": 0.72,
            "circle-stroke-width": 0.6,
          },
        });

        created.addLayer({
          id: "territory-label",
          type: "symbol",
          source: "territory-label-points",
          layout: {
            "text-field": ["get", "label"],
            "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"],
            "text-size": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              12,
              10.5,
            ],
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-padding": 2,
            "symbol-sort-key": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              0,
              ["get", "rank"],
            ],
            "text-offset": [0, 0.1],
          },
          paint: {
            "text-color": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              "#16281d",
              "#496052",
            ],
            "text-halo-color": "#ffffff",
            "text-halo-width": 1.6,
            "text-opacity": [
              "case",
              ["==", ["get", "id"], activeTerritoryId ?? ""],
              1,
              0.84,
            ],
          },
        });

        pendingFitRef.current = {
          bbox: area.bbox,
          duration: 0,
          tight: false,
        };
        fitCoverageMap(created, area.bbox, { duration: 0 });
        setMapReadyTick((tick) => tick + 1);
      });

      created.on("mousemove", "territory-fill", (event) => {
        const territoryId = event.features?.[0]?.properties?.id;

        if (typeof territoryId === "string") {
          created.getCanvas().style.cursor = "pointer";

          if (hoveredTerritoryIdRef.current !== territoryId) {
            hoveredTerritoryIdRef.current = territoryId;
            onTerritoryHoverRef.current(territoryId);
          }
        }
      });

      created.on("mouseleave", "territory-fill", () => {
        hoveredTerritoryIdRef.current = null;
        created.getCanvas().style.cursor = "default";
      });

      created.on("click", "territory-fill", (event) => {
        const territoryId = event.features?.[0]?.properties?.id;

        if (typeof territoryId === "string") {
          onTerritoryClickRef.current(territoryId);
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      map?.remove();
      mapRef.current = null;
      loadedAreaIdRef.current = null;
      container.replaceChildren();
    };
    // The map instance is created once; source data & styles sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Effect 1: Sync GeoJSON sources & area bounds ONLY when `area.id` changes.
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !isCoverageMapReady(map)) return;

    if (loadedAreaIdRef.current === area.id) return;

    let stale = false;
    void Promise.all([
      fetchCachedGeoJson(areaGeoCache, area.id, `/data/coverage/areas/${area.id}.geojson`),
      fetchCachedGeoJson(cityGeoCache, area.id, `/data/coverage/cities/${area.id}.geojson`),
    ]).then(([areaGeo, cityGeo]) => {
      if (stale || mapRef.current !== map || !isCoverageMapReady(map)) return;
      loadedAreaIdRef.current = area.id;
      (map.getSource("coverage-boundaries") as mapboxgl.GeoJSONSource | undefined)?.setData(areaGeo);
      (map.getSource("territory-boundaries") as mapboxgl.GeoJSONSource | undefined)?.setData(cityGeo);
      (map.getSource("zip-centroids") as mapboxgl.GeoJSONSource | undefined)?.setData(
        makeAllPointFeatures(area),
      );
      (map.getSource("territory-label-points") as mapboxgl.GeoJSONSource | undefined)?.setData(
        makeTerritoryLabelFeatures(area, null),
      );
      map.stop();
      pendingFitRef.current = { bbox: area.bbox, duration: 480, tight: false };
      fitCoverageMap(map, area.bbox, { duration: 480, tight: false });
    });

    return () => {
      stale = true;
    };
  }, [area, mapReadyTick]);

  // Effect 2: Lightweight GPU paint/expression highlight on hover/focus — ZERO `setData()` rebuilds!
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !isCoverageMapReady(map)) return;

    const targetId = activeTerritoryId ?? "";
    map.setPaintProperty("territory-fill", "fill-opacity", [
      "case",
      ["==", ["get", "id"], targetId],
      0.34,
      0.08,
    ]);
    map.setPaintProperty("territory-line", "line-color", [
      "case",
      ["==", ["get", "id"], targetId],
      "#157a45",
      "#6f9575",
    ]);
    map.setPaintProperty("territory-line", "line-opacity", [
      "case",
      ["==", ["get", "id"], targetId],
      1,
      0.45,
    ]);
    map.setPaintProperty("territory-line", "line-width", [
      "case",
      ["==", ["get", "id"], targetId],
      2.4,
      1,
    ]);
    map.setPaintProperty("territory-label", "text-color", [
      "case",
      ["==", ["get", "id"], targetId],
      "#16281d",
      "#496052",
    ]);
    map.setPaintProperty("territory-label", "text-opacity", [
      "case",
      ["==", ["get", "id"], targetId],
      1,
      0.84,
    ]);
    map.setPaintProperty(
      "zip-points",
      "circle-opacity",
      activeZips.length > 0
        ? ["case", ["in", ["get", "zip"], ["literal", activeZips]], 0.42, 0.14]
        : 0.42,
    );
  }, [activeTerritoryId, activeZips, mapReadyTick]);

  // Effect 3: Camera zoom ONLY when a territory is explicitly clicked (not on pointer hover).
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !isCoverageMapReady(map) || !zoomTerritoryId) return;
    const territory = area.territories.find((t) => t.id === zoomTerritoryId);

    if (!territory) return;
    map.stop();
    pendingFitRef.current = { bbox: territory.bbox, duration: 600, tight: true };
    fitCoverageMap(map, territory.bbox, { duration: 600, tight: true });
  }, [area, zoomTerritoryId, mapReadyTick]);

  return (
    <div
      className={styles.mapCanvas}
      ref={mapContainerRef}
      role="img"
      aria-label={`${area.name} coverage map`}
    >
      {mapUnavailable ? (
        <div className={styles.mapFallback}>
          <strong>{area.name}</strong>
          <span>{area.zipPoints.length} ZIP areas covered</span>
        </div>
      ) : null}
    </div>
  );
});

export default CoverageMap;
