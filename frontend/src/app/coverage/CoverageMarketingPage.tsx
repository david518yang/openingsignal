"use client";

import {
  memo,
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import type { Session } from "@supabase/supabase-js";
import { ArrowDown, ArrowRight, X } from "lucide-react";
import Header from "@/components/landing/Header";
import { hasStoredSupabaseSession } from "@/lib/client-profile-cache";
import type { AreaLeadCounts } from "@/lib/coverage-live-counts";
import {
  coverageStatusCopy,
  leadCountLine,
  type ClientCoverageArea,
  type ComingSoonState,
  clientStateLeadTotals,
  coverageStatePath,
  stateH1,
  stateMetaTitle,
  stateSlug,
  type CoverageTerritory,
  type StateLeadTotals,
  type StateTabItem,
} from "./coverage-ui-helpers";
import CoverageStateDetails from "./CoverageStateDetails";
import styles from "./coverage.module.css";

const CoverageMap = dynamic(() => import("./CoverageMap"), {
  ssr: false,
  loading: () => <div className={styles.mapCanvas} aria-hidden="true" />,
});

type BBox = [number, number, number, number];

type Point = [number, number];

type CoverageRequestStatus = "idle" | "submitting" | "sent";

type CoverageRequestStep = "area" | "email";

const coverageRequestDismissedKey = "coverage-request-dismissed";

// Module-level cache of fetched per-state JSON bundles (/data/coverage/states/<STATE>.json)
const stateAreasFetchCache = new Map<string, Promise<ClientCoverageArea[]>>();

function fetchStateAreasJson(stateId: string): Promise<ClientCoverageArea[]> {
  const existing = stateAreasFetchCache.get(stateId);

  if (existing) return existing;

  const req = fetch(`/data/coverage/states/${stateId}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      return res.json() as Promise<ClientCoverageArea[]>;
    })
    .catch(() => {
      stateAreasFetchCache.delete(stateId);

      return [] as ClientCoverageArea[];
    });

  stateAreasFetchCache.set(stateId, req);

  return req;
}

function applyLiveLeadCounts(
  areas: ClientCoverageArea[],
  leadCounts?: AreaLeadCounts,
): ClientCoverageArea[] {
  if (!leadCounts) return areas;

  return areas.map((area) =>
    leadCounts[area.id] ? { ...area, leads: leadCounts[area.id] } : area,
  );
}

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

function territoriesForDisplay(area: ClientCoverageArea) {
  const order = citySizeOrder[area.name];

  if (!order) return area.territories;

  const rank = new Map(order.map((name, index) => [name, index]));

  return [...area.territories].sort((left, right) => {
    const leftRank = rank.get(left.name) ?? Number.MAX_SAFE_INTEGER;
    const rightRank = rank.get(right.name) ?? Number.MAX_SAFE_INTEGER;

    return leftRank - rightRank || left.name.localeCompare(right.name);
  });
}

function areaTruncatesCities(area: ClientCoverageArea) {
  return area.id.startsWith("ca-");
}

function areaHasOverflowCities(area: ClientCoverageArea) {
  return areaTruncatesCities(area) && area.territories.length > PREVIEW_TERRITORY_COUNT;
}

function areaDescription(area: ClientCoverageArea, orderedTerritories: CoverageTerritory[]) {
  if (area.id === "nd-north-dakota" || area.id === "sd-south-dakota") {
    return "Statewide discovery · Early city coverage";
  }

  return (
    countyNames[area.name] ??
    orderedTerritories.map((territory) => territory.name).join(", ")
  );
}

function centerOfBBox(bbox: BBox): Point {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

function zipsForTerritory(area: ClientCoverageArea, territory: CoverageTerritory) {
  const available = new Set(area.zipPoints.map((point) => point.zip));

  return territory.zips.filter((zip) => available.has(zip));
}

function computeZipPreviewsForArea(area: ClientCoverageArea): Map<string, string> {
  const pointByZip = new Map(area.zipPoints.map((pt) => [pt.zip, pt]));
  const result = new Map<string, string>();

  for (const territory of area.territories) {
    const [centerLon, centerLat] = centerOfBBox(territory.bbox);
    const matched: { zip: string; dist: number }[] = [];

    for (const zip of territory.zips) {
      const pt = pointByZip.get(zip);

      if (pt) {
        matched.push({
          zip,
          dist: (pt.lon - centerLon) ** 2 + (pt.lat - centerLat) ** 2,
        });
      }
    }

    matched.sort((a, b) => a.dist - b.dist || a.zip.localeCompare(b.zip));
    const visibleZips = matched.slice(0, 3).map((m) => m.zip);
    const remainingCount = Math.max(0, territory.zips.length - visibleZips.length);

    if (visibleZips.length === 0) {
      result.set(territory.id, "ZIP coverage pending");
    } else {
      result.set(
        territory.id,
        remainingCount > 0
          ? `${visibleZips.join(" · ")} · +${remainingCount}`
          : visibleZips.join(" · "),
      );
    }
  }

  return result;
}

const StateOutlineIcon = memo(function StateOutlineIcon({ stateId }: { stateId: string }) {
  const iconPath = stateOutlineIconPath(stateId);

  return (
    <span
      aria-hidden="true"
      className={styles.stateIcon}
      style={{ "--state-mask": `url("${iconPath}")` } as CSSProperties}
    />
  );
});

const GENERIC_HEADING = "Coverage across major metros and emerging markets";

const COVERAGE_TITLE = "Coverage | OpeningSignal";

/** State id for /coverage/<slug>, or null for /coverage and anything else. */
function stateIdForPath(pathname: string, stateTabs: readonly StateTabItem[]): string | null {
  const match = /^\/coverage\/([^/]+)\/?$/.exec(pathname);

  if (!match) return null;

  return stateTabs.find((state) => state.slug === match[1])?.id ?? null;
}

export default function CoverageMarketingPage({
  comingSoonStates,
  initialAreas,
  initialStateId,
  routeStateId: initialRouteStateId = null,
  leadCounts,
  stateTabs,
  stateTotals,
}: {
  comingSoonStates: ComingSoonState[];
  initialAreas: ClientCoverageArea[];
  initialStateId: string;
  /** Set on /coverage/<state>: heading names the state and the URL tracks the tab. */
  routeStateId?: string | null;
  /** Live per-area counts from page.tsx; static coverage-data counts when absent. */
  leadCounts?: AreaLeadCounts;
  stateTabs: StateTabItem[];
  /** Per-state totals computed on the server, where each lead counts once. */
  stateTotals?: Record<string, StateLeadTotals>;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [selectedStateId, setSelectedStateId] = useState(initialStateId);
  /** Non-null once the URL names a state, so the heading names it too. */
  const [routeStateId, setRouteStateId] = useState<string | null>(initialRouteStateId);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [collapsedAreaIds, setCollapsedAreaIds] = useState<Record<string, boolean>>({});
  const [expandedAreaId, setExpandedAreaId] = useState<string | null>(null);
  const [stateAreas, setStateAreas] = useState<ClientCoverageArea[]>(initialAreas);
  const [selectedAreaName, setSelectedAreaName] = useState(initialAreas[0]?.name ?? "");
  const [activeTerritoryName, setActiveTerritoryName] = useState<string | null>(null);
  const [zoomTerritoryId, setZoomTerritoryId] = useState<string | null>(null);

  const territoryCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const areasByStateRef = useRef<Record<string, ClientCoverageArea[]>>({
    [initialStateId]: initialAreas,
  });

  const selectedStateIdRef = useRef(selectedStateId);
  selectedStateIdRef.current = selectedStateId;

  const comingSoonMetroLine = useMemo(
    () =>
      comingSoonStates
        .flatMap((group) => group.metros.map((metro) => metro.name))
        .join(", "),
    [comingSoonStates],
  );

  const selectedState = useMemo(
    () => stateTabs.find((group) => group.id === selectedStateId) ?? stateTabs[0],
    [stateTabs, selectedStateId],
  );

  const selectedArea = useMemo(
    () =>
      stateAreas.find((area) => area.name === selectedAreaName) ??
      stateAreas[0] ??
      initialAreas[0],
    [stateAreas, selectedAreaName, initialAreas],
  );

  const selectedAreaRef = useRef(selectedArea);
  selectedAreaRef.current = selectedArea;

  const activeTerritory = useMemo(
    () =>
      activeTerritoryName
        ? selectedArea.territories.find(
            (territory) => territory.name === activeTerritoryName,
          )
        : undefined,
    [selectedArea, activeTerritoryName],
  );

  const activeZips = useMemo(() => {
    if (activeTerritory) {
      return zipsForTerritory(selectedArea, activeTerritory);
    }

    return [] as string[];
  }, [activeTerritory, selectedArea]);

  useEffect(() => {
    if (!hasStoredSupabaseSession()) return;
    let active = true;
    void (async () => {
      const { getSupabaseClient } = await import("@/lib/supabase-client");
      const supabase = getSupabaseClient();

      if (!supabase || !active) return;

      const {
        data: { session: nextSession },
      } = await supabase.auth.getSession();

      if (active) setSession(nextSession);
    })();

    return () => {
      active = false;
    };
  }, []);

  const prefetchState = useCallback((stateId: string) => {
    if (areasByStateRef.current[stateId]) return;
    void fetchStateAreasJson(stateId);
  }, []);

  const applyState = useCallback(
    (group: StateTabItem) => {
      setShowComingSoon(false);
      setSelectedStateId(group.id);
      setActiveTerritoryName(null);
      setZoomTerritoryId(null);
      setExpandedAreaId(null);

      const cached = areasByStateRef.current[group.id];

      if (cached && cached.length > 0) {
        setStateAreas(cached);
        setSelectedAreaName(cached[0].name);

        return;
      }

      void fetchStateAreasJson(group.id).then((rawAreas) => {
        if (rawAreas.length === 0) return;
        const enriched = applyLiveLeadCounts(rawAreas, leadCounts);
        areasByStateRef.current[group.id] = enriched;

        if (selectedStateIdRef.current === group.id) {
          setStateAreas(enriched);
          setSelectedAreaName(enriched[0].name);
        }
      });
    },
    [leadCounts],
  );

  /** Tab click: select the state and move the URL to its page, without a reload. */
  const selectState = useCallback(
    (group: StateTabItem) => {
      applyState(group);
      setRouteStateId(group.id);

      const path = coverageStatePath(stateSlug(group.label));

      if (window.location.pathname !== path) window.history.pushState(null, "", path);

      document.title = stateMetaTitle(group);
    },
    [applyState],
  );

  // Back and forward between state URLs re-select the matching tab.
  useEffect(() => {
    function onPopState() {
      const id = stateIdForPath(window.location.pathname, stateTabs);
      const group = stateTabs.find((candidate) => candidate.id === id) ?? stateTabs[0];

      applyState(group);
      setRouteStateId(id);
      document.title = id ? stateMetaTitle(group) : COVERAGE_TITLE;
    }

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, [applyState, stateTabs]);

  const toggleAreaCities = useCallback((area: ClientCoverageArea) => {
    setSelectedAreaName((prev) => {
      if (prev !== area.name) {
        setActiveTerritoryName(null);
        setZoomTerritoryId(null);
      }

      return area.name;
    });
    setExpandedAreaId((current) => (current === area.id ? null : area.id));
  }, []);

  const toggleCoverageArea = useCallback((area: ClientCoverageArea) => {
    setSelectedAreaName(area.name);
    setActiveTerritoryName(null);
    setZoomTerritoryId(null);
    setCollapsedAreaIds((current) => ({
      ...current,
      [area.id]: !current[area.id],
    }));
  }, []);

  const previewCoverageArea = useCallback((area: ClientCoverageArea) => {
    setSelectedAreaName(area.name);
    setActiveTerritoryName(null);
    setZoomTerritoryId(null);
  }, []);

  const previewTerritoryCard = useCallback(
    (area: ClientCoverageArea, territory: CoverageTerritory) => {
      setSelectedAreaName(area.name);
      setActiveTerritoryName(territory.name);
    },
    [],
  );

  const focusTerritoryCard = useCallback(
    (area: ClientCoverageArea, territory: CoverageTerritory) => {
      setSelectedAreaName(area.name);
      setActiveTerritoryName(territory.name);
      setZoomTerritoryId(territory.id);
    },
    [],
  );

  const registerTerritoryCard = useCallback(
    (territoryId: string, node: HTMLButtonElement | null) => {
      territoryCardRefs.current[territoryId] = node;
    },
    [],
  );

  const revealTerritoryCard = useCallback((territoryId: string) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        territoryCardRefs.current[territoryId]?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      });
    });
  }, []);

  const focusTerritoryById = useCallback(
    (territoryId: string) => {
      const area = selectedAreaRef.current;

      const territory = area.territories.find(
        (candidate) => candidate.id === territoryId,
      );

      if (!territory) return;

      setActiveTerritoryName(territory.name);
      setZoomTerritoryId(territory.id);

      const previewIndex = territoriesForDisplay(area).findIndex(
        (candidate) => candidate.id === territoryId,
      );

      if (
        areaHasOverflowCities(area) &&
        previewIndex >= PREVIEW_TERRITORY_COUNT
      ) {
        setExpandedAreaId(area.id);
      }

      setCollapsedAreaIds((current) => ({
        ...current,
        [area.id]: false,
      }));
      revealTerritoryCard(territoryId);
    },
    [revealTerritoryCard],
  );

  const previewTerritoryById = useCallback((territoryId: string) => {
    const area = selectedAreaRef.current;

    const territory = area.territories.find(
      (candidate) => candidate.id === territoryId,
    );

    if (!territory) return;
    setActiveTerritoryName(territory.name);
  }, []);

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
                zoomTerritoryId={zoomTerritoryId}
                onTerritoryClick={focusTerritoryById}
                onTerritoryHover={previewTerritoryById}
              />
              <span aria-hidden="true" className={styles.mapStateLabel}>
                {selectedState.label}
              </span>
            </div>

            <aside className={styles.controlPanel}>
              <div className={styles.stateTabs} aria-label="State coverage">
                {stateTabs.map((group) => {
                  const isSelected = !showComingSoon && selectedState.id === group.id;
                  const metros = group.metroLine;

                  return (
                    <button
                      aria-label={`${group.label}: ${metros}`}
                      className={`${styles.stateTab} ${
                        isSelected ? styles.stateTabActive : ""
                      }`}
                      data-state-id={group.id}
                      key={group.id}
                      onClick={() => selectState(group)}
                      onFocus={() => prefetchState(group.id)}
                      onPointerEnter={() => prefetchState(group.id)}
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
                      activeTerritoryName={
                        selectedArea.id === area.id ? activeTerritoryName : null
                      }
                      area={area}
                      isCitiesExpanded={expandedAreaId === area.id}
                      isCollapsed={Boolean(collapsedAreaIds[area.id])}
                      key={area.id}
                      onAreaPreview={previewCoverageArea}
                      onTerritoryFocus={focusTerritoryCard}
                      onTerritoryPreview={previewTerritoryCard}
                      onToggleArea={toggleCoverageArea}
                      onToggleCities={toggleAreaCities}
                      registerTerritoryCard={registerTerritoryCard}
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
      allStates={stateTabs}
      state={detailsState}
      totals={stateTotals?.[selectedState.id] ?? clientStateLeadTotals(stateAreas)}
    />
    </>
  );
}

/**
 * New coverage zones: markets with official-source lanes but under 10 visible
 * leads, so no map tile, ZIPs or status badge yet. The generator moves a
 * market onto the map at 10+ (scripts/coverage-expansion-metros.mjs).
 */
const ComingSoonList = memo(function ComingSoonList({
  states,
}: {
  states: ComingSoonState[];
}) {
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
              <li
                className={styles.comingSoonCard}
                data-coming-soon-id={metro.id}
                key={metro.id}
              >
                <span className={styles.areaTitle}>{metro.name}</span>
                <span className={styles.comingSoonMarket}>{metro.market}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
});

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

const CoverageAreaGrid = memo(function CoverageAreaGrid({
  activeTerritoryName,
  area,
  isCitiesExpanded,
  isCollapsed,
  onAreaPreview,
  onTerritoryFocus,
  onTerritoryPreview,
  onToggleArea,
  onToggleCities,
  registerTerritoryCard,
}: {
  activeTerritoryName: string | null;
  area: ClientCoverageArea;
  isCitiesExpanded: boolean;
  isCollapsed: boolean;
  onAreaPreview: (area: ClientCoverageArea) => void;
  onTerritoryFocus: (area: ClientCoverageArea, territory: CoverageTerritory) => void;
  onTerritoryPreview: (area: ClientCoverageArea, territory: CoverageTerritory) => void;
  onToggleArea: (area: ClientCoverageArea) => void;
  onToggleCities: (area: ClientCoverageArea) => void;
  registerTerritoryCard: (
    territoryId: string,
    node: HTMLButtonElement | null,
  ) => void;
}) {
  const orderedTerritories = useMemo(() => territoriesForDisplay(area), [area]);

  const zipPreviewByTerritoryId = useMemo(
    () => computeZipPreviewsForArea(area),
    [area],
  );

  const leadCounts = leadCountLine(area);

  const description = useMemo(() => {
    const desc = areaDescription(area, orderedTerritories);

    return leadCounts ? `${leadCounts} · ${desc}` : desc;
  }, [area, orderedTerritories, leadCounts]);

  const hasOverflow =
    areaTruncatesCities(area) && orderedTerritories.length > PREVIEW_TERRITORY_COUNT;

  const visibleTerritories = useMemo(() => {
    if (!hasOverflow || isCitiesExpanded) return orderedTerritories;

    return orderedTerritories.slice(0, PREVIEW_TERRITORY_COUNT);
  }, [hasOverflow, isCitiesExpanded, orderedTerritories]);

  const isTruncated = hasOverflow && !isCitiesExpanded;

  const handlePreview = useCallback(() => onAreaPreview(area), [onAreaPreview, area]);
  const handleToggle = useCallback(() => onToggleArea(area), [onToggleArea, area]);

  const handleToggleCities = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onToggleCities(area);
    },
    [onToggleCities, area],
  );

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
        onFocus={handlePreview}
        onClick={handleToggle}
        onPointerEnter={handlePreview}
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
                area={area}
                isActive={activeTerritoryName === territory.name}
                isHidden={isCollapsed}
                key={territory.id}
                onTerritoryFocus={onTerritoryFocus}
                onTerritoryPreview={onTerritoryPreview}
                registerTerritoryCard={registerTerritoryCard}
                territory={territory}
                zipPreview={
                  zipPreviewByTerritoryId.get(territory.id) ?? "ZIP coverage pending"
                }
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
                onClick={handleToggleCities}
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
});

const LocaleCoverageCard = memo(function LocaleCoverageCard({
  area,
  isActive,
  isHidden,
  onTerritoryFocus,
  onTerritoryPreview,
  registerTerritoryCard,
  territory,
  zipPreview,
}: {
  area: ClientCoverageArea;
  isActive: boolean;
  isHidden: boolean;
  onTerritoryFocus: (area: ClientCoverageArea, territory: CoverageTerritory) => void;
  onTerritoryPreview: (area: ClientCoverageArea, territory: CoverageTerritory) => void;
  registerTerritoryCard: (
    territoryId: string,
    node: HTMLButtonElement | null,
  ) => void;
  territory: CoverageTerritory;
  zipPreview: string;
}) {
  const handleClick = useCallback(
    () => onTerritoryFocus(area, territory),
    [onTerritoryFocus, area, territory],
  );

  const handlePreview = useCallback(
    () => onTerritoryPreview(area, territory),
    [onTerritoryPreview, area, territory],
  );

  const handleRef = useCallback(
    (node: HTMLButtonElement | null) => registerTerritoryCard(territory.id, node),
    [registerTerritoryCard, territory.id],
  );

  return (
    <button
      aria-label={`${territory.name}, ${territory.zips.length.toLocaleString()} ZIP areas`}
      className={`${styles.localeCard} ${isActive ? styles.localeCardActive : ""}`}
      data-area-id={area.id}
      data-territory-id={territory.id}
      onClick={handleClick}
      onFocus={handleClick}
      onPointerEnter={handlePreview}
      ref={handleRef}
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
});
