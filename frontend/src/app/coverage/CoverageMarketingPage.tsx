"use client";

import {
  type CSSProperties,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowDown, ArrowRight, X } from "lucide-react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import Header from "@/components/landing/Header";
import {
  type CoverageArea,
  type CoverageTerritory,
} from "@/components/landing/coverage-data";
import {
  areaForName,
  areasForState,
  comingSoonByState,
  coverageStatusCopy,
  leadCountLine,
  metroLine,
  resolvedStateGroups,
  territoryLabelPoints,
  type ComingSoonState,
  type StateGroup,
} from "./coverage-groups";
import CoverageStateDetails from "./CoverageStateDetails";
import {
  coverageStatePath,
  coverageStates,
  stateH1,
  stateLeadTotals,
  stateMetaTitle,
  stateSlug,
  type StateLeadTotals,
} from "./coverage-states";
import type { AreaLeadCounts } from "@/lib/coverage-live-counts";
import { getSupabaseClient } from "@/lib/supabase-client";
import styles from "./coverage.module.css";

type BBox = [number, number, number, number];

type Point = [number, number];

type CoverageRequestStatus = "idle" | "submitting" | "sent";

type CoverageRequestStep = "area" | "email";

const coverageRequestDismissedKey = "coverage-request-dismissed";

const MAPBOX_TOKEN =
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN ||
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

// Only states whose areas exist in coverage-data.ts get a tab (including
// expansion metros the generator promoted onto the map).
const stateGroups: StateGroup[] = resolvedStateGroups();

// Expansion metros still under the listing threshold: named only, no map.
const comingSoonStates: ComingSoonState[] = comingSoonByState();

const comingSoonMetroLine = comingSoonStates
  .flatMap((group) => group.metros.map((metro) => metro.name))
  .join(", ");

// public/icons/states/outline-<state>.svg (scripts/generate-state-outlines.mjs);
// the unit test checks one exists for every state tab.
function stateOutlineIconPath(stateId: string) {
  return `/icons/states/outline-${stateId.toLowerCase()}.svg`;
}

const countyNames: Record<string, string> = {
  "Orange County (Orlando)": "Orange County",
  "Denver Metro": "Denver, Arapahoe, Jefferson, Douglas, Adams counties",
  "Colorado Springs": "El Paso County",
  "Front Range North": "Boulder, Larimer, Weld counties",
  "Indianapolis Metro": "Marion County, Hamilton County, Hendricks County",
  "Fort Wayne": "Allen County",
  "Other Indiana Cities": "Lafayette, Evansville, South Bend",
  "Upstate New York": "Buffalo, Rochester, Albany, Syracuse",
  "Long Island & Hudson Valley": "Nassau, Suffolk, Westchester, Rockland counties",
  "Inland Empire": "Riverside County, San Bernardino County",
  "Sacramento Valley": "Sacramento County, Placer County, Yolo County",
  "East Bay": "Alameda County, Contra Costa County",
  "Central Coast": "Santa Barbara County, San Luis Obispo County",
  "Kern & South Valley": "Kern County, Tulare County",
  "North Bay": "Sonoma County, Marin County",
  "Antelope Valley": "Lancaster, Palmdale",
  Atlanta: "Fulton, DeKalb, Cobb counties",
  "Austin Metro": "Travis County, Williamson County",
  "Dallas-Fort Worth": "Dallas, Tarrant, Collin, Denton counties",
  Chicago: "City of Chicago",
  "Chicago Suburbs": "Evanston, Oak Park, Skokie, Cicero, DuPage",
  Houston: "Harris, Fort Bend, Montgomery counties",
  Nashville: "Davidson County",
  Louisville: "Jefferson County",
  Cincinnati: "Hamilton County",
  "New York City":
    "New York County, Kings County, Queens County, Bronx County, Richmond County",
  "San Antonio": "Bexar County, Comal County",
  "Tampa Bay": "Hillsborough, Pinellas, Pasco counties",
  "Orlando / Central Florida": "Orange, Osceola, Seminole, Lake counties",
  "Southwest & First Coast": "Jacksonville, Sarasota, Bradenton, Naples, Stuart",
  "New Orleans": "Orleans, Jefferson, Lafayette parishes",
};

