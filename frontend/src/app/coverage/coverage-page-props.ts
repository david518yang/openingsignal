import {
  areasForState,
  comingSoonByState,
  metroLine,
  resolvedStateGroups,
} from "./coverage-groups";
import { stateSlug } from "./coverage-states";
import type {
  ClientCoverageArea,
  ComingSoonState,
  StateTabItem,
} from "./coverage-ui-helpers";

export type CoveragePageProps = {
  comingSoonStates: ComingSoonState[];
  initialAreas: ClientCoverageArea[];
  initialStateId: string;
  routeStateId: string | null;
  stateTabs: StateTabItem[];
};

/**
 * Build compact server props for `/coverage` and `/coverage/[state]`.
 * Ships only the initial state's areas (without zipPoints[].bbox or lead
 * counts); other state tabs load on demand from
 * `/data/coverage/states/<STATE>.json`.
 */
export function buildCoveragePageProps(routeStateId: string | null = null): CoveragePageProps {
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
    ({ leads: _leads, ...area }) => ({
      ...area,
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
    stateTabs,
  };
}
