import metroRecords from "./metros.generated.json";
import type { MetroRecord } from "@/lib/metro-records";

/**
 * Metros for the Local / Regional / National plans. One metro = one /coverage
 * area. The data is metros.generated.json (npm run metros:generate), so this
 * module never loads the 1 MB coverage-data.ts.
 *
 * Importing this module loads the ZIP lists (~55 KB). Client components load
 * it with `await import("@/lib/metros")` so it stays out of first-load bundles.
 */

export interface MetroSummary {
  id: string;
  name: string;
  market: string;
  status: MetroRecord["status"];
  zipCount: number;
}

export interface MetroCover {
  /** The fewest metros that cover the known ZIPs, in METROS order. */
  metroIds: string[];
  /** ZIPs outside every metro, in input order. */
  unknownZips: string[];
}

// SAFETY: metros.generated.json is written by scripts/generate-metros.mjs from
// MetroRecord values; metros.test.ts checks it against coverageAreas.
const RECORDS = metroRecords as MetroRecord[];

const ZIPS_BY_METRO = new Map<string, readonly string[]>(
  RECORDS.map((record) => [record.id, record.zips])
);

const METRO_ORDER = new Map<string, number>(
  RECORDS.map((record, index) => [record.id, index])
);

const METROS_BY_ZIP = new Map<string, string[]>();

for (const record of RECORDS) {
  for (const zip of record.zips) {
    const ids = METROS_BY_ZIP.get(zip);

    if (ids) ids.push(record.id);
    else METROS_BY_ZIP.set(zip, [record.id]);
  }
}

export const METROS: readonly MetroSummary[] = RECORDS.map((record) => ({
  id: record.id,
  name: record.name,
  market: record.market,
  status: record.status,
  zipCount: record.zips.length,
}));

export function isMetroId(id: string): boolean {
  return ZIPS_BY_METRO.has(id);
}

/** The metro's ZIPs, sorted. Empty for an unknown id. */
export function metroZips(id: string): readonly string[] {
  return ZIPS_BY_METRO.get(id) ?? [];
}

/** Every ZIP of the given metros, deduped, in metro then ZIP order. */
export function zipsForMetros(ids: readonly string[]): string[] {
  const zips = new Set<string>();

  for (const id of ids) {
    for (const zip of metroZips(id)) zips.add(zip);
  }

  return Array.from(zips);
}

/** The metros that contain this ZIP (two for a border ZIP). */
export function metrosForZip(zip: string): readonly string[] {
  return METROS_BY_ZIP.get(zip) ?? [];
}

/**
 * The smallest set of metros that covers `zips`. A ZIP in one metro forces
 * that metro. Border ZIPs (in two metros) are then covered greedily: the metro
 * that covers the most still-uncovered ZIPs wins, ties go to METROS order.
 */
export function metrosForZips(zips: readonly string[] | ReadonlySet<string>): MetroCover {
  const unknownZips: string[] = [];
  const chosen = new Set<string>();
  const borderZips: string[] = [];
  const seen = new Set<string>();

  for (const zip of Array.from(zips)) {
    if (seen.has(zip)) continue;
    seen.add(zip);
    const ids = metrosForZip(zip);

    if (ids.length === 0) unknownZips.push(zip);
    else if (ids.length === 1) chosen.add(ids[0]);
    else borderZips.push(zip);
  }

  let uncovered = borderZips.filter((zip) => !metrosForZip(zip).some((id) => chosen.has(id)));

  while (uncovered.length > 0) {
    const counts = new Map<string, number>();

    for (const zip of uncovered) {
      for (const id of metrosForZip(zip)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }

    let best: string | null = null;

    for (const [id, count] of Array.from(counts)) {
      const bestCount = best === null ? -1 : counts.get(best) ?? 0;

      const wins =
        count > bestCount ||
        (count === bestCount && best !== null && (METRO_ORDER.get(id) ?? 0) < (METRO_ORDER.get(best) ?? 0));

      if (wins) best = id;
    }

    if (best === null) break;
    chosen.add(best);
    const picked = best;
    uncovered = uncovered.filter((zip) => !metrosForZip(zip).includes(picked));
  }

  const metroIds = Array.from(chosen).sort(
    (a, b) => (METRO_ORDER.get(a) ?? 0) - (METRO_ORDER.get(b) ?? 0)
  );

  return { metroIds, unknownZips };
}
