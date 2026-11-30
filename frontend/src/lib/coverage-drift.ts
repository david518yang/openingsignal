/**
 * Coverage-asset drift: committed `coverageAreas` vs eligible production geography.
 *
 * The public coverage page is built from static assets (`coverage-data.ts`,
 * `public/data/*.json`). Ingestion never updates them, so the only way the
 * page stays honest is a periodic comparison against `restaurants_prod`
 * rows with `display_eligible = true`.
 *
 * Two kinds of area exist in the generator:
 *  - Production-derived state areas (ND, SD): every territory and ZIP point
 *    comes from an eligible production row. Any difference here is drift and
 *    must be fixed by regenerating.
 *  - Geography-derived metro areas (everything else): ZIPs are the Census
 *    ZCTAs inside configured counties/places, independent of which rows are
 *    eligible. Differences there are informational (coverage gaps), not drift.
 *
 * Everything in this module is pure and deterministic (sorted output) so the
 * check can run offline against a snapshot and be unit-tested.
 */

export interface ProductionGeographyRow {
  state?: string | null;
  city?: string | null;
  zip_code?: string | null;
}

export interface CoverageAreaLike {
  id: string;
  territories: { name: string; zips: string[] }[];
  zipPoints: { zip: string }[];
}

export interface StateGeography {
  zips: string[];
  cities: string[];
  rows: number;
}

export interface StateDrift {
  state: string;
  productionDerived: boolean;
  committed: StateGeography;
  production: StateGeography;
  addedZips: string[];
  removedZips: string[];
  addedCities: string[];
  removedCities: string[];
  /** ZIPs present in production but deliberately excluded (with reason). */
  excludedZips: { zip: string; reason: string }[];
  drift: boolean;
}

export interface DriftReport {
  states: StateDrift[];
  drift: boolean;
  driftStates: string[];
}

/** State areas whose assets are generated from eligible production rows. */
export const PRODUCTION_DERIVED_STATES: readonly string[] = ["ND", "SD"];

/** Area-id prefixes that do not equal a state code. */
const AREA_PREFIX_STATE: Record<string, string> = { nyc: "NY" };

export function stateForAreaId(id: string): string {
  const prefix = id.split("-")[0] ?? "";

  return AREA_PREFIX_STATE[prefix] ?? prefix.toUpperCase();
}

export function normalizeZip(value: unknown): string | null {
  const zip = String(value ?? "").trim();

  return /^\d{5}$/.test(zip) ? zip : null;
}

export function normalizeCity(value: unknown): string | null {
  const city = String(value ?? "").trim().replace(/\s+/g, " ");

  return city ? city : null;
}

function sorted(values: Iterable<string>): string[] {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
}

export function summarizeProductionGeography(
  rows: readonly ProductionGeographyRow[],
): Record<string, StateGeography> {
  const acc = new Map<string, { zips: Set<string>; cities: Set<string>; rows: number }>();

  for (const row of rows) {
    const state = String(row.state ?? "").trim().toUpperCase();

    if (!/^[A-Z]{2}$/.test(state)) continue;
    const entry = acc.get(state) ?? { zips: new Set(), cities: new Set(), rows: 0 };
    entry.rows += 1;
    const zip = normalizeZip(row.zip_code);

    if (zip) entry.zips.add(zip);
    const city = normalizeCity(row.city);

    if (city) entry.cities.add(city);
    acc.set(state, entry);
  }

  return Object.fromEntries(
    Array.from(acc.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([state, entry]) => [
        state,
        { zips: sorted(entry.zips), cities: sorted(entry.cities), rows: entry.rows },
      ]),
  );
}

export function summarizeCommittedCoverage(
  areas: readonly CoverageAreaLike[],
): Record<string, StateGeography> {
  const acc = new Map<string, { zips: Set<string>; cities: Set<string> }>();

  for (const area of areas) {
    const state = stateForAreaId(area.id);
    const entry = acc.get(state) ?? { zips: new Set(), cities: new Set() };

    for (const point of area.zipPoints) entry.zips.add(point.zip);

    for (const territory of area.territories) entry.cities.add(territory.name);
    acc.set(state, entry);
  }

  return Object.fromEntries(
    Array.from(acc.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([state, entry]) => [
        state,
        { zips: sorted(entry.zips), cities: sorted(entry.cities), rows: 0 },
      ]),
  );
}

export interface CompareOptions {
  /** ZIP -> reason. Production ZIPs the generator rejects on geography grounds. */
  excludedZips?: Record<string, string>;
  /** Override which states are treated as production-derived. */
  productionDerivedStates?: readonly string[];
}

const EMPTY: StateGeography = { zips: [], cities: [], rows: 0 };

export function compareCoverage(
  committed: Record<string, StateGeography>,
  production: Record<string, StateGeography>,
  options: CompareOptions = {},
): DriftReport {
  const excluded = options.excludedZips ?? {};
  const derived = new Set(options.productionDerivedStates ?? PRODUCTION_DERIVED_STATES);
  const states = sorted([...Object.keys(committed), ...Object.keys(production)]);

  const result: StateDrift[] = states.map((state) => {
    const c = committed[state] ?? EMPTY;
    const p = production[state] ?? EMPTY;
    const committedZips = new Set(c.zips);
    const committedCities = new Set(c.cities);
    const productionZips = new Set(p.zips);
    const productionCities = new Set(p.cities);

    const excludedZips = p.zips
      .filter((zip) => !committedZips.has(zip) && zip in excluded)
      .map((zip) => ({ zip, reason: excluded[zip] }));

    const addedZips = p.zips.filter((zip) => !committedZips.has(zip) && !(zip in excluded));
    const removedZips = c.zips.filter((zip) => !productionZips.has(zip));
    const addedCities = p.cities.filter((city) => !committedCities.has(city));
    const removedCities = c.cities.filter((city) => !productionCities.has(city));
    const productionDerived = derived.has(state);

    return {
      state,
      productionDerived,
      committed: c,
      production: p,
      addedZips,
      removedZips,
      addedCities,
      removedCities,
      excludedZips,
      drift:
        productionDerived &&
        (addedZips.length > 0 ||
          removedZips.length > 0 ||
          addedCities.length > 0 ||
          removedCities.length > 0),
    };
  });

  const driftStates = result.filter((entry) => entry.drift).map((entry) => entry.state);

  return { states: result, drift: driftStates.length > 0, driftStates };
}

function list(values: readonly string[], limit = 12): string {
  if (!values.length) return "-";
  const shown = values.slice(0, limit).join(", ");

  return values.length > limit ? `${shown} (+${values.length - limit})` : shown;
}

/** Markdown drift table, one row per state, deterministic. */
export function formatDriftTable(report: DriftReport): string {
  const lines = [
    "| State | Basis | Committed ZIPs/cities | Eligible ZIPs/cities (rows) | ZIPs added | ZIPs removed | Cities added | Cities removed | Drift |",
    "|---|---|---|---|---|---|---|---|---|",
  ];

  for (const s of report.states) {
    lines.push(
      `| ${s.state} | ${s.productionDerived ? "production" : "geography"} | ${s.committed.zips.length}/${s.committed.cities.length} | ${s.production.zips.length}/${s.production.cities.length} (${s.production.rows}) | ${list(s.addedZips)} | ${list(s.removedZips)} | ${list(s.addedCities)} | ${list(s.removedCities)} | ${s.productionDerived ? (s.drift ? "YES" : "no") : "n/a"} |`,
    );
  }

  return lines.join("\n");
}
