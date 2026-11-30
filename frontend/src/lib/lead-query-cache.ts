import { QueryClient, type QueryKey } from "@tanstack/react-query";
import type { Restaurant, RestaurantPin } from "@/lib/api";

/** Same window as the server pin cache (PIN_CACHE_TTL_MS). */
export const LEAD_CACHE_FRESH_MS = 60_000;

/** A scope the user left more than this long ago is dropped. */
export const LEAD_CACHE_GC_MS = 10 * 60_000;

export type LeadListSnapshot = {
  restaurants: Restaurant[];
  total: number;
  /** False while rows 50-999 are still loading or failed. */
  complete: boolean;
};

export type LeadPinsSnapshot = {
  pins: RestaurantPin[];
  recentlyAddedIds: string[];
  mostRecentDate: string | null;
  zipCodeOptions: string[];
};

const sortedZips = (zips: readonly string[]) => [...zips].sort();

export function leadListKey(scope: {
  zips: readonly string[];
  vertical: string | undefined;
  sort: string | undefined;
}): QueryKey {
  return [
    "lead-list",
    scope.vertical ?? "food",
    scope.sort ?? "default",
    sortedZips(scope.zips),
  ];
}

export function leadPinsKey(scope: {
  zips: readonly string[];
  vertical: string | undefined;
}): QueryKey {
  return ["lead-pins", scope.vertical ?? "food", sortedZips(scope.zips)];
}

/** Cached data for a key, and whether it is still inside the fresh window. */
export function readCached<T>(
  client: QueryClient,
  key: QueryKey,
  now = Date.now()
): { data: T; fresh: boolean } | null {
  const state = client.getQueryState<T>(key);

  if (!state || state.data === undefined) return null;

  return {
    data: state.data,
    fresh: now - state.dataUpdatedAt < LEAD_CACHE_FRESH_MS,
  };
}

export function createLeadQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: LEAD_CACHE_FRESH_MS,
        gcTime: LEAD_CACHE_GC_MS,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

let browserClient: QueryClient | undefined;
let cachedUserId: string | null | undefined;

/** One client per browser tab, so a scope survives leaving and re-entering the map. */
export function getLeadQueryClient(): QueryClient {
  if (typeof window === "undefined") return createLeadQueryClient();
  browserClient ??= createLeadQueryClient();

  return browserClient;
}

/**
 * Lead rows are per user (saved state, pipeline stage, territory). Drop every
 * cached scope when the signed-in user changes or signs out.
 */
export function syncLeadCacheUser(
  userId: string | null,
  client: QueryClient = getLeadQueryClient()
): void {
  if (cachedUserId !== undefined && cachedUserId !== userId) client.clear();
  cachedUserId = userId;
}
