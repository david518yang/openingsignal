/**
 * Retail leads are admin-only while retail is experimental (David's rule).
 * "Admin" is the profile tier `admin`: the same test `usePaidStatus` uses for
 * `isAdmin`, read from `requireRestaurantMapAccess(...).tier` on the server.
 *
 * Only lists and exports are closed. Single-lead reads by id stay open, so a
 * deep link to one lead (for example from a newsletter) keeps working.
 */

type MapAccessTier = { tier: string | null };

export function canReadRetailLeads(access: MapAccessTier): boolean {
  return access.tier === "admin";
}

/** A non-admin's `vertical=retail|all` gets the food feed they already see. */
export function leadVerticalForAccess(
  access: MapAccessTier,
  vertical: string | null | undefined
): string | null {
  const requested = vertical?.trim().toLowerCase() || null;

  if (canReadRetailLeads(access)) return requested;

  return requested === "retail" || requested === "all" ? null : requested;
}