// Largest cities first (2020 Census population); unlisted cities sort by name.
const citySizeOrder: Record<string, string[]> = {
  "Los Angeles County": [
    "Los Angeles",
    "Long Beach",
    "Santa Clarita",
    "Glendale",
    "Pomona",
    "Torrance",
    "Pasadena",
    "Downey",
    "West Covina",
    "Norwalk",
    "Burbank",
    "Inglewood",
    "El Monte",
    "Compton",
    "Whittier",
    "Alhambra",
    "Lakewood",
    "Hawthorne",
    "Bellflower",
    "Santa Monica",
    "Redondo Beach",
    "Gardena",
    "Arcadia",
    "Rosemead",
    "Culver City",
    "Claremont",
    "Monrovia",
    "San Gabriel",
    "Manhattan Beach",
    "Hermosa Beach",
    "El Segundo",
  ],
  "Orange County": [
    "Anaheim",
    "Santa Ana",
    "Irvine",
    "Huntington Beach",
    "Garden Grove",
    "Fullerton",
    "Orange",
    "Costa Mesa",
    "Mission Viejo",
    "Newport Beach",
    "Laguna Niguel",
    "Rancho Santa Margarita",
    "Aliso Viejo",
    "Dana Point",
  ],
  "San Diego County": [
    "San Diego",
    "Chula Vista",
    "Oceanside",
    "Escondido",
    "Carlsbad",
    "El Cajon",
    "Vista",
    "San Marcos",
    "Encinitas",
    "National City",
    "La Mesa",
    "Santee",
    "Spring Valley",
  ],
  "East Bay": [
    "Oakland",
    "Fremont",
    "Hayward",
    "Concord",
    "Berkeley",
    "Antioch",
    "Richmond",
    "San Leandro",
    "Alameda",
    "Walnut Creek",
    "Pleasant Hill",
  ],
  "Santa Clara County": [
    "San Jose",
    "Sunnyvale",
    "Santa Clara",
    "Mountain View",
    "Palo Alto",
    "Cupertino",
    "Gilroy",
    "Campbell",
    "Los Gatos",
  ],
  "San Mateo County": [
    "Daly City",
    "San Mateo",
    "Redwood City",
    "South San Francisco",
    "San Bruno",
  ],
  "Inland Empire": [
    "Riverside",
    "San Bernardino",
    "Rancho Cucamonga",
    "Ontario",
    "Corona",
    "Temecula",
    "Murrieta",
    "Menifee",
    "Chino",
    "Palm Springs",
  ],
  "Ventura County": [
    "Oxnard",
    "Thousand Oaks",
    "Simi Valley",
    "Ventura",
    "Camarillo",
  ],
  "Central Coast": [
    "Santa Maria",
    "Santa Barbara",
    "San Luis Obispo",
    "Lompoc",
    "Goleta",
    "Paso Robles",
    "Atascadero",
    "Arroyo Grande",
    "Carpinteria",
  ],
  "Kern & South Valley": [
    "Bakersfield",
    "Visalia",
    "Tulare",
    "Porterville",
    "Delano",
    "Ridgecrest",
    "Wasco",
    "Tehachapi",
  ],
  "Antelope Valley": ["Lancaster", "Palmdale"],
  "North Bay": [
    "Santa Rosa",
    "San Rafael",
    "Petaluma",
    "Novato",
    "Rohnert Park",
    "Mill Valley",
    "Sonoma",
  ],
  "Sacramento Valley": ["Sacramento", "Elk Grove", "Roseville", "Folsom", "Davis"],
  "Dallas-Fort Worth": [
    "Dallas",
    "Fort Worth",
    "Arlington",
    "Plano",
    "Irving",
    "Frisco",
    "McKinney",
    "Denton",
    "Celina",
  ],
  Houston: ["Houston", "Pasadena", "The Woodlands", "Sugar Land", "Conroe"],
  "Austin Metro": ["Austin", "Round Rock", "Cedar Park", "Georgetown"],
  "San Antonio": ["San Antonio", "New Braunfels"],
  "Miami-Dade County": [
    "Miami",
    "Hialeah",
    "Miami Beach",
    "Homestead",
    "North Miami",
    "Doral",
    "Coral Gables",
    "Aventura",
  ],
  "Tampa Bay": [
    "Tampa",
    "St. Petersburg",
    "Clearwater",
    "Brandon",
    "Largo",
    "Wesley Chapel",
    "Plant City",
    "Zephyrhills",
    "Port Richey",
  ],
  "Orlando / Central Florida": [
    "Orlando",
    "Kissimmee",
    "Sanford",
    "Clermont",
    "Winter Garden",
    "St. Cloud",
    "Oviedo",
    "Winter Park",
  ],
  "Southwest & First Coast": ["Jacksonville", "Sarasota", "Bradenton", "Naples", "Stuart"],
  "New York City": ["Brooklyn", "Queens", "Manhattan", "Bronx", "Staten Island"],
  "Long Island & Hudson Valley": [
    "Suffolk County",
    "Nassau County",
    "Westchester County",
    "Rockland County",
  ],
  "Upstate New York": ["Buffalo", "Rochester", "Syracuse", "Albany"],
  "Chicago Suburbs": [
    "Naperville",
    "Cicero",
    "Evanston",
    "Skokie",
    "Oak Park",
    "Lombard",
    "Elmhurst",
  ],
  Atlanta: ["Atlanta", "Sandy Springs", "Alpharetta", "Marietta", "Chamblee", "Decatur"],
  "King County": ["Seattle", "Bellevue", "Renton", "Kirkland", "Redmond"],
  "Denver Metro": [
    "Denver",
    "Aurora",
    "Lakewood",
    "Centennial",
    "Arvada",
    "Westminster",
    "Castle Rock",
    "Littleton",
    "Englewood",
  ],
  "Colorado Springs": ["Colorado Springs", "Fountain"],
  "Front Range North": ["Fort Collins", "Boulder", "Greeley", "Longmont", "Loveland"],
  "New Orleans": ["New Orleans", "Metairie", "Lafayette", "Kenner"],
  "Other Indiana Cities": ["Evansville", "South Bend", "Lafayette", "West Lafayette"],
};

