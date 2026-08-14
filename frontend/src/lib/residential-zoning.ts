/**
 * The single definition of "this lead sits on residential land".
 *
 * The "hide residential leads" toggle is on by default, so this predicate
 * decides what most users see most of the time. It used to live inline in
 * `RestaurantLayout`'s list filter only, which left two holes:
 *
 *  1. Map pins were fetched with their own narrower column list that did not
 *     include `address_details`, so a pin could not be judged at all.
 *  2. The map only re-filtered its pins when some *other* client filter was
 *     active, so with just the residential toggle on it rendered every pin.
 *
 * Yahweh's Cafe (`b03e913b`) is the case that surfaced it: `address_details.
 * zoning` is `{classification: "residential", is_residential: true, code
 * "R-1"}` in both tables, the card was correctly hidden from the list, and the
 * pin stayed on the map.
 */

/** The zoning shape both `Restaurant` and `RestaurantPin` carry. */
export type ZoningBearing = {
  address_details?: {
    zoning?: {
      is_residential?: boolean;
      classification?: string;
    } | null;
  } | null;
};

/**
 * True when a lead should be hidden by the residential filter.
 *
 * Only `residential` is excluded — `mixed_use`, `industrial`, `commercial` and
 * friends pass through, and so does a missing or null classification. A lead
 * whose zoning was never looked up is not evidence of anything, and hiding it
 * would silently drop real leads (as of today, 477 prod rows still have a null
 * `address_details`).
 */
export function isResidentialLead(lead: ZoningBearing | null | undefined): boolean {
  const zoning = lead?.address_details?.zoning;
  if (!zoning) return false;
  if (zoning.is_residential === true) return true;
  // Some rows carry a qualified value like "residential:single_family".
  const base = (zoning.classification || "").toLowerCase().split(":")[0];
  return base === "residential";
}
