import {
  comingSoonMetros,
  coverageAreas,
  expansionAreaStates,
  type ComingSoonMetro,
  type CoverageArea,
  type CoverageStatus,
  type CoverageTerritory,
  type ExpansionAreaState,
} from "@/components/landing/coverage-data";

export type StateGroup = {
  id: string;
  label: string;
  areaNames: string[];
};

/**
 * Core state groups on /coverage. Display order is applied after expansion
 * areas are merged. Every name must match an area in
 * the generated `coverage-data.ts` (scripts/generate-coverage-data.mjs); the
 * unit test fails if one does not, and at runtime an unknown name is skipped
 * rather than rendered as another area.
 */
export const stateGroups: StateGroup[] = [
  {
    id: "CA",
    label: "California",
    areaNames: [
      "Los Angeles County",
      "Orange County",
      "San Diego County",
      "San Francisco County",
      "Santa Clara County",
      "East Bay",
      "San Mateo County",
      "Inland Empire",
      "Ventura County",
      "Central Coast",
      "Kern & South Valley",
      "Antelope Valley",
      "Sacramento Valley",
      "North Bay",
    ],
  },
  {
    id: "TX",
    label: "Texas",
    areaNames: ["Dallas-Fort Worth", "Houston", "Austin Metro", "San Antonio"],
  },
  {
    id: "FL",
    label: "Florida",
    areaNames: [
      "Miami-Dade County",
      "Broward County",
      "Palm Beach County",
      "Tampa Bay",
      "Orlando / Central Florida",
      "Southwest & First Coast",
    ],
  },
  {
    id: "NY",
    label: "New York",
    areaNames: ["New York City", "Long Island & Hudson Valley", "Upstate New York"],
  },
  { id: "IL", label: "Illinois", areaNames: ["Chicago", "Chicago Suburbs"] },
  { id: "GA", label: "Georgia", areaNames: ["Atlanta"] },
  {
    id: "CO",
    label: "Colorado",
    areaNames: ["Denver Metro", "Colorado Springs", "Front Range North"],
  },
  { id: "WA", label: "Washington", areaNames: ["King County"] },
  { id: "LA", label: "Louisiana", areaNames: ["New Orleans"] },
  {
    id: "IN",
    label: "Indiana",
    areaNames: ["Indianapolis Metro", "Fort Wayne", "Other Indiana Cities"],
  },
  { id: "TN", label: "Tennessee", areaNames: ["Nashville"] },
  { id: "KY", label: "Kentucky", areaNames: ["Louisville"] },
  { id: "OH", label: "Ohio", areaNames: ["Cincinnati"] },
  { id: "ND", label: "North Dakota", areaNames: ["North Dakota"] },
  { id: "SD", label: "South Dakota", areaNames: ["South Dakota"] },
];

export const stateMetroLines: Record<string, string> = {
  CA: "LA, OC, San Diego, Bay Area, Inland Empire, Central Coast, Bakersfield & Visalia, Sacramento",
  TX: "Dallas, Fort Worth, Houston, Austin, San Antonio",
  FL: "Miami, Fort Lauderdale, Palm Beach, Tampa Bay, Orlando, Jacksonville, Sarasota, Naples",
  NY: "NYC, Long Island, Upstate",
  IL: "Chicago, Evanston, Oak Park, Naperville",
  GA: "Atlanta",
  CO: "Denver, Colorado Springs, Boulder, Fort Collins",
  WA: "Seattle",
  LA: "New Orleans, Lafayette",
  IN: "Indianapolis, Fort Wayne, Lafayette, Evansville, South Bend",
  TN: "Nashville",
  KY: "Louisville",
  OH: "Cincinnati",
  MN: "Minneapolis, St. Paul",
  NJ: "Jersey City, Hoboken, Newark, Elizabeth",
  OK: "Oklahoma City, Tulsa, Edmond, Broken Arrow",
  NE: "Omaha, Lincoln, Bellevue",
  DE: "Wilmington, Newark, Rehoboth Beach, Lewes",
  ND: "Early coverage",
  SD: "Early coverage",
};