const PREVIEW_TERRITORY_COUNT = 4;

function territoriesForDisplay(area: CoverageArea) {
  const order = citySizeOrder[area.name];

  if (!order) return area.territories;

  const rank = new Map(order.map((name, index) => [name, index]));

  return [...area.territories].sort((left, right) => {
    const leftRank = rank.get(left.name) ?? Number.MAX_SAFE_INTEGER;
    const rightRank = rank.get(right.name) ?? Number.MAX_SAFE_INTEGER;

    return leftRank - rightRank || left.name.localeCompare(right.name);
  });
}

function areaTruncatesCities(area: CoverageArea) {
  return area.id.startsWith("ca-");
}

function previewTerritoriesForArea(area: CoverageArea, expanded: boolean) {
  const territories = territoriesForDisplay(area);

  if (
    !areaTruncatesCities(area) ||
    expanded ||
    territories.length <= PREVIEW_TERRITORY_COUNT
  ) {
    return territories;
  }

  return territories.slice(0, PREVIEW_TERRITORY_COUNT);
}

function areaHasOverflowCities(area: CoverageArea) {
  return (
    areaTruncatesCities(area) &&
    territoriesForDisplay(area).length > PREVIEW_TERRITORY_COUNT
  );
}

function areaDescription(area: CoverageArea) {
  if (area.id === "nd-north-dakota" || area.id === "sd-south-dakota") {
    return "Statewide discovery · Early city coverage";
  }

  return (
    countyNames[area.name] ??
    territoriesForDisplay(area)
      .map((territory) => territory.name)
      .join(", ")
  );
}

