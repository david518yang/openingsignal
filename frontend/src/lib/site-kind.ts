import type { Restaurant } from "@/lib/api";

/**
 * What kind of site a lead's address is, from whichever land-use shape the
 * backend has written for it.
 *
 * Two shapes exist and they do not overlap cleanly. `address_details.zoning` is
 * the legacy GPLU-only lookup; `address_details.land_use` is land_use v2, which
 * folds building footprint, county assessor, parcel zoning and general plan
 * into one verdict. Measured on prod 2026-08-14 over 6,650 customer-visible
 * leads: 3,405 carry only `zoning`, 1,459 carry only `land_use`, 1,626 carry
 * both, 160 carry neither.
 *
 * The detail panel already prefers land_use — it is what renders "Residential
 * address — venue TBD". The list filter still read `zoning` alone, so a lead
 * whose only land-use data was v2 showed that badge and survived the "exclude
 * residential" filter at the same time. FWBAK at 4601 Chalet St, Bakersfield is
 * one: zoned R-1 Single-Unit Dwelling, a single family dwelling by footprint,
 * and visible with the filter on. 436 leads leaked the same way.
 *
 * Read land_use first, exactly as the detail panel does, so one lead cannot be
 * two things on one screen.
 */
/** The only field either function reads — so a map pin row fits too. */
export type LeadAddressDetails = Pick<Restaurant, "address_details">;

export type SiteKind =
  | "commercial"
  | "residential"
  | "mixed"
  | "industrial"
  | "other"
  | "unknown";

const LEGACY_TO_SITE_KIND: Record<string, SiteKind> = {
  residential: "residential",
  commercial: "commercial",
  mixed_use: "mixed",
  industrial: "industrial",
  manufacturing: "industrial",
  agriculture: "other",
  non_commercial: "other",
  other: "other",
};

export function leadSiteKind(restaurant: LeadAddressDetails): SiteKind {
  const verdict = restaurant.address_details?.land_use?.verdict;
  if (verdict && verdict.site_kind && verdict.site_kind !== "unknown") {
    return verdict.site_kind;
  }

  const zoning = restaurant.address_details?.zoning;
  if (!zoning) return "unknown";
  if (zoning.is_residential === true) return "residential";
  // Legacy classifications are sometimes namespaced ("residential:r1").
  const base = String(zoning.classification || "").toLowerCase().split(":")[0];
  return LEGACY_TO_SITE_KIND[base] ?? "unknown";
}

/**
 * True when the address is a home rather than a venue.
 *
 * Mixed-use is deliberately NOT residential. land_use v2 already tempers a
 * residential building footprint that sits on a commercial parcel down to
 * "mixed" — condo-over-retail, a restaurant on the ground floor of an
 * apartment block — so anything still reading "residential" here has no
 * commercial signal arguing against it.
 *
 * `unknown` is not residential. Most leads have no land-use data at all, and
 * hiding them would empty the map.
 */
export function isResidentialSite(restaurant: LeadAddressDetails): boolean {
  return leadSiteKind(restaurant) === "residential";
}