// California and New York lead by request; all other states (including DC)
// follow July 1, 2025 resident population, largest first (Census Vintage 2025).
// Include unlisted states so future expansion tabs get the same ordering.
// Source: https://www.census.gov/data/datasets/time-series/demo/popest/2020s-state-total.html
const stateDisplayOrder = [
  "CA", "NY", "TX", "FL", "PA", "IL", "OH", "GA", "NC", "MI", "NJ",
  "VA", "WA", "AZ", "TN", "MA", "IN", "MO", "MD", "CO", "WI", "MN",
  "SC", "AL", "LA", "KY", "OR", "OK", "CT", "UT", "NV", "IA", "AR",
  "KS", "MS", "NM", "ID", "NE", "WV", "HI", "NH", "ME", "MT", "RI",
  "DE", "SD", "ND", "AK", "DC", "VT", "WY",
];

function compareStates(left: string, right: string): number {
  const rank = (state: string) => {
    const index = stateDisplayOrder.indexOf(state);

    return index < 0 ? stateDisplayOrder.length : index;
  };

  return rank(left) - rank(right) || left.localeCompare(right);
}

/**
 * What each badge promises. The thresholds are checked against production
 * before a label changes (scripts/coverage-area-counts.mjs):
 *  - Live: 100+ visible leads in the area's ZIPs and 30+ newly visible in the
 *    last 30 days, with new discoveries still being created.
 *  - Expanding: 10+ visible leads and 10+ newly visible in the last 30 days.
 *  - Early: 10+ visible leads, but thin or stale flow.
 */
export const coverageStatusCopy: Record<CoverageStatus, string> = {
  Live: "Live: deep coverage with new leads every week",
  Expanding: "Expanding: growing coverage with fresh leads",
  Early: "Early: coverage is thin and new leads arrive less often",
};

/**
 * What a customer would see in the area's ZIPs: visible production leads and
 * how many became visible in the last 30 days, from the last counted run.
 */
export function leadCountLine(area: CoverageArea): string | null {
  if (!area.leads) return null;
  const { visible, new30 } = area.leads;

  return `${visible.toLocaleString("en-US")} leads · ${new30.toLocaleString("en-US")} added in 30 days`;
}

/** Fails closed: an unknown name returns undefined, never another area. */
export function areaForName(
  name: string,
  areas: readonly CoverageArea[] = coverageAreas,
): CoverageArea | undefined {
  return areas.find((area) => area.name === name);
}

export function areasForState(
  group: StateGroup,
  areas: readonly CoverageArea[] = coverageAreas,
): CoverageArea[] {
  return group.areaNames
    .map((name) => areaForName(name, areas))
    .filter((area): area is CoverageArea => Boolean(area));
}

/**
 * Expansion metros (scripts/coverage-expansion-metros.mjs) that the generator
 * promoted onto the map join their state's tab, or get a new tab.
 * Tab membership is automatic: promotion happens when
 * production counts cross the listing threshold at generation time.
 */
export function withExpansionAreas(
  groups: readonly StateGroup[] = stateGroups,
  areas: readonly CoverageArea[] = coverageAreas,
  expansionStates: Readonly<Record<string, ExpansionAreaState>> = expansionAreaStates,
): StateGroup[] {
  const merged = groups.map((group) => ({ ...group, areaNames: [...group.areaNames] }));

  for (const area of areas) {
    const state = expansionStates[area.name];

    if (!state) continue;
    let group = merged.find((candidate) => candidate.id === state.state);

    if (!group) {
      group = { id: state.state, label: state.stateLabel, areaNames: [] };
      merged.push(group);
    }

    if (!group.areaNames.includes(area.name)) group.areaNames.push(area.name);
  }

  return merged;
}

