/**
 * Which leads a metro plan may read. Local covers 1 metro and Regional 5; every
 * other plan reads all leads.
 */
import { planMetroIds } from "@/lib/metro-limits";
import { zipsForMetros } from "@/lib/metros";
import { METRO_PLAN_LIMITS, isMetroPlanTier, parsePlanTier } from "@/lib/plan-limits";
import { resolveZipLimitOverride } from "@/lib/zip-limits";

export interface PlanZipScope {
  metroIds: readonly string[];
  zips: ReadonlySet<string>;
}

export interface PlanZipProfile {
  tier?: string | null;
  unlimited_zipcodes?: boolean | null;
  zipcodes?: readonly string[] | null;
  total_zips?: readonly string[] | null;
}

/**
 * The metros of the account's own plan, or null when the plan covers every ZIP.
 * `email` must be the verified login e-mail: profiles.email is open to edits.
 *
 * This does not look at teams; `resolvePlanZipScope` (plan-lead-scope.ts) does.
 */
export function ownPlanZipScope(
  profile: PlanZipProfile | null | undefined,
  email: string | null | undefined
): PlanZipScope | null {
  const tier = parsePlanTier(profile?.tier);

  if (!profile || !isMetroPlanTier(tier)) return null;

  const { metros } = METRO_PLAN_LIMITS[tier];

  const capLifted =
    !Number.isFinite(metros) ||
    profile.unlimited_zipcodes === true ||
    resolveZipLimitOverride(email) === Infinity;

  if (capLifted) return null;

  const metroIds = planMetroIds(metros, profile.zipcodes ?? [], profile.total_zips ?? []);

  return { metroIds, zips: new Set(zipsForMetros(metroIds)) };
}

/** A lead's zip_code can hold ZIP+4 or a list. No ZIP is outside every metro. */
export function zipInScope(scope: PlanZipScope | null, zipCode: string | null | undefined): boolean {
  if (!scope) return true;

  return (zipCode?.match(/(?<!\d)\d{5}(?!\d)/g) ?? []).some((zip) => scope.zips.has(zip));
}

export function filterRowsToPlan<T extends { zip_code?: string | null }>(
  rows: T[],
  scope: PlanZipScope | null
): T[] {
  return scope ? rows.filter((row) => zipInScope(scope, row.zip_code)) : rows;
}
