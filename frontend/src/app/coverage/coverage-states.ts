import type { CoverageArea, CoverageStatus } from "@/components/landing/coverage-data";
import { countLeadsByArea, type AreaLeadCounts, type VisibleLeadRow } from "@/lib/coverage-live-counts";
import { areasForState, coverageStatusCopy, resolvedStateGroups } from "./coverage-groups";

/**
 * One indexable page per state tab on /coverage (/coverage/<state-slug>).
 * Every state with at least one listed area gets a page; "New coverage zones"
 * states have no areas and no page, so a page never claims empty coverage.
 */
export type CoverageState = {
  /** Two-letter tab id from coverage-groups ("TX", "DC"). */
  id: string;
  label: string;
  slug: string;
  areas: CoverageArea[];
};

export type StateLeadTotals = { visible: number; new30: number; asOf: string | null };

/** The catch-all territory the generator adds; it is a ZIP list, not a city. */
const REMAINDER_TERRITORY_NAME = "Surrounding ZIPs";

const MAX_CITIES_PER_AREA = 8;

export function stateSlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function coverageStatePath(slug: string): string {
  return `/coverage/${slug}`;
}

export function coverageStates(): CoverageState[] {
  return resolvedStateGroups().map((group) => ({
    id: group.id,
    label: group.label,
    slug: stateSlug(group.label),
    areas: areasForState(group),
  }));
}

/**
 * One page per area, only in states with two or more areas. A one-area
 * state's page already is that area's page, so a second page would duplicate it.
 */
export type CoverageMetro = { state: CoverageState; area: CoverageArea; slug: string };

export function coverageMetroPath(stateSlugValue: string, metroSlug: string): string {
  return `/coverage/${stateSlugValue}/${metroSlug}`;
}

export function metrosForState(state: CoverageState): CoverageMetro[] {
  if (state.areas.length < 2) return [];

  return state.areas.map((area) => ({ state, area, slug: stateSlug(area.name) }));
}

export function coverageMetros(): CoverageMetro[] {
  return coverageStates().flatMap(metrosForState);
}

/** Fails closed: an unknown state or metro slug returns undefined. */
export function getCoverageMetro(stateSlugValue: string, metroSlug: string): CoverageMetro | undefined {
  const state = getCoverageState(stateSlugValue);

  return state ? metrosForState(state).find((metro) => metro.slug === metroSlug) : undefined;
}

/** Every state and metro page, for the sitemap. */
export function coveragePagePaths(): string[] {
  const paths: string[] = [];

  for (const state of coverageStates()) {
    paths.push(coverageStatePath(state.slug));

    for (const metro of metrosForState(state)) paths.push(coverageMetroPath(state.slug, metro.slug));
  }

  return paths;
}

/** Fails closed: an unknown slug returns undefined. */
export function getCoverageState(slug: string): CoverageState | undefined {
  return coverageStates().find((state) => state.slug === slug);
}

/** Live daily counts when page.tsx has them, else the committed counted run. */
export function withLiveCounts(areas: readonly CoverageArea[], live?: AreaLeadCounts): CoverageArea[] {
  return areas.map((area) => {
    const counts = live?.[area.id];

    return counts ? { ...area, leads: counts } : area;
  });
}

/** True when no ZIP sits in two of the given areas (LA and Orange County share some). */
export function areasAreDisjoint(areas: readonly CoverageArea[]): boolean {
  const owners = new Map<string, string>();

  for (const area of areas) {
    for (const { zip } of area.zipPoints) {
      const owner = owners.get(zip);

      if (owner !== undefined && owner !== area.id) return false;

      owners.set(zip, area.id);
    }
  }

  return true;
}

/**
 * State totals. With live rows, each lead counts once across the state's ZIPs.
 * Without them, area counts are summed only when no ZIP is shared; otherwise
 * the page shows per-area counts and no state total, so nothing is double counted.
 */
