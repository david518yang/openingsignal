import { coverageAreas } from "@/components/landing/coverage-data";
import {
  countLeadsByArea,
  countLeadsByAreaFromZipTotals,
  type AreaLeadCounts,
  type VisibleLeadRow,
  type ZipLeadTotalRow,
} from "@/lib/coverage-live-counts";
import { createServiceRoleClient } from "@/lib/supabase-server";
import {
  areasForState,
  comingSoonByState,
  metroLine,
  resolvedStateGroups,
} from "./coverage-groups";
import {
  coverageStates,
  stateLeadTotals,
  stateSlug,
  withLiveCounts,
  type StateLeadTotals,
} from "./coverage-states";
import type {
  ClientCoverageArea,
  ComingSoonState,
  StateTabItem,
} from "./coverage-ui-helpers";

const PAGE_SIZE = 1000;

/**
 * Fast path: single SQL GROUP BY RPC (~10x faster than sequential OFFSET scans).
 * Returns undefined when the RPC migration is not yet deployed so callers fall
 * back to `visibleLeadRows()`.
 */
async function fetchZipLeadTotals(): Promise<ZipLeadTotalRow[] | undefined> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc("coverage_zip_lead_counts");

    if (!error && Array.isArray(data) && data.length > 0) {
      return data as ZipLeadTotalRow[];
    }

    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Visible prod lead ZIPs, read once per revalidate.
 * Returns undefined on any failure so pages fall back to the committed counts.
 */
export async function visibleLeadRows(): Promise<VisibleLeadRow[] | undefined> {
  try {
    const supabase = createServiceRoleClient();
    const rows: VisibleLeadRow[] = [];

    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("restaurants_prod")
        .select("zip_code, first_display_eligible_at")
        .eq("display_eligible", true)
        .order("id")
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw error;
      rows.push(...data);

      if (data.length < PAGE_SIZE) break;
    }

    // Never render zeros: an empty read means the query failed, not no leads.
    if (rows.length === 0) throw new Error("no display_eligible rows returned");

    return rows;
  } catch (error) {
    console.error("coverage: live lead counts failed, using static counts", error);

    return undefined;
  }
}

/** Visible prod leads per coverage area, or undefined to use the committed counts. */
export async function liveLeadCounts(): Promise<AreaLeadCounts | undefined> {
  const now = new Date();
  const zipTotals = await fetchZipLeadTotals();

  if (zipTotals) {
    return countLeadsByAreaFromZipTotals(coverageAreas, zipTotals, now);
  }

  const rows = await visibleLeadRows();

  return rows ? countLeadsByArea(coverageAreas, rows, now) : undefined;
}

export type CoverageMapData = {
  leadCounts?: AreaLeadCounts;
  /** Per state; each lead counts once even where areas share ZIPs. */
  stateTotals: Record<string, StateLeadTotals>;
};

/** Counts for the coverage map pages: per area, and per state without double counting. */
export async function coverageMapData(): Promise<CoverageMapData> {
  const now = new Date();
  const zipTotals = await fetchZipLeadTotals();

  if (zipTotals) {
    const leadCounts = countLeadsByAreaFromZipTotals(coverageAreas, zipTotals, now);
    const stateTotals: Record<string, StateLeadTotals> = {};

    for (const state of coverageStates()) {
      const zipPoints = state.areas.flatMap((area) => area.zipPoints);

      const counts = countLeadsByAreaFromZipTotals(
        [{ id: "state", zipPoints }],
        zipTotals,
        now,
      ).state;

      stateTotals[state.id] = {
        visible: counts.visible,
        new30: counts.new30,
        asOf: counts.asOf,
      };
    }

    return { leadCounts, stateTotals };
  }

  const rows = await visibleLeadRows();
  const leadCounts = rows ? countLeadsByArea(coverageAreas, rows, now) : undefined;
  const stateTotals: Record<string, StateLeadTotals> = {};

  for (const state of coverageStates()) {
    stateTotals[state.id] = stateLeadTotals(withLiveCounts(state.areas, leadCounts), rows, now);
  }

  return { leadCounts, stateTotals };
}

export type CoveragePageProps = {
  comingSoonStates: ComingSoonState[];
  initialAreas: ClientCoverageArea[];
  initialStateId: string;
  routeStateId: string | null;
  leadCounts?: AreaLeadCounts;
  stateTabs: StateTabItem[];
  stateTotals: Record<string, StateLeadTotals>;
};

/**
 * Build compact server props for `/coverage` and `/coverage/[state]`.
 * Ships only the initial state's areas (without unused zipPoints[].bbox);
 * other state tabs load on demand from `/data/coverage/states/<STATE>.json`.
 */
export async function buildCoveragePageProps(
  routeStateId: string | null = null,
): Promise<CoveragePageProps> {
  const { leadCounts, stateTotals } = await coverageMapData();
  const groups = resolvedStateGroups();

  const stateTabs: StateTabItem[] = groups.map((group) => ({
    ...group,
    slug: stateSlug(group.label),
    metroLine: metroLine(group),
  }));

  const initialState =
    (routeStateId ? groups.find((group) => group.id === routeStateId) : undefined) ??
    groups[0];

  const initialAreas: ClientCoverageArea[] = areasForState(initialState).map(
    (area) => ({
      ...area,
      leads: leadCounts?.[area.id] ?? area.leads,
      zipPoints: area.zipPoints.map((pt) => ({
        zip: pt.zip,
        lon: Math.round(pt.lon * 10000) / 10000,
        lat: Math.round(pt.lat * 10000) / 10000,
      })),
    }),
  );

  return {
    comingSoonStates: comingSoonByState(),
    initialAreas,
    initialStateId: initialState.id,
    routeStateId,
    leadCounts,
    stateTabs,
    stateTotals,
  };
}