/** Nonempty state tabs, with CA/NY first, then descending state population. */
export function resolvedStateGroups(
  groups: readonly StateGroup[] = stateGroups,
  areas: readonly CoverageArea[] = coverageAreas,
  expansionStates: Readonly<Record<string, ExpansionAreaState>> = expansionAreaStates,
): StateGroup[] {
  return withExpansionAreas(groups, areas, expansionStates)
    .filter((group) => areasForState(group, areas).length > 0)
    .sort((left, right) => compareStates(left.id, right.id));
}

/** The generator's catch-all territory. It is a list of ZIPs, not a place. */
const REMAINDER_TERRITORY_NAME = "Surrounding ZIPs";
const MAX_MAP_CITY_LABELS = 8;

export type TerritoryLabelPoint = {
  id: string;
  name: string;
  /** 1 is the largest city by ZIP count. Lower ranks place first. */
  rank: number;
  lon: number;
  lat: number;
};

/** The area's ZIP centroid nearest the middle of the city's ZIPs. */
function labelPosition(area: CoverageArea, territory: CoverageTerritory) {
  const zips = new Set(territory.zips);
  const points = area.zipPoints.filter((point) => zips.has(point.zip));

  if (points.length === 0) {
    const [west, south, east, north] = territory.bbox;

    return { lon: (west + east) / 2, lat: (south + north) / 2 };
  }

  const lon = points.reduce((sum, point) => sum + point.lon, 0) / points.length;
  const lat = points.reduce((sum, point) => sum + point.lat, 0) / points.length;

  const distance = (point: { lon: number; lat: number }) =>
    (point.lon - lon) ** 2 + (point.lat - lat) ** 2;

  return points.reduce((nearest, point) =>
    distance(point) < distance(nearest) ? point : nearest,
  );
}

/**
 * Map labels for an area: one point for each of its largest named cities, and
 * for the active city if it is not one of them.
 */
export function territoryLabelPoints(
  area: CoverageArea,
  activeTerritoryId: string | null = null,
): TerritoryLabelPoint[] {
  return area.territories
    .filter((territory) => territory.name !== REMAINDER_TERRITORY_NAME)
    .sort(
      (left, right) =>
        right.zips.length - left.zips.length ||
        left.name.localeCompare(right.name),
    )
    .map((territory, index) => ({ territory, rank: index + 1 }))
    .filter(
      ({ territory, rank }) =>
        rank <= MAX_MAP_CITY_LABELS || territory.id === activeTerritoryId,
    )
    .map(({ territory, rank }) => {
      const { lon, lat } = labelPosition(area, territory);

      return { id: territory.id, name: territory.name, rank, lon, lat };
    });
}

export type ComingSoonState = {
  state: string;
  stateLabel: string;
  metros: ComingSoonMetro[];
};

/**
 * "New coverage zones" markets grouped by state, in the same order as tabs. These are named
 * only: no map tile, no ZIPs, no status badge, so they never read as coverage.
 */
export function comingSoonByState(
  metros: readonly ComingSoonMetro[] = comingSoonMetros,
  areas: readonly CoverageArea[] = coverageAreas,
): ComingSoonState[] {
  const listed = new Set(areas.map((area) => area.id));
  const groups: ComingSoonState[] = [];

  for (const metro of metros) {
    if (listed.has(metro.id)) continue;
    let group = groups.find((candidate) => candidate.state === metro.state);

    if (!group) {
      group = { state: metro.state, stateLabel: metro.stateLabel, metros: [] };
      groups.push(group);
    }

    group.metros.push(metro);
  }

  return groups.sort((left, right) => compareStates(left.state, right.state));
}

/** Promoted expansion metros are appended to the state's static line. */
export function metroLine(group: StateGroup) {
  const base = stateMetroLines[group.id];

  if (!base) return group.areaNames.join(", ");
  const core = stateGroups.find((candidate) => candidate.id === group.id)?.areaNames ?? [];
  const promoted = group.areaNames.filter((name) => !core.includes(name));

  return promoted.length ? `${base}, ${promoted.join(", ")}` : base;
}