export function stateLeadTotals(
  areas: readonly CoverageArea[],
  rows?: readonly VisibleLeadRow[],
  now: Date = new Date(),
): StateLeadTotals {
  if (rows) {
    const zipPoints = areas.flatMap((area) => area.zipPoints);
    const counts = countLeadsByArea([{ id: "state", zipPoints }], rows, now).state;

    return { visible: counts.visible, new30: counts.new30, asOf: counts.asOf };
  }

  const none: StateLeadTotals = { visible: 0, new30: 0, asOf: null };

  if (!areasAreDisjoint(areas)) return none;

  let visible = 0;
  let new30 = 0;
  let asOf: string | null = null;

  for (const area of areas) {
    if (!area.leads) return none;

    visible += area.leads.visible;
    new30 += area.leads.new30;

    if (asOf === null || area.leads.asOf > asOf) asOf = area.leads.asOf;
  }

  return { visible, new30, asOf };
}

/** Named cities in an area, largest first by ZIP count, without the ZIP catch-all. */
export function areaCities(area: CoverageArea): string[] {
  const cities: { name: string; zips: number }[] = [];

  for (const territory of area.territories) {
    if (territory.name !== REMAINDER_TERRITORY_NAME) cities.push({ name: territory.name, zips: territory.zips.length });
  }

  cities.sort((left, right) => right.zips - left.zips || left.name.localeCompare(right.name));

  return cities.slice(0, MAX_CITIES_PER_AREA).map((city) => city.name);
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");

  if (names.length === 2) return `${names[0]} and ${names[1]}`;

  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** Year for titles. Pages revalidate daily, so it turns over within a day of New Year. */
export function coverageYear(now: Date = new Date()): number {
  return now.getUTCFullYear();
}

export function stateMetaTitle(state: Pick<CoverageState, "label">, year: number = coverageYear()): string {
  return `New Restaurants Opening in ${state.label} in ${year} | Pre-Opening Leads | OpeningSignal`;
}

export function stateMetaDescription(state: CoverageState): string {
  const areaNames = joinNames(state.areas.map((area) => area.name));

  return `Find new restaurants in ${state.label} before they open. Pre-opening restaurant leads in ${areaNames}, from permits, liquor licenses and business filings.`;
}

/** H1 stays short so the map heading fits one line; titles carry the year. */
export function stateH1(state: Pick<CoverageState, "label">): string {
  return `New restaurants opening in ${state.label}`;
}

export function stateIntro(state: CoverageState): string {
  const areaNames = joinNames(state.areas.map((area) => area.name));

  return `OpeningSignal finds restaurants in ${state.label} before they open, from building and health permits, liquor license applications and business filings. Our ${state.label} coverage includes ${areaNames}.`;
}

export function stateCountLine(totals: StateLeadTotals): string | null {
  if (totals.asOf === null) return null;

  return `${formatCount(totals.visible)} pre-opening and newly opened restaurants listed · ${formatCount(totals.new30)} added in the last 30 days · updated ${totals.asOf}`;
}

/** Rows for the area table: header first, as SimpleTable expects. */
export function stateAreaRows(state: CoverageState): string[][] {
  const rows = [["Area", "Coverage", "Cities", "Restaurants listed"]];

  for (const area of state.areas) {
    const leads = area.leads
      ? `${formatCount(area.leads.visible)} (${formatCount(area.leads.new30)} added in 30 days)`
      : "Not counted yet";

    rows.push([area.name, area.status, joinNames(areaCities(area)) || area.market, leads]);
  }

  return rows;
}

/** One line per coverage label the state's areas use, in Live, Expanding, Early order. */
export function stateStatusLines(state: CoverageState): string[] {
  const order: CoverageStatus[] = ["Live", "Expanding", "Early"];
  const used = new Set(state.areas.map((area) => area.status));
  const lines: string[] = [];

  for (const status of order) {
    if (used.has(status)) lines.push(coverageStatusCopy[status]);
  }

  return lines;
}

export function stateFaqs(state: CoverageState, totals: StateLeadTotals): { question: string; answer: string }[] {
  const areaLines: string[] = [];

  for (const area of state.areas) areaLines.push(metroPlace(area));

  const faqs = [
    {
      question: `Which ${state.label} cities does OpeningSignal cover?`,
      answer: `We cover ${joinNames(areaLines)}. Each area lists the ZIP codes it includes on the coverage map.`,
    },
    {
      question: `How do you find pre-opening restaurants in ${state.label}?`,
      answer: `We read records a restaurant files before it opens, such as building and health permits, liquor license applications and business registrations, plus local press. Each lead shows the record we found and when we found it.`,
    },
    {
      question: `Can I get new restaurant leads for my ZIP codes in ${state.label}?`,
      answer: "Yes. Pro is $50 a month for 30 ZIP codes, with a 14-day free trial. You choose the ZIP codes, and new openings in them arrive as we find them.",
    },
  ];

  if (totals.asOf === null) return faqs;

  return [
    {
      question: `How many new restaurants are opening in ${state.label}?`,
      answer: `OpeningSignal lists ${formatCount(totals.visible)} pre-opening and newly opened restaurants in ${state.label} today, and added ${formatCount(totals.new30)} in the last 30 days. The count updates daily.`,
    },
    ...faqs,
  ];
}

/** Area name, plus its market when the name does not already say it ("Broward County (Fort Lauderdale)"). */
export function metroPlace(area: CoverageArea): string {
  const name = area.name.toLowerCase();
  const market = area.market.toLowerCase();

  return name.includes(market) || market.includes(name) ? area.name : `${area.name} (${area.market})`;
}

export function metroMetaTitle(metro: CoverageMetro, year: number = coverageYear()): string {
  return `New Restaurants Opening in ${metroPlace(metro.area)}, ${metro.state.id} in ${year} | OpeningSignal`;
}

export function metroMetaDescription(metro: CoverageMetro): string {
  const cities = areaCities(metro.area).slice(0, 5);
  const where = cities.length > 0 ? `, across ${joinNames(cities)}` : "";

  return `Pre-opening restaurants in ${metroPlace(metro.area)}, ${metro.state.label}${where}. Find new restaurants before they open, from permits, liquor licenses and business filings.`;
}

export function metroH1(metro: CoverageMetro): string {
  return `New restaurants opening in ${metroPlace(metro.area)}`;
}

export function metroIntro(metro: CoverageMetro): string {
  const cities = areaCities(metro.area);
  const where = cities.length > 0 ? ` We cover ${joinNames(cities)}, and nearby ZIP codes.` : "";

  return `OpeningSignal finds restaurants opening in ${metroPlace(metro.area)}, ${metro.state.label}, before they open, from building and health permits, liquor license applications and business filings.${where}`;
}

export function metroCountLine(area: CoverageArea): string | null {
  if (!area.leads) return null;

  return stateCountLine({ visible: area.leads.visible, new30: area.leads.new30, asOf: area.leads.asOf });
}

/** City | ZIP codes rows, header first. The generator's catch-all becomes "Other ZIP codes", last. */
export function metroZipRows(area: CoverageArea): string[][] {
  const rows = [["City", "ZIP codes"]];
  let remainder: string[] | null = null;

  for (const territory of area.territories) {
    if (territory.name === REMAINDER_TERRITORY_NAME) {
      remainder = [...territory.zips];
      continue;
    }

    rows.push([territory.name, territory.zips.join(", ")]);
  }

  if (remainder && remainder.length > 0) rows.push(["Other ZIP codes", remainder.join(", ")]);

  return rows;
}

export function metroFaqs(metro: CoverageMetro): { question: string; answer: string }[] {
  const place = metroPlace(metro.area);
  const cities = areaCities(metro.area);
  const zipCount = new Set(metro.area.zipPoints.map((point) => point.zip)).size;

  const faqs = [
    {
      question: `Which cities and ZIP codes in ${place} do you cover?`,
      answer: `We cover ${zipCount.toLocaleString("en-US")} ZIP codes${cities.length > 0 ? `, including ${joinNames(cities)}` : ""}. The full list is on this page and on the coverage map.`,
    },
    {
      question: `How do you find pre-opening restaurants in ${place}?`,
      answer: "We read records a restaurant files before it opens, such as building and health permits, liquor license applications and business registrations, plus local press. Each lead shows the record we found and when we found it.",
    },
    {
      question: `Can I get new restaurant leads for my ZIP codes in ${place}?`,
      answer: "Yes. Pro is $50 a month for 30 ZIP codes, with a 14-day free trial. You choose the ZIP codes, and new openings in them arrive as we find them.",
    },
  ];

  if (!metro.area.leads) return faqs;

  return [
    {
      question: `How many new restaurants are opening in ${place}?`,
      answer: `OpeningSignal lists ${formatCount(metro.area.leads.visible)} pre-opening and newly opened restaurants in ${place} today, and added ${formatCount(metro.area.leads.new30)} in the last 30 days. The count updates daily.`,
    },
    ...faqs,
  ];
}
