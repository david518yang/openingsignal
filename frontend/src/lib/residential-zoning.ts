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

/**
 * A third hole, found 2026-08-14: the predicate read only the LEGACY shape.
 *
 * `address_details` carries two. `zoning` is the old GPLU-only lookup.
 * `land_use` is land_use v2, which folds building footprint, county assessor,
 * parcel zoning and general plan into one verdict. The detail panel already
 * prefers land_use — it is what renders "Residential address — venue TBD".
 * This predicate did not read it at all, so a lead whose only land-use data
 * was v2 showed that badge and survived the filter on the same screen.
 *
 * FWBAK, 4601 Chalet St Bakersfield, is the case: zoned R-1 Single-Unit
 * Dwelling, a single family dwelling by footprint, `zoning` block absent
 * entirely, visible on the map with the toggle on.
 *
 * Measured the same day over 6,651 customer-visible prod leads: 3,405 carry
 * only `zoning`, 1,459 only `land_use`, 1,626 both, 160 neither. The filter
 * excluded 299 leads; it should have excluded 735. All 436 it missed carry
 * `residential_conflict`, 431 of them at high confidence.
 */

/** The land-use shapes both `Restaurant` and `RestaurantPin` carry. */
export type ZoningBearing = {
  address_details?: {
    zoning?: {
      is_residential?: boolean;
      classification?: string;
    } | null;
    land_use?: {
      verdict?: {
        site_kind?: string;
      } | null;
    } | null;
  } | null;
};

/**
 * True when a lead should be hidden by the residential filter.
 *
 * Reads land_use v2 first and the legacy zoning block second, matching the
 * detail panel, so one lead cannot be two things on one screen.
 *
 * Only `residential` is excluded — `mixed_use`, `industrial`, `commercial` and
 * friends pass through, and so does a missing or null classification. A lead
 * whose land use was never looked up is not evidence of anything, and hiding it
 * would silently drop real leads (as of today, 477 prod rows still have a null
 * `address_details`).
 *
 * Mixed-use passes on purpose, and that matters more under v2 than it did
 * under the old shape. land_use v2 already tempers a residential building
 * footprint sitting on a commercial parcel down to `mixed` — condo-over-retail,
 * a restaurant on the ground floor of an apartment block. 920 visible leads
 * read `mixed` today and every one of them is a real venue.
 */
export function isResidentialLead(lead: ZoningBearing | null | undefined): boolean {
  const siteKind = lead?.address_details?.land_use?.verdict?.site_kind;

  if (siteKind && siteKind !== "unknown") return siteKind === "residential";

  const zoning = lead?.address_details?.zoning;

  if (!zoning) return false;

  if (zoning.is_residential === true) return true;
  // Some rows carry a qualified value like "residential:single_family".
  const base = (zoning.classification || "").toLowerCase().split(":")[0];

  return base === "residential";
}
