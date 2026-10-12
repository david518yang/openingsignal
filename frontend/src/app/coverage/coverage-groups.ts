import {
  coverageAreas,
  type CoverageArea,
  type CoverageStatus,
} from "@/components/landing/coverage-data";

export type StateGroup = {
  id: string;
  label: string;
  areaNames: string[];
};

/**
 * State tabs on /coverage, strongest first. Every name must match an area in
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
  { id: "IL", label: "Illinois", areaNames: ["Chicago"] },
  { id: "MA", label: "Massachusetts", areaNames: ["Boston"] },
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
  CA: "LA, OC, San Diego, Bay Area, Inland Empire, Central Coast, Central Valley, Sacramento",
  TX: "Dallas, Fort Worth, Houston, Austin, San Antonio",
  FL: "Miami, Fort Lauderdale, Palm Beach, Tampa Bay, Orlando",
  NY: "NYC, Long Island, Upstate",
  IL: "Chicago, DuPage",
  MA: "Boston, Cambridge",
  GA: "Atlanta",
  CO: "Denver, Colorado Springs, Boulder, Fort Collins",
  WA: "Seattle",
  LA: "New Orleans, Lafayette",
  IN: "Indianapolis, Fort Wayne, Lafayette, Evansville, South Bend",
  TN: "Nashville",
  KY: "Louisville",
  OH: "Cincinnati",
  ND: "Early coverage",
  SD: "Early coverage",
};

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

/** State tabs that resolve to at least one area; empty states are hidden. */
export function resolvedStateGroups(
  groups: readonly StateGroup[] = stateGroups,
  areas: readonly CoverageArea[] = coverageAreas,
): StateGroup[] {
  return groups.filter((group) => areasForState(group, areas).length > 0);
}

export function metroLine(group: StateGroup) {
  return stateMetroLines[group.id] ?? group.areaNames.join(", ");
}
