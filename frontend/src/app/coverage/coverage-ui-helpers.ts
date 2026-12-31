/**
 * Pure client-safe types & helpers for /coverage.
 * Deliberately does NOT import `coverage-data.ts` (1.1 MB) so the client bundle
 * receives only the active state's data (~15-65 KB JSON).
 */
import type {
  ComingSoonMetro,
  CoverageArea,
  CoverageStatus,
  CoverageTerritory,
} from "@/components/landing/coverage-data";

export type { ComingSoonMetro, CoverageStatus, CoverageTerritory };

export type ClientCoverageZipPoint = {
  zip: string;
  lon: number;
  lat: number;
};

/** No `leads`: coverage pages do not show lead counts. */
export type ClientCoverageArea = Omit<CoverageArea, "zipPoints" | "leads"> & {
  zipPoints: ClientCoverageZipPoint[];
};

export type StateTabItem = {
  id: string;
  label: string;
  slug: string;
  areaNames: string[];
  metroLine: string;
};

export function stateSlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function coverageStatePath(slug: string): string {
  return `/coverage/${slug}`;
}

export function coverageMetroPath(stateSlugValue: string, metroSlug: string): string {
  return `/coverage/${stateSlugValue}/${metroSlug}`;
}

export function coverageYear(now: Date = new Date()): number {
  return now.getUTCFullYear();
}

export function stateMetaTitle(
  state: Pick<StateTabItem, "label">,
  year: number = coverageYear(),
): string {
  return `New Restaurants Opening in ${state.label} in ${year} | Pre-Opening Leads | OpeningSignal`;
}

export function stateH1(state: Pick<StateTabItem, "label">): string {
  return `New restaurants opening in ${state.label}`;
}

export function clientAreaCities(
  area: Pick<ClientCoverageArea, "territories">,
  maxCities = 8,
): string[] {
  const cities: { name: string; zips: number }[] = [];

  for (const territory of area.territories) {
    if (territory.name !== REMAINDER_TERRITORY_NAME) {
      cities.push({ name: territory.name, zips: territory.zips.length });
    }
  }

  cities.sort(
    (left, right) => right.zips - left.zips || left.name.localeCompare(right.name),
  );

  return cities.slice(0, maxCities).map((city) => city.name);
}

export type ComingSoonState = {
  state: string;
  stateLabel: string;
  metros: ComingSoonMetro[];
};

export const coverageStatusCopy: Record<CoverageStatus, string> = {
  Live: "Live: deep coverage with new leads every week",
  Expanding: "Expanding: growing coverage with fresh leads",
  Early: "Early: coverage is thin and new leads arrive less often",
};

const REMAINDER_TERRITORY_NAME = "Surrounding ZIPs";
const MAX_MAP_CITY_LABELS = 8;

export type TerritoryLabelPoint = {
  id: string;
  name: string;
  rank: number;
  lon: number;
  lat: number;
};

function labelPosition(area: ClientCoverageArea, territory: CoverageTerritory) {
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

export function territoryLabelPoints(
  area: ClientCoverageArea,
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