function centerOfBBox(bbox: BBox): Point {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

function zipsForTerritory(area: CoverageArea, territory: CoverageTerritory) {
  const available = new Set(area.zipPoints.map((point) => point.zip));

  return territory.zips.filter((zip) => available.has(zip));
}

function previewZipsForTerritory(
  area: CoverageArea,
  territory: CoverageTerritory,
) {
  const territoryZips = new Set(territory.zips);
  const [centerLon, centerLat] = centerOfBBox(territory.bbox);

  const zips = area.zipPoints
    .filter((point) => territoryZips.has(point.zip))
    .sort((a, b) => {
      const aDistance = (a.lon - centerLon) ** 2 + (a.lat - centerLat) ** 2;
      const bDistance = (b.lon - centerLon) ** 2 + (b.lat - centerLat) ** 2;

      return aDistance - bDistance || a.zip.localeCompare(b.zip);
    })
    .map((point) => point.zip);

  const visibleZips = zips.slice(0, 3);
  const remainingCount = Math.max(0, territory.zips.length - visibleZips.length);

  if (visibleZips.length === 0) return "ZIP coverage pending";

  return remainingCount > 0
    ? `${visibleZips.join(" · ")} · +${remainingCount}`
    : visibleZips.join(" · ");
}

function makePointFeatures(area: CoverageArea, activeZips: Set<string>) {
  const hasActive = activeZips.size > 0;

  return {
    type: "FeatureCollection" as const,
    features: area.zipPoints.map((point) => ({
      type: "Feature" as const,
      properties: {
        zip: point.zip,
        active: activeZips.has(point.zip),
        dimmed: hasActive && !activeZips.has(point.zip),
      },
      geometry: {
        type: "Point" as const,
        coordinates: [point.lon, point.lat],
      },
    })),
  };
}

function makeTerritoryLabelFeatures(
  area: CoverageArea,
  activeTerritoryId: string | null,
) {
  return {
    type: "FeatureCollection" as const,
    features: territoryLabelPoints(area, activeTerritoryId).map((point) => ({
      type: "Feature" as const,
      properties: { id: point.id, label: point.name, rank: point.rank },
      geometry: {
        type: "Point" as const,
        coordinates: [point.lon, point.lat],
      },
    })),
  };
}

// The only text on this map is ours: one label per major city and the state.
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

function StateOutlineIcon({ stateId }: { stateId: string }) {
  const iconPath = stateOutlineIconPath(stateId);

  return (
    <span
      aria-hidden="true"
      className={styles.stateIcon}
      style={{ "--state-mask": `url("${iconPath}")` } as CSSProperties}
    />
  );
}

const GENERIC_HEADING = "Coverage across major metros and emerging markets";

const COVERAGE_TITLE = "Coverage | OpeningSignal";

/** State id for /coverage/<slug>, or null for /coverage and anything else. */
function stateIdForPath(pathname: string): string | null {
  const match = /^\/coverage\/([^/]+)\/?$/.exec(pathname);

  if (!match) return null;

  return coverageStates().find((state) => state.slug === match[1])?.id ?? null;
}

export default function CoverageMarketingPage({
  leadCounts,
  stateTotals,
  initialStateId,
}: {
  /** Live per-area counts from page.tsx; static coverage-data counts when absent. */
  leadCounts?: AreaLeadCounts;
  /** Per-state totals computed on the server, where each lead counts once. */
  stateTotals?: Record<string, StateLeadTotals>;
  /** Set on /coverage/<state>: that tab starts selected and the URL tracks the tab. */
  initialStateId?: string;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [selectedStateId, setSelectedStateId] = useState(initialStateId ?? stateGroups[0].id);
  /** Non-null once the URL names a state, so the heading names it too. */
  const [routeStateId, setRouteStateId] = useState<string | null>(initialStateId ?? null);
  const [showComingSoon, setShowComingSoon] = useState(false);

  const [collapsedAreaIds, setCollapsedAreaIds] = useState<
    Record<string, boolean>
  >({});

  const [expandedAreaId, setExpandedAreaId] = useState<string | null>(null);
  const territoryCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectedState =
    stateGroups.find((group) => group.id === selectedStateId) ?? stateGroups[0];

  const stateAreas = useMemo(
    () =>
      areasForState(selectedState).map((area) =>
        leadCounts?.[area.id] ? { ...area, leads: leadCounts[area.id] } : area,
      ),
    [selectedState, leadCounts],
  );

  const [selectedAreaName, setSelectedAreaName] = useState(stateAreas[0].name);

  const selectedArea =
    (stateAreas.some((area) => area.name === selectedAreaName)
      ? areaForName(selectedAreaName)
      : undefined) ?? stateAreas[0];

  const [activeTerritoryName, setActiveTerritoryName] = useState<string | null>(null);

  const activeTerritory = selectedArea.territories.find(
    (territory) => territory.name === activeTerritoryName,
  );

  const activeZips = useMemo(() => {
    if (activeTerritory) {
      return new Set(zipsForTerritory(selectedArea, activeTerritory));
    }

    return new Set<string>();
  }, [activeTerritory, selectedArea]);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();

      if (!supabase) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();

      setSession(session);
    };

    checkSession();
  }, []);

  function applyState(group: StateGroup) {
    const nextAreas = areasForState(group);
    const nextArea = nextAreas[0];

    setShowComingSoon(false);
    setSelectedStateId(group.id);
    setSelectedAreaName(nextArea.name);
    setActiveTerritoryName(null);
    setExpandedAreaId(null);
  }

  /** Tab click: select the state and move the URL to its page, without a reload. */
  function selectState(group: StateGroup) {
    applyState(group);
    setRouteStateId(group.id);

    const path = coverageStatePath(stateSlug(group.label));

    if (window.location.pathname !== path) window.history.pushState(null, "", path);

    document.title = stateMetaTitle(group);
  }

  // Back and forward between state URLs re-select the matching tab.
  useEffect(() => {
    function onPopState() {
      const id = stateIdForPath(window.location.pathname);
      const group = stateGroups.find((candidate) => candidate.id === id) ?? stateGroups[0];

      applyState(group);
      setRouteStateId(id);
      document.title = id ? stateMetaTitle(group) : COVERAGE_TITLE;
    }

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function toggleAreaCities(area: CoverageArea) {
    setSelectedAreaName(area.name);

    if (area.name !== selectedAreaName) {
      setActiveTerritoryName(null);
    }

    setExpandedAreaId((current) => (current === area.id ? null : area.id));
  }

  function toggleCoverageArea(area: CoverageArea) {
    setSelectedAreaName(area.name);
    setActiveTerritoryName(null);
    setCollapsedAreaIds((current) => ({
      ...current,
      [area.id]: !current[area.id],
    }));
  }

  function previewCoverageArea(area: CoverageArea) {
    setSelectedAreaName(area.name);
    setActiveTerritoryName(null);
  }

  function focusTerritory(territory: CoverageTerritory) {
    setActiveTerritoryName(territory.name);
  }

  function revealTerritoryCard(territoryId: string) {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        territoryCardRefs.current[territoryId]?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      });
    });
  }

  function focusTerritoryById(territoryId: string) {
    focusTerritoryByIdWithOptions(territoryId, { revealCard: true });
  }

  function previewTerritoryById(territoryId: string) {
    focusTerritoryByIdWithOptions(territoryId, { revealCard: false });
  }

  function focusTerritoryByIdWithOptions(
    territoryId: string,
    options: { revealCard: boolean },
  ) {
    const territory = selectedArea.territories.find(
      (candidate) => candidate.id === territoryId,
    );

    if (!territory) return;

    focusTerritory(territory);

    if (options.revealCard) {
      const previewIndex = territoriesForDisplay(selectedArea).findIndex(
        (candidate) => candidate.id === territoryId,
      );

      if (
        areaHasOverflowCities(selectedArea) &&
        previewIndex >= PREVIEW_TERRITORY_COUNT
      ) {
        setExpandedAreaId(selectedArea.id);
      }

      setCollapsedAreaIds((current) => ({
        ...current,
        [selectedArea.id]: false,
      }));
      revealTerritoryCard(territoryId);
    }
  }

  const detailsState = {
    id: selectedState.id,
    label: selectedState.label,
    slug: stateSlug(selectedState.label),
    areas: stateAreas,
  };

  return (
    <>
    <div className={styles.pageShell}>
      <Header session={session} hasBanner={false} />

      <main className={styles.page}>
        <section className={styles.hero}>
          <h1>{routeStateId ? stateH1(selectedState) : GENERIC_HEADING}</h1>
        </section>

      <section className={styles.explorer} aria-label="Coverage explorer">
        <div className={styles.mapDesk}>
          <div className={styles.mapCanvasWrap}>
            <CoverageMap
              activeTerritoryId={activeTerritory?.id ?? null}
              activeZips={activeZips}
              area={selectedArea}
              onTerritoryClick={focusTerritoryById}
              onTerritoryHover={previewTerritoryById}
            />
            <span aria-hidden="true" className={styles.mapStateLabel}>
              {selectedState.label}
            </span>
          </div>

          <aside className={styles.controlPanel}>
            <div className={styles.stateTabs} aria-label="State coverage">
              {stateGroups.map((group) => {
                const isSelected = !showComingSoon && selectedState.id === group.id;
                const metros = metroLine(group);

                return (
                  <button
                    aria-label={`${group.label}: ${metros}`}
                    className={`${styles.stateTab} ${
                      isSelected ? styles.stateTabActive : ""
                    }`}
                    data-state-id={group.id}
                    key={group.id}
                    onClick={() => selectState(group)}
                    type="button"
                  >
                    <StateOutlineIcon stateId={group.id} />
                    <span className={styles.stateText}>
                      <span>{group.label}</span>
                      <strong title={metros}>{metros}</strong>
                    </span>
                  </button>
                );
              })}
              {comingSoonStates.length > 0 ? (
                <button
                  aria-label={`New coverage zones: ${comingSoonMetroLine}`}
                  aria-pressed={showComingSoon}
                  className={`${styles.stateTab} ${styles.comingSoonTab} ${
                    showComingSoon ? styles.stateTabActive : ""
                  }`}
                  data-state-id="coming-soon"
                  onClick={() => setShowComingSoon(true)}
                  type="button"
                >
                  <span className={styles.stateText}>
                    <span>New coverage zones</span>
                    <strong title={comingSoonMetroLine}>{comingSoonMetroLine}</strong>
                  </span>
                </button>
              ) : null}
            </div>

            {showComingSoon ? (
              <ComingSoonList states={comingSoonStates} />
            ) : (
            <div className={styles.localeStack} aria-label="City coverage">
              <a className={styles.stateLink} href="#state-details">
                About {selectedState.label} coverage
                <ArrowDown aria-hidden="true" size={14} />
              </a>
              {stateAreas.map((area) => (
                <CoverageAreaGrid
                  activeTerritoryName={activeTerritoryName}
                  area={area}
                  isCitiesExpanded={expandedAreaId === area.id}
                  isCollapsed={Boolean(collapsedAreaIds[area.id])}
                  key={area.name}
                  onAreaPreview={() => previewCoverageArea(area)}
                  onTerritoryFocus={(territory) => {
                    setSelectedAreaName(area.name);
                    focusTerritory(territory);
                  }}
                  onToggleArea={() => toggleCoverageArea(area)}
                  onToggleCities={() => toggleAreaCities(area)}
                  registerTerritoryCard={(territoryId, node) => {
                    territoryCardRefs.current[territoryId] = node;
                  }}
                />
              ))}
            </div>
            )}
          </aside>
        </div>
      </section>

        <CoverageRequestForm userEmail={session?.user?.email ?? ""} />
      </main>
    </div>
    <CoverageStateDetails
      state={detailsState}
      totals={stateTotals?.[selectedState.id] ?? stateLeadTotals(stateAreas)}
    />
    </>
  );
}

