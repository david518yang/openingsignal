"use client";

/* eslint-disable @next/next/no-img-element */
import {
  type CSSProperties,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight } from "lucide-react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import Header from "@/components/landing/Header";
import {
  coverageAreas,
  type CoverageArea,
  type CoverageTerritory,
} from "@/components/landing/coverage-data";
import { getSupabaseClient } from "@/lib/supabase-client";
import styles from "./coverage.module.css";

type BBox = [number, number, number, number];
type Point = [number, number];

type SourceLogo = {
  label: string;
  path: string;
  match: (source: string) => boolean;
};

type StateGroup = {
  id: string;
  label: string;
  areaNames: string[];
};

type CoverageRequestStatus = "idle" | "submitting" | "sent";
type CoverageRequestStep = "area" | "email";

const MAPBOX_TOKEN =
  "pk.eyJ1IjoiZGF2aWR5YW5nNSIsImEiOiJjbWZ5bm5seWowb3FzMmtwcGdzZ3dzMTBuIn0.yWY31IXxOBJKZSY6lFrvCQ";

const stateGroups: StateGroup[] = [
  {
    id: "CA",
    label: "California",
    areaNames: [
      "Los Angeles County",
      "Orange County",
      "Inland Empire",
      "San Diego County",
      "Ventura County",
      "Santa Barbara County",
      "Kern County",
      "San Francisco County",
      "Alameda County",
      "Santa Clara County",
      "Sacramento Valley",
    ],
  },
  {
    id: "NY",
    label: "New York",
    areaNames: ["New York City"],
  },
  {
    id: "WA",
    label: "Washington",
    areaNames: ["King County"],
  },
  {
    id: "TN",
    label: "Tennessee",
    areaNames: ["Nashville"],
  },
  {
    id: "KY",
    label: "Kentucky",
    areaNames: ["Louisville"],
  },
  {
    id: "OH",
    label: "Ohio",
    areaNames: ["Cincinnati"],
  },
];

const stateOutlineIcons: Record<string, string> = {
  CA: "/icons/states/outline-ca.svg",
  NY: "/icons/states/outline-ny.svg",
  WA: "/icons/states/outline-wa.svg",
  TN: "/icons/states/outline-tn.svg",
  KY: "/icons/states/outline-ky.svg",
  OH: "/icons/states/outline-oh.svg",
};

type SourceLogoPattern = string | RegExp;

function sourceMatchesPattern(source: string, pattern: SourceLogoPattern) {
  if (typeof pattern === "string") {
    return source.toLowerCase().includes(pattern.toLowerCase());
  }

  return pattern.test(source);
}

function sourceLogo(
  label: string,
  path: string,
  patterns: SourceLogoPattern[],
): SourceLogo {
  return {
    label,
    path,
    match: (source) =>
      patterns.some((pattern) => sourceMatchesPattern(source, pattern)),
  };
}

