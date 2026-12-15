import type { CoverageArea } from "@/components/landing/coverage-data";

/** One metro as stored in metros.generated.json: a /coverage area and its ZIPs. */
export interface MetroRecord {
  id: string;
  name: string;
  market: string;
  status: CoverageArea["status"];
  zips: string[];
}

/** Metro records from the /coverage areas: ZIPs sorted and deduped. */
export function metroRecordsFromAreas(areas: readonly CoverageArea[]): MetroRecord[] {
  return areas.map((area) => ({
    id: area.id,
    name: area.name,
    market: area.market,
    status: area.status,
    zips: Array.from(new Set(area.zipPoints.map((point) => point.zip))).sort(),
  }));
}