/**
 * New coverage zones: markets with official-source lanes but under 10 visible
 * leads, so no map tile, ZIPs or status badge yet. The generator moves a
 * market onto the map at 10+ (scripts/coverage-expansion-metros.mjs).
 */
function ComingSoonList({ states }: { states: ComingSoonState[] }) {
  return (
    <div
      aria-labelledby="coming-soon-title"
      className={`${styles.localeStack} ${styles.comingSoonStack}`}
      role="region"
    >
      <div className={styles.comingSoonIntro}>
        <h2 id="coming-soon-title">New coverage zones</h2>
      </div>
      {states.map((group) => (
        <section
          aria-label={group.stateLabel}
          className={styles.comingSoonState}
          data-coming-soon-state={group.state}
          key={group.state}
        >
          <h3>
            <StateOutlineIcon stateId={group.state} />
            {group.stateLabel}
          </h3>
          <ul className={styles.comingSoonGrid}>
            {group.metros.map((metro) => (
              <li className={styles.comingSoonCard} data-coming-soon-id={metro.id} key={metro.id}>
                <span className={styles.areaTitle}>{metro.name}</span>
                <span className={styles.comingSoonMarket}>{metro.market}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CoverageRequestForm({ userEmail }: { userEmail: string }) {
  const [areaRequest, setAreaRequest] = useState("");
  const [email, setEmail] = useState(userEmail);
  const [step, setStep] = useState<CoverageRequestStep>("area");
  const [status, setStatus] = useState<CoverageRequestStatus>("idle");
  const [error, setError] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(coverageRequestDismissedKey) === "1");
    } catch {
      setDismissed(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (userEmail && !email) {
      setEmail(userEmail);
    }
  }, [email, userEmail]);

  function dismissRequest() {
    setDismissed(true);

    try {
      sessionStorage.setItem(coverageRequestDismissedKey, "1");
    } catch {
      // Keep the toast closed for this visit even if storage is blocked.
    }
  }

  function continueToEmail() {
    if (areaRequest.trim().length < 2) {
      setError("Enter a city or ZIP.");

      return;
    }

    setError("");
    setStep("email");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const requestedArea = areaRequest.trim();
    const contactEmail = email.trim().toLowerCase();

    if (requestedArea.length < 2) {
      setError("Enter a city or ZIP.");
      setStep("area");

      return;
    }

    if (!contactEmail) {
      setError("Enter your email.");
      setStep("email");

      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      setError("Use a valid email.");
      setStep("email");

      return;
    }

    setStatus("submitting");
    setError("");

    try {
      const response = await fetch("/api/coverage/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedArea,
          email: contactEmail,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error || "Could not send this request.");
        setStatus("idle");

        return;
      }

      setStatus("sent");
      setAreaRequest("");
      setEmail(userEmail);
      setStep("area");
    } catch {
      setError("Could not send this request.");
      setStatus("idle");
    }
  }

  if (!ready || dismissed) return null;

  return (
    <section
      className={styles.requestPanel}
      aria-label={status === "sent" ? "Coverage request sent" : undefined}
      aria-labelledby={
        status === "sent" ? undefined : "coverage-request-title"
      }
      data-status={status}
    >
      <div className={styles.requestHead}>
        {status === "sent" ? (
          <div className={styles.requestSuccess} role="status">
            We&apos;ll get back to you soon!
            <button
              aria-label="Dismiss coverage request"
              className={styles.requestDismiss}
              onClick={dismissRequest}
              type="button"
            >
              <X aria-hidden="true" size={12} strokeWidth={2.4} />
            </button>
          </div>
        ) : (
          <h2 className={styles.requestCopy} id="coverage-request-title">
            <span className={styles.requestCopyText}>
              <span className={styles.requestCopyLead}>
                Don&apos;t see your sales area?
              </span>
              <span className={styles.requestCopyAsk}>
                Request your cities or ZIPs
              </span>
            </span>
            <button
              aria-label="Dismiss coverage request"
              className={styles.requestDismiss}
              onClick={dismissRequest}
              type="button"
            >
              <X aria-hidden="true" size={12} strokeWidth={2.4} />
            </button>
          </h2>
        )}
      </div>

      {status !== "sent" ? (
        <form
          action="/api/coverage/request"
          className={styles.requestForm}
          method="post"
          onSubmit={handleSubmit}
        >
          {step === "area" ? (
            <>
              <div className={styles.requestField}>
                <div className={styles.requestAreaRow}>
                  <input
                    aria-label="Cities or ZIPs"
                    className={styles.requestInput}
                    id="coverage-request-area"
                    name="requestedArea"
                    type="text"
                    size={1}
                    value={areaRequest}
                    onChange={(event) => {
                      setAreaRequest(event.target.value);
                      setError("");
                    }}
                    maxLength={500}
                    required
                  />
                  <button
                    aria-label="Continue to email"
                    className={styles.requestContinue}
                    onClick={continueToEmail}
                    type="button"
                  >
                    <ArrowRight aria-hidden="true" size={13} strokeWidth={2.3} />
                  </button>
                </div>
              </div>

              {error ? (
                <p className={styles.requestError} role="alert">
                  {error}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <input name="requestedArea" type="hidden" value={areaRequest} />
              <div className={styles.requestSummary}>
                <strong>{areaRequest}</strong>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep("area");
                  }}
                >
                  Edit
                </button>
              </div>

              <div className={styles.requestField}>
                <input
                  aria-label="Email"
                  className={styles.requestInput}
                  id="coverage-request-email"
                  name="email"
                  type="email"
                  size={1}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  required
                />
              </div>

              {error ? (
                <p className={styles.requestError} role="alert">
                  {error}
                </p>
              ) : null}

              <button
                className={styles.requestSubmit}
                disabled={status === "submitting"}
                type="submit"
              >
                {status === "submitting" ? "Sending..." : "Request"}
              </button>
            </>
          )}
        </form>
      ) : null}
    </section>
  );
}

function CoverageAreaGrid({
  activeTerritoryName,
  area,
  isCitiesExpanded,
  isCollapsed,
  onAreaPreview,
  onTerritoryFocus,
  onToggleArea,
  onToggleCities,
  registerTerritoryCard,
}: {
  activeTerritoryName: string | null;
  area: CoverageArea;
  isCitiesExpanded: boolean;
  isCollapsed: boolean;
  onAreaPreview: () => void;
  onTerritoryFocus: (territory: CoverageTerritory) => void;
  onToggleArea: () => void;
  onToggleCities: () => void;
  registerTerritoryCard: (
    territoryId: string,
    node: HTMLButtonElement | null,
  ) => void;
}) {
  const leadCounts = leadCountLine(area);

  const description = leadCounts
    ? `${leadCounts} · ${areaDescription(area)}`
    : areaDescription(area);

  const hasOverflow = areaHasOverflowCities(area);
  const visibleTerritories = previewTerritoriesForArea(area, isCitiesExpanded);
  const isTruncated = hasOverflow && !isCitiesExpanded;

  return (
    <section
      className={`${styles.localeGroup} ${
        isCollapsed ? styles.localeGroupCollapsed : ""
      }`}
      data-area-group-id={area.id}
      data-cities-expanded={isCitiesExpanded ? "true" : undefined}
      data-cities-truncated={isTruncated ? "true" : undefined}
    >
      <button
        aria-expanded={!isCollapsed}
        className={styles.localeGroupToggle}
        data-area-toggle-id={area.id}
        onFocus={onAreaPreview}
        onClick={onToggleArea}
        onPointerEnter={onAreaPreview}
        type="button"
      >
        <span className={styles.localeGroupHeaderText}>
          <span title={area.name}>{area.name}</span>
          <strong
            title={area.leads ? `${description} (as of ${area.leads.asOf})` : description}
          >
            {description}
          </strong>
        </span>
        <span
          className={styles.statusBadge}
          data-coverage-status={area.status}
          title={coverageStatusCopy[area.status]}
        >
          {area.status}
        </span>
        <span className={styles.localeGroupChevron} aria-hidden="true">
          <svg viewBox="0 0 16 16">
            <path d="m4.25 6.25 3.75 3.75 3.75-3.75" />
          </svg>
        </span>
      </button>

      <div aria-hidden={isCollapsed} className={styles.localeGroupBody}>
        <div
          className={`${styles.localeGroupViewport} ${
            isTruncated ? styles.localeGroupViewportTruncated : ""
          }`}
        >
          <div className={styles.localeGrid}>
            {visibleTerritories.map((territory) => (
              <LocaleCoverageCard
                activeTerritoryName={activeTerritoryName}
                area={area}
                cardRef={(node) => registerTerritoryCard(territory.id, node)}
                isHidden={isCollapsed}
                key={territory.name}
                onTerritoryFocus={() => onTerritoryFocus(territory)}
                territory={territory}
              />
            ))}
          </div>
          {hasOverflow ? (
            <div
              className={`${styles.localeGroupMoreWrap} ${
                isCitiesExpanded ? styles.localeGroupMoreWrapExpanded : ""
              }`}
            >
              <button
                aria-expanded={isCitiesExpanded}
                aria-label={
                  isCitiesExpanded ? "Show fewer cities" : "Show more cities"
                }
                className={`${styles.localeGroupMore} ${
                  isCitiesExpanded ? styles.localeGroupMoreExpanded : ""
                }`}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleCities();
                }}
                tabIndex={isCollapsed ? -1 : 0}
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16">
                  <path
                    d={
                      isCitiesExpanded
                        ? "m4.25 9.75 3.75-3.75 3.75 3.75"
                        : "m4.25 6.25 3.75 3.75 3.75-3.75"
                    }
                  />
                </svg>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function LocaleCoverageCard({
  activeTerritoryName,
  area,
  cardRef,
  isHidden,
  onTerritoryFocus,
  territory,
}: {
  activeTerritoryName: string | null;
  area: CoverageArea;
  cardRef: (node: HTMLButtonElement | null) => void;
  isHidden: boolean;
  onTerritoryFocus: () => void;
  territory: CoverageTerritory;
}) {
  const isActive = activeTerritoryName === territory.name;
  const zipPreview = previewZipsForTerritory(area, territory);

  return (
    <button
      aria-label={`${territory.name}, ${territory.zips.length.toLocaleString()} ZIP areas`}
      className={`${styles.localeCard} ${isActive ? styles.localeCardActive : ""}`}
      data-area-id={area.id}
      data-territory-id={territory.id}
      onClick={onTerritoryFocus}
      onFocus={onTerritoryFocus}
      onPointerEnter={onTerritoryFocus}
      ref={cardRef}
      tabIndex={isHidden ? -1 : 0}
      type="button"
    >
      <span className={styles.areaNameButton}>
        <span className={styles.cardTitleRow}>
          <span className={styles.areaTitle}>{territory.name}</span>
        </span>
        <span className={styles.zipPreview} title={territory.zips.join(" · ")}>
          {zipPreview}
        </span>
      </span>
    </button>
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
  map.resize();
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

function CoverageMap({
  activeTerritoryId,
  activeZips,
  area,
  onTerritoryClick,
  onTerritoryHover,
}: {
  activeTerritoryId: string | null;
  activeZips: Set<string>;
  area: CoverageArea;
  onTerritoryClick: (territoryId: string) => void;
  onTerritoryHover: (territoryId: string) => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const hoveredTerritoryIdRef = useRef<string | null>(null);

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
      setMapReadyTick((tick) => tick + 1);

      created.on("load", () => {
        hideBaseMapLabels(created);
        created.resize();

        created.addSource("coverage-boundaries", {
          type: "geojson",
          data: "/data/coverage-areas.geojson",
          promoteId: "id",
        });
        created.addSource("territory-boundaries", {
          type: "geojson",
          data: "/data/city-areas.geojson",
          promoteId: "id",
        });
        created.addSource("zip-centroids", {
          type: "geojson",
          data: makePointFeatures(area, activeZips),
        });
        created.addSource("territory-label-points", {
          type: "geojson",
          data: makeTerritoryLabelFeatures(area, activeTerritoryId),
        });

      created.addLayer({
        id: "coverage-fill",
        type: "fill",
        source: "coverage-boundaries",
        filter: ["==", ["get", "id"], area.id],
        paint: {
          "fill-color": "#d8ead8",
          "fill-opacity": 0.32,
        },
      });

      created.addLayer({
        id: "coverage-line",
        type: "line",
        source: "coverage-boundaries",
        filter: ["==", ["get", "id"], area.id],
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
        filter: ["==", ["get", "parentId"], area.id],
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
        filter: ["==", ["get", "parentId"], area.id],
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
          "circle-opacity": [
            "case",
            ["==", ["get", "dimmed"], true],
            0.14,
            0.42,
          ],
          "circle-radius": 2.2,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-opacity": 0.72,
          "circle-stroke-width": 0.6,
        },
      });

      created.addLayer({
        id: "territory-label",
        type: "symbol",
        // One point per city. A polygon source would label every polygon part.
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
          // Labels collide and drop instead of stacking. The active city
          // places first, then the largest cities.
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
      container.replaceChildren();
    };
    // The map instance is created once; source data is updated below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) return;

    const activeTerritory = area.territories.find(
      (territory) => territory.id === activeTerritoryId,
    );

    const sync = () => {
      const pointSource = map.getSource("zip-centroids") as
        | mapboxgl.GeoJSONSource
        | undefined;

      const labelSource = map.getSource("territory-label-points") as
        | mapboxgl.GeoJSONSource
        | undefined;

      map.setFilter("coverage-fill", ["==", ["get", "id"], area.id]);
      map.setFilter("coverage-line", ["==", ["get", "id"], area.id]);
      map.setFilter("territory-fill", ["==", ["get", "parentId"], area.id]);
      map.setFilter("territory-line", ["==", ["get", "parentId"], area.id]);
      map.setLayoutProperty("territory-label", "text-size", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        12,
        10.5,
      ]);
      map.setLayoutProperty("territory-label", "symbol-sort-key", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        0,
        ["get", "rank"],
      ]);
      map.setPaintProperty("territory-label", "text-color", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        "#16281d",
        "#496052",
      ]);
      map.setPaintProperty("territory-label", "text-opacity", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        1,
        0.84,
      ]);
      map.setPaintProperty("territory-fill", "fill-opacity", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        0.34,
        0.08,
      ]);
      map.setPaintProperty("territory-line", "line-color", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        "#157a45",
        "#6f9575",
      ]);
      map.setPaintProperty("territory-line", "line-opacity", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        1,
        0.45,
      ]);
      map.setPaintProperty("territory-line", "line-width", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        2.4,
        1,
      ]);
      pointSource?.setData(makePointFeatures(area, activeZips));
      labelSource?.setData(makeTerritoryLabelFeatures(area, activeTerritoryId));
      map.stop();
      const nextBounds = activeTerritory?.bbox ?? area.bbox;
      pendingFitRef.current = {
        bbox: nextBounds,
        duration: activeTerritory ? 760 : 520,
        tight: Boolean(activeTerritory),
      };
      fitCoverageMap(map, nextBounds, {
        duration: activeTerritory ? 760 : 520,
        tight: Boolean(activeTerritory),
      });
    };

    if (isCoverageMapReady(map)) {
      sync();
    } else {
      const syncWhenReady = () => {
        if (!isCoverageMapReady(map)) return;
        map.off("load", syncWhenReady);
        map.off("idle", syncWhenReady);
        map.off("styledata", syncWhenReady);
        sync();
      };

      map.on("load", syncWhenReady);
      map.on("idle", syncWhenReady);
      map.on("styledata", syncWhenReady);
      syncWhenReady();

      return () => {
        map.off("load", syncWhenReady);
        map.off("idle", syncWhenReady);
        map.off("styledata", syncWhenReady);
      };
    }
  }, [activeTerritoryId, activeZips, area, mapReadyTick]);

  if (mapUnavailable) {
    return <div className={styles.mapFallback}>Map preview unavailable</div>;
  }

  return <div className={styles.mapCanvas} ref={mapContainerRef} />;
}