const sourceLogos: SourceLogo[] = [
  sourceLogo("LADBS", "/icons/sources/ladbs.png", ["Los Angeles LADBS"]),
  sourceLogo("LA Planning", "/icons/sources/la-planning.png", [
    "Los Angeles Planning",
  ]),
  sourceLogo("LA Finance", "/icons/sources/la-finance.png", [
    "Los Angeles Finance",
    "City business licenses",
    "Business license",
  ]),
  sourceLogo("LA County", "/icons/sources/la-county-health.png", [
    "LA County Public Health",
    "Health approvals",
  ]),
  sourceLogo("Long Beach", "/icons/sources/long-beach.png", ["Long Beach"]),
  sourceLogo("Pasadena", "/icons/sources/pasadena.png", ["Pasadena"]),
  sourceLogo("Burbank", "/icons/sources/burbank.png", ["Burbank"]),
  sourceLogo("Glendale", "/icons/sources/glendale.png", ["Glendale"]),
  sourceLogo("Santa Monica", "/icons/sources/santa-monica.png", [
    "Santa Monica",
  ]),
  sourceLogo("Culver City", "/icons/sources/culver-city.png", ["Culver City"]),
  sourceLogo("OC Health", "/icons/sources/oc-health.png", [
    "OC Health Care Agency",
  ]),
  sourceLogo("Anaheim", "/icons/sources/anaheim.png", ["Anaheim"]),
  sourceLogo("Irvine", "/icons/sources/irvine.png", ["Irvine"]),
  sourceLogo("Santa Ana", "/icons/sources/santa-ana.png", ["Santa Ana"]),
  sourceLogo("Costa Mesa", "/icons/sources/costa-mesa.png", ["Costa Mesa"]),
  sourceLogo("Huntington", "/icons/sources/huntington-beach.png", [
    "Huntington Beach",
  ]),
  sourceLogo("Newport", "/icons/sources/newport-beach.png", ["Newport Beach"]),
  sourceLogo("Fullerton", "/icons/sources/fullerton.png", ["Fullerton"]),
  sourceLogo("SD County", "/icons/sources/san-diego-county.png", [
    "San Diego County",
  ]),
  sourceLogo("San Diego", "/icons/sources/san-diego-city.png", [
    "San Diego Development",
  ]),
  sourceLogo("Chula Vista", "/icons/sources/chula-vista.png", ["Chula Vista"]),
  sourceLogo("Oceanside", "/icons/sources/oceanside.png", ["Oceanside"]),
  sourceLogo("Carlsbad", "/icons/sources/carlsbad.png", ["Carlsbad"]),
  sourceLogo("Encinitas", "/icons/sources/encinitas.png", ["Encinitas"]),
  sourceLogo("La Mesa", "/icons/sources/la-mesa.png", ["La Mesa"]),
  sourceLogo("SF Planning", "/icons/sources/sf-planning.png", ["SF Planning"]),
  sourceLogo("San Francisco", "/icons/sources/sf.png", [
    "SF Public Health",
    "SF Business Registry",
    "SF DBI",
  ]),
  sourceLogo("Alameda Co.", "/icons/planning.png", [
    "Alameda County Environmental Health",
  ]),
  sourceLogo("Oakland", "/icons/planning.png", [
    "Oakland Planning",
  ]),
  sourceLogo("Alameda", "/icons/planning.png", [
    "Alameda Planning",
  ]),
  sourceLogo("Berkeley", "/icons/planning.png", ["Berkeley"]),
  sourceLogo("Fremont", "/icons/planning.png", ["Fremont"]),
  sourceLogo("Hayward", "/icons/planning.png", ["Hayward"]),
  sourceLogo("San Leandro", "/icons/planning.png", ["San Leandro"]),
  sourceLogo("Santa Clara Co.", "/icons/sources/santa-clara-county.png", [
    "Santa Clara County",
  ]),
  sourceLogo("San Jose", "/icons/sources/san-jose.png", ["San Jose"]),
  sourceLogo("Santa Clara", "/icons/sources/santa-clara-city.png", [
    "Santa Clara Planning",
  ]),
  sourceLogo("Palo Alto", "/icons/sources/palo-alto.png", ["Palo Alto"]),
  sourceLogo("Sunnyvale", "/icons/sources/sunnyvale.png", ["Sunnyvale"]),
  sourceLogo("Mountain View", "/icons/sources/mountain-view.png", [
    "Mountain View",
  ]),
  sourceLogo("Cupertino", "/icons/sources/cupertino.png", ["Cupertino"]),
  sourceLogo("Campbell", "/icons/sources/campbell.png", ["Campbell"]),
  sourceLogo("King County", "/icons/sources/king-county.png", [
    "King County",
  ]),
  sourceLogo("Seattle", "/icons/sources/seattle.png", ["Seattle"]),
  sourceLogo("Bellevue", "/icons/sources/bellevue.png", ["Bellevue"]),
  sourceLogo("Kirkland", "/icons/sources/kirkland.png", ["Kirkland"]),
  sourceLogo("Redmond", "/icons/sources/redmond.png", ["Redmond"]),
  sourceLogo("Riverside Health", "/icons/sources/riverside-health.png", [
    "Riverside Environmental Health",
  ]),
  sourceLogo("Riverside", "/icons/sources/riverside.png", ["Riverside"]),
  sourceLogo("San Bernardino", "/icons/sources/san-bernardino.png", [
    "San Bernardino",
  ]),
  sourceLogo("Ontario", "/icons/sources/ontario.png", ["Ontario"]),
  sourceLogo("Corona", "/icons/sources/corona.png", ["Corona"]),
  sourceLogo("Palm Springs", "/icons/sources/palm-springs.png", [
    "Palm Springs",
  ]),
  sourceLogo("Ventura County", "/icons/sources/ventura-county.png", [
    "Ventura County",
  ]),
  sourceLogo("Ventura", "/icons/sources/ventura-city.png", [
    "Ventura Building",
  ]),
  sourceLogo("Oxnard", "/icons/sources/oxnard.png", ["Oxnard"]),
  sourceLogo("Thousand Oaks", "/icons/sources/thousand-oaks.png", [
    "Thousand Oaks",
  ]),
  sourceLogo("Camarillo", "/icons/sources/camarillo.png", ["Camarillo"]),
  sourceLogo("SB County", "/icons/sources/santa-barbara-county.png", [
    "Santa Barbara Environmental",
  ]),
  sourceLogo("Santa Barbara", "/icons/sources/santa-barbara-city.png", [
    "Santa Barbara Planning",
  ]),
  sourceLogo("Goleta", "/icons/sources/goleta.png", ["Goleta"]),
  sourceLogo("Santa Maria", "/icons/sources/santa-maria.png", ["Santa Maria"]),
  sourceLogo("Lompoc", "/icons/sources/lompoc.png", ["Lompoc"]),
  sourceLogo("Kern County", "/icons/sources/kern-county.png", [
    "Kern Environmental",
    "Kern Planning",
  ]),
  sourceLogo("Bakersfield", "/icons/sources/bakersfield.png", ["Bakersfield"]),
  sourceLogo("Delano", "/icons/sources/delano.png", ["Delano"]),
  sourceLogo("Ridgecrest", "/icons/sources/ridgecrest.png", ["Ridgecrest"]),
  sourceLogo("Sacramento Co.", "/icons/sources/sacramento-county.png", [
    "Sacramento Environmental",
  ]),
  sourceLogo("Sacramento", "/icons/sources/sacramento-city.png", [
    "Sacramento Building",
  ]),
  sourceLogo("Roseville", "/icons/sources/roseville.png", ["Roseville"]),
  sourceLogo("Folsom", "/icons/sources/folsom.png", ["Folsom"]),
  sourceLogo("Elk Grove", "/icons/sources/elk-grove.png", ["Elk Grove"]),
  sourceLogo("DOB", "/icons/sources/nyc.png", ["NYC DOB"]),
  sourceLogo("Health", "/icons/sources/ny-state.png", ["NYC DOHMH"]),
  sourceLogo("Planning", "/icons/planning.png", ["NYC Planning"]),
  sourceLogo("NYC Biz", "/icons/sources/nyc.png", ["NYC Business Portal"]),
  sourceLogo("NY DOS", "/icons/sources/dos-new-york.png", ["NYS DOS"]),
  sourceLogo("NYS SLA", "/icons/sources/nys-sla.png", ["NYS SLA"]),
  sourceLogo("Nashville", "/icons/sources/nashville.png", [
    "Metro Nashville",
  ]),
  sourceLogo("Davidson Clerk", "/icons/sources/davidson-clerk.png", [
    "Davidson County Clerk",
  ]),
  sourceLogo("Louisville", "/icons/sources/louisville.png", ["Louisville"]),
  sourceLogo("Jefferson Clerk", "/icons/sources/jefferson-clerk.png", [
    "Jefferson County Clerk",
  ]),
  sourceLogo("Cincinnati", "/icons/sources/cincinnati.png", ["Cincinnati"]),
  sourceLogo("Hamilton Co.", "/icons/sources/hamilton-county.png", [
    "Hamilton County",
  ]),
  sourceLogo("CA ABC", "/icons/sources/abc-ca.png", [
    "California ABC",
    "Liquor applications",
    "Liquor control",
  ]),
  sourceLogo("TN ABC", "/icons/sources/abc-tn.png", ["Tennessee ABC"]),
  sourceLogo("KY ABC", "/icons/sources/abc-ky.png", ["Kentucky ABC"]),
  sourceLogo("Ohio Liquor", "/icons/sources/ohio-liquor.png", [
    "Ohio Liquor Control",
  ]),
  sourceLogo("CA SOS", "/icons/sources/sos-california.png", [
    "California SOS",
    "business filing",
  ]),
  sourceLogo("TN SOS", "/icons/sources/sos-tennessee-tristar.png", [
    "Tennessee SOS",
  ]),
  sourceLogo("KY SOS", "/icons/sources/sos-kentucky.png", ["Kentucky SOS"]),
  sourceLogo("OH SOS", "/icons/sources/sos-ohio.png", ["Ohio SOS"]),
  sourceLogo("WA SOS", "/icons/sources/sos-washington.png", [
    "Washington business filings",
  ]),
  sourceLogo("FBN", "/icons/sources/la-county-recorder.png", [
    "FBN filings",
    "Clerk/recorder",
  ]),
  sourceLogo("CEQA", "/icons/sources/ceqanet.png", ["CEQAnet"]),
  sourceLogo("Press", "/icons/sources/eater.png", [
    "Local press",
    "Press",
    "news",
  ]),
  sourceLogo("Openings", "/icons/sources/whatnow.png", [
    "Restaurant web",
    "Restaurant websites",
    "opening",
  ]),
  sourceLogo("Social", "/icons/sources/instagram.png", [
    "Social profiles",
    "Social announcements",
    "Instagram",
  ]),
  sourceLogo("Retail", "/icons/sources/loopnet.png", [
    "Retail real estate",
    "Retail leases",
  ]),
  sourceLogo("Malls", "/icons/sources/simon.png", ["Mall directories"]),
  sourceLogo("Hiring", "/icons/sources/indeed.png", [
    "Hiring signals",
    "Hiring posts",
  ]),
  sourceLogo("Permits", "/icons/planning.png", [
    "Permit portals",
    "Planning",
    "Building",
    "Development",
    "Permits",
  ]),
  sourceLogo("Health", "/icons/sources/la-county-health.png", [
    "Health",
    "DEH",
    "DPH",
    "DOHMH",
  ]),
  sourceLogo("Source", "/icons/sources/google.png", [/./]),
];

