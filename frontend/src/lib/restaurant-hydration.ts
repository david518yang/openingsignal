/** Cap shared by the hydrate API and visible-card prefetch. */
export const MAX_RESTAURANT_HYDRATE_IDS = 40;

type HydrationMarker = {
  evidence?: unknown;
  evidence_hydrated?: boolean;
  photos?: unknown;
};

/** True when a restaurant already has merged evidence payloads for the detail panel. */
export function restaurantHasHydratedEvidence(
  restaurant: HydrationMarker | null | undefined
): boolean {
  if (!restaurant) return false;

  if (restaurant.evidence_hydrated === true) return true;

  if (Array.isArray(restaurant.photos)) return true;

  if (!restaurant.evidence || typeof restaurant.evidence !== "object") {
    return false;
  }

  if (Array.isArray(restaurant.evidence)) {
    return restaurant.evidence.length > 0;
  }

  return Object.keys(restaurant.evidence as Record<string, unknown>).length > 0;
}