const countyNames: Record<string, string> = {
  "Inland Empire": "Riverside / San Bernardino",
  "Sacramento Valley": "Sacramento / Placer / Yolo",
  Nashville: "Davidson County",
  Louisville: "Jefferson County",
  Cincinnati: "Hamilton County",
  "New York City": "NYC borough counties",
};

function displayCountyName(area: CoverageArea) {
  return countyNames[area.name] ?? area.name;
}

function sourceLogoFor(source: string) {
  return (
    sourceLogos.find((logo) => logo.match(source)) ??
    sourceLogos[sourceLogos.length - 1]
  );
}

function sourceChipLabel(source: string, logo = sourceLogoFor(source)) {
  return logo.label === "Source" ? shortSourceLabel(source) : logo.label;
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

function shortSourceLabel(source: string) {
  if (/\babc\b|liquor/i.test(source)) return "ABC";
  if (/sos|business filing/i.test(source)) return "SOS";
  if (/health|deh|dph|dohmh/i.test(source)) return "Health";
  if (/business license|finance|tax/i.test(source)) return "License";
  if (/planning/i.test(source)) return "Planning";
  if (/development|building|permit|dbi|dob|ladbs|pds/i.test(source)) {
    return "Permits";
  }
  if (/fbn|clerk|recorder|registry|records/i.test(source)) return "DBA";
  if (/press|news|local/i.test(source)) return "Press";
  if (/restaurant web|web|opening/i.test(source)) return "Web";
  if (/social|instagram|facebook|tiktok/i.test(source)) return "Social";
  if (/retail|estate|lease|mall|directories/i.test(source)) return "Retail";
  if (/hiring|job/i.test(source)) return "Hiring";
  return source.split(/\s+/).slice(0, 2).join(" ");
}

function sourceMatchesTerritory(source: string, territoryName: string) {
  const sourceText = source.toLowerCase();
  const tokens = territoryName
    .toLowerCase()
    .split(/[\s/-]+/)
    .filter((token) => token.length > 2);
  const aliases: Record<string, string[]> = {
    "San Francisco": ["sf"],
    "New York City": ["nyc"],
  };
  const aliasTokens = aliases[territoryName] ?? [];

  return [...tokens, ...aliasTokens].some((token) => sourceText.includes(token));
}

function sourceMatchesArea(source: string, area: CoverageArea) {
  const sourceText = source.toLowerCase();
  const aliases: Record<string, string[]> = {
    "Los Angeles County": ["la county", "los angeles county"],
    "Orange County": ["oc ", "oc health", "orange county"],
    "San Diego County": ["san diego county"],
    "San Francisco County": ["sf ", "sf dbi", "sf public", "sf business"],
    "Alameda County": ["alameda county"],
    "Santa Clara County": ["santa clara county"],
    "King County": ["king county"],
    "New York City": ["nyc", "nys"],
    "Inland Empire": ["riverside", "san bernardino"],
    "Ventura County": ["ventura county"],
    "Santa Barbara County": ["santa barbara environmental"],
    "Kern County": ["kern"],
    "Sacramento Valley": ["sacramento"],
    Nashville: ["davidson", "metro nashville"],
    Louisville: ["jefferson", "louisville"],
    Cincinnati: ["hamilton", "cincinnati"],
  };

  return (aliases[area.name] ?? []).some((alias) => sourceText.includes(alias));
}

function sourcesForTerritory(area: CoverageArea, territory: CoverageTerritory) {
  const directDepartments = area.departments.filter((source) =>
    sourceMatchesTerritory(source, territory.name),
  );
  const areaWideDepartments = area.departments.filter(
    (source) =>
      !directDepartments.includes(source) && sourceMatchesArea(source, area),
  );
  const sourceBudget = territory.zips.length > 30 ? 6 : 5;

  return Array.from(
    new Set([
      ...directDepartments,
      ...areaWideDepartments.slice(0, 2),
      ...area.dataSources.slice(0, sourceBudget),
    ]),
  ).slice(0, sourceBudget);
}

function visibleSourcesForCard(sources: string[], limit = 2) {
  const visibleSources: string[] = [];
  const seenSourceFamilies = new Set<string>();

  for (const source of sources) {
    const logo = sourceLogoFor(source);
    const familyKey = `${logo.label}:${logo.path}`;

    if (seenSourceFamilies.has(familyKey)) continue;
    seenSourceFamilies.add(familyKey);
    visibleSources.push(source);

    if (visibleSources.length === limit) break;
  }

  return visibleSources.length > 0
    ? visibleSources
    : sources.slice(0, limit);
}

function areaForName(name: string) {
  return coverageAreas.find((area) => area.name === name) ?? coverageAreas[0];
}

function areasForState(group: StateGroup) {
  return group.areaNames.map(areaForName);
}

function totalZips(areas: CoverageArea[]) {
  return areas.reduce((sum, area) => sum + area.zipPoints.length, 0);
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

function hideBaseMapCityLabels(map: mapboxgl.Map) {
  const labelPattern =
    /(settlement|place-label|neighborhood|locality|postcode)/i;

  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type === "symbol" && labelPattern.test(layer.id)) {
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

function Icon({ name }: { name: "mail" | "store" }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.75,
    viewBox: "0 0 24 24",
    "aria-hidden": true,
  };

  const paths = {
    mail: (
      <>
        <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
        <path d="m4.5 7 7.5 6 7.5-6" />
      </>
    ),
    store: (
      <>
        <path d="M4 10h16l-1.4-5H5.4L4 10Z" />
        <path d="M6 10v9h12v-9M9 19v-5h6v5" />
      </>
    ),
  };

  return (
    <svg className={styles.icon} {...common}>
      {paths[name]}
    </svg>
  );
}

function StateOutlineIcon({ stateId }: { stateId: string }) {
  const iconPath = stateOutlineIcons[stateId] ?? stateOutlineIcons.CA;

  return (
    <span
      aria-hidden="true"
      className={styles.stateIcon}
      style={{ "--state-mask": `url("${iconPath}")` } as CSSProperties}
    />
  );
}

export default function CoverageMarketingPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [selectedStateId, setSelectedStateId] = useState(stateGroups[0].id);
  const [collapsedAreaIds, setCollapsedAreaIds] = useState<
    Record<string, boolean>
  >({});
  const territoryCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const selectedState =
    stateGroups.find((group) => group.id === selectedStateId) ?? stateGroups[0];
  const stateAreas = useMemo(() => areasForState(selectedState), [selectedState]);
  const [selectedAreaName, setSelectedAreaName] = useState(stateAreas[0].name);
  const selectedArea = stateAreas.some((area) => area.name === selectedAreaName)
    ? areaForName(selectedAreaName)
    : stateAreas[0];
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

  function selectState(group: StateGroup) {
    const nextAreas = areasForState(group);
    const nextArea = nextAreas[0];

    setSelectedStateId(group.id);
    setSelectedAreaName(nextArea.name);
    setActiveTerritoryName(null);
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
      territoryCardRefs.current[territoryId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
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
      setCollapsedAreaIds((current) => ({
        ...current,
        [selectedArea.id]: false,
      }));
      revealTerritoryCard(territoryId);
    }
  }

  return (
    <div className={styles.pageShell}>
      <Header session={session} hasBanner={false} />

      <main className={styles.page}>
        <section className={styles.hero}>
          <h1>Coverage across major metros and emerging markets.</h1>
          <p>
            Explore your TAM, source coverage, social signals, and new
            developments in each service area.
          </p>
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
          </div>

          <aside className={styles.controlPanel}>
            <div className={styles.stateTabs} aria-label="State coverage">
              {stateGroups.map((group) => {
                const areas = areasForState(group);
                const isSelected = selectedState.id === group.id;

                return (
                  <button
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
                      <span>{group.id}</span>
                      <strong>{totalZips(areas).toLocaleString()} ZIPs</strong>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className={styles.localeStack} aria-label="City coverage">
              {stateAreas.map((area) => (
                <CoverageAreaGrid
                  activeTerritoryName={activeTerritoryName}
                  area={area}
                  isCollapsed={Boolean(collapsedAreaIds[area.id])}
                  key={area.name}
                  onAreaPreview={() => previewCoverageArea(area)}
                  onTerritoryFocus={(territory) => {
                    setSelectedAreaName(area.name);
                    focusTerritory(territory);
                  }}
                  onToggleArea={() => toggleCoverageArea(area)}
                  registerTerritoryCard={(territoryId, node) => {
                    territoryCardRefs.current[territoryId] = node;
                  }}
                />
              ))}
            </div>
          </aside>
        </div>
      </section>

        <CoverageRequestForm userEmail={session?.user?.email ?? ""} />

        <section className={styles.footerCta}>
          <Icon name="mail" />
          <span>Need a specific county added?</span>
          <a href="mailto:david@openingsignal.com">Send territory</a>
        </section>
      </main>
    </div>
  );
}

function CoverageRequestForm({ userEmail }: { userEmail: string }) {
  const [areaRequest, setAreaRequest] = useState("");
  const [email, setEmail] = useState(userEmail);
  const [step, setStep] = useState<CoverageRequestStep>("area");
  const [status, setStatus] = useState<CoverageRequestStatus>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (userEmail && !email) {
      setEmail(userEmail);
    }
  }, [email, userEmail]);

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

  return (
    <section
      className={styles.requestPanel}
      aria-label={status === "sent" ? "Coverage request sent" : undefined}
      aria-labelledby={
        status === "sent" ? undefined : "coverage-request-title"
      }
      data-status={status}
    >
      {status !== "sent" ? (
        <div className={styles.requestCopy}>
          <h2 id="coverage-request-title">Don&apos;t see your area?</h2>
        </div>
      ) : null}

      {status === "sent" ? (
        <div className={styles.requestSuccess} role="status">
          We&apos;ll get back to you soon!
        </div>
      ) : (
        <form
          action="/api/coverage/request"
          className={styles.requestForm}
          method="post"
          onSubmit={handleSubmit}
        >
          {step === "area" ? (
            <>
              <div className={styles.requestField}>
                <label htmlFor="coverage-request-area">Cities or ZIPs</label>
                <div className={styles.requestAreaRow}>
                  <input
                    id="coverage-request-area"
                    name="requestedArea"
                    type="text"
                    value={areaRequest}
                    onChange={(event) => {
                      setAreaRequest(event.target.value);
                      setError("");
                    }}
                    placeholder="94107, Phoenix, Austin"
                    maxLength={500}
                    required
                  />
                  <button
                    aria-label="Continue to email"
                    className={styles.requestContinue}
                    onClick={continueToEmail}
                    type="button"
                  >
                    <ArrowRight aria-hidden="true" size={17} strokeWidth={2.3} />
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
                <label htmlFor="coverage-request-email">Email</label>
                <input
                  id="coverage-request-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  placeholder="you@company.com"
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
      )}
    </section>
  );
}

function CoverageAreaGrid({
  activeTerritoryName,
  area,
  isCollapsed,
  onAreaPreview,
  onTerritoryFocus,
  onToggleArea,
  registerTerritoryCard,
}: {
  activeTerritoryName: string | null;
  area: CoverageArea;
  isCollapsed: boolean;
  onAreaPreview: () => void;
  onTerritoryFocus: (territory: CoverageTerritory) => void;
  onToggleArea: () => void;
  registerTerritoryCard: (
    territoryId: string,
    node: HTMLButtonElement | null,
  ) => void;
}) {
  return (
    <section
      className={`${styles.localeGroup} ${
        isCollapsed ? styles.localeGroupCollapsed : ""
      }`}
      data-area-group-id={area.id}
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
          <span>{displayCountyName(area)}</span>
          <strong>
            {area.zipPoints.length.toLocaleString()} ZIP codes · {area.territories.length} areas
          </strong>
        </span>
        <span className={styles.localeGroupChevron} aria-hidden="true">
          <svg viewBox="0 0 16 16">
            <path d="m4.25 6.25 3.75 3.75 3.75-3.75" />
          </svg>
        </span>
      </button>

      <div aria-hidden={isCollapsed} className={styles.localeGroupBody}>
        <div className={styles.localeGroupViewport}>
          <div className={styles.localeGrid}>
            {area.territories.map((territory) => (
              <LocaleCoverageCard
                activeTerritoryName={activeTerritoryName}
                area={area}
                cardRef={(node) => registerTerritoryCard(territory.id, node)}
                isHidden={isCollapsed}
                key={territory.name}
                onTerritoryFocus={() => onTerritoryFocus(territory)}
                regionLabel={displayCountyName(area)}
                territory={territory}
              />
            ))}
          </div>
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
  regionLabel,
  territory,
}: {
  activeTerritoryName: string | null;
  area: CoverageArea;
  cardRef: (node: HTMLButtonElement | null) => void;
  isHidden: boolean;
  onTerritoryFocus: () => void;
  regionLabel: string;
  territory: CoverageTerritory;
}) {
  const sources = sourcesForTerritory(area, territory);
  const visibleSources = visibleSourcesForCard(sources);
  const remainingSources = sources.length - visibleSources.length;
  const isActive = activeTerritoryName === territory.name;
  const zipPreview = previewZipsForTerritory(area, territory);
  const sourceTitle = sources.join(" · ");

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
        <span className={styles.cardRegion}>{regionLabel}</span>
        <span className={styles.zipPreview} title={territory.zips.join(" · ")}>
          {zipPreview}
        </span>
      </span>

      <span className={styles.areaSources} aria-hidden="true" title={sourceTitle}>
        {visibleSources.map((source) => {
          const logo = sourceLogoFor(source);
          return (
            <span
              className={styles.sourceMini}
              key={source}
              title={source}
            >
              <img alt="" height="16" src={logo.path} width="16" />
              <span>{sourceChipLabel(source, logo)}</span>
            </span>
          );
        })}
        {remainingSources > 0 ? (
          <span className={styles.sourceMore}>+{remainingSources}</span>
        ) : null}
      </span>
    </button>
  );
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
  const onTerritoryClickRef = useRef(onTerritoryClick);
  const onTerritoryHoverRef = useRef(onTerritoryHover);

  useEffect(() => {
    onTerritoryClickRef.current = onTerritoryClick;
  }, [onTerritoryClick]);

  useEffect(() => {
    onTerritoryHoverRef.current = onTerritoryHover;
  }, [onTerritoryHover]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const [lon, lat] = centerOfBBox(area.bbox);
    const map = new mapboxgl.Map({
      attributionControl: true,
      boxZoom: false,
      center: [lon, lat],
      container: mapContainerRef.current,
      doubleClickZoom: false,
      dragPan: false,
      dragRotate: false,
      keyboard: false,
      pitchWithRotate: false,
      scrollZoom: false,
      style: "mapbox://styles/mapbox/light-v11",
      touchPitch: false,
      touchZoomRotate: false,
      zoom: 8,
    });

    mapRef.current = map;

    map.on("load", () => {
      hideBaseMapCityLabels(map);

      map.addSource("coverage-boundaries", {
        type: "geojson",
        data: "/data/coverage-areas.geojson",
        promoteId: "id",
      });
      map.addSource("territory-boundaries", {
        type: "geojson",
        data: "/data/city-areas.geojson",
        promoteId: "id",
      });
      map.addSource("zip-centroids", {
        type: "geojson",
        data: makePointFeatures(area, activeZips),
      });

      map.addLayer({
        id: "coverage-fill",
        type: "fill",
        source: "coverage-boundaries",
        filter: ["==", ["get", "id"], area.id],
        paint: {
          "fill-color": "#d8ead8",
          "fill-opacity": 0.32,
        },
      });

      map.addLayer({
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

      map.addLayer({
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

      map.addLayer({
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

      map.addLayer({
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

      map.addLayer({
        id: "territory-label",
        type: "symbol",
        source: "territory-boundaries",
        filter: ["==", ["get", "parentId"], area.id],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"],
          "text-size": [
            "case",
            ["==", ["get", "id"], activeTerritoryId ?? ""],
            12,
            10.5,
          ],
          "text-allow-overlap": true,
          "text-ignore-placement": true,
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

      map.fitBounds(area.bbox, { padding: 64, duration: 0 });
    });

    map.on("mousemove", "territory-fill", (event) => {
      const territoryId = event.features?.[0]?.properties?.id;
      if (typeof territoryId === "string") {
        map.getCanvas().style.cursor = "pointer";
        if (hoveredTerritoryIdRef.current !== territoryId) {
          hoveredTerritoryIdRef.current = territoryId;
          onTerritoryHoverRef.current(territoryId);
        }
      }
    });

    map.on("mouseleave", "territory-fill", () => {
      hoveredTerritoryIdRef.current = null;
      map.getCanvas().style.cursor = "default";
    });

    map.on("click", "territory-fill", (event) => {
      const territoryId = event.features?.[0]?.properties?.id;
      if (typeof territoryId === "string") {
        onTerritoryClickRef.current(territoryId);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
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

      map.setFilter("coverage-fill", ["==", ["get", "id"], area.id]);
      map.setFilter("coverage-line", ["==", ["get", "id"], area.id]);
      map.setFilter("territory-fill", ["==", ["get", "parentId"], area.id]);
      map.setFilter("territory-line", ["==", ["get", "parentId"], area.id]);
      map.setFilter("territory-label", ["==", ["get", "parentId"], area.id]);
      map.setLayoutProperty("territory-label", "text-size", [
        "case",
        ["==", ["get", "id"], activeTerritoryId ?? ""],
        12,
        10.5,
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
      map.stop();
      map.fitBounds(activeTerritory?.bbox ?? area.bbox, {
        duration: activeTerritory ? 760 : 520,
        easing: (time) => 1 - (1 - time) ** 3,
        essential: true,
        padding: activeTerritory ? 86 : 68,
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
  }, [activeTerritoryId, activeZips, area]);

  return <div className={styles.mapCanvas} ref={mapContainerRef} />;
}
