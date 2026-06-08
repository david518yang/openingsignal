export interface PlanAccessProfile {
  tier?: string | null;
  team_id?: string | null;
  subscription_status?: string | null;
}

export const CURRENT_PAID_PLAN_TIERS = new Set(["pro", "max", "team"]);
export const ACTIVE_PLAN_STATUSES = new Set(["active", "trialing", "past_due"]);

export function normalizePlanValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

export function hasActiveSubscriptionStatus(value: unknown): boolean {
  const normalized = normalizePlanValue(value);
  return Boolean(normalized && ACTIVE_PLAN_STATUSES.has(normalized));
}

export function hasDirectCurrentPlanAccess(
  profile: PlanAccessProfile | null | undefined
): boolean {
  if (!profile) return false;

  const tier = normalizePlanValue(profile.tier);
  if (tier === "admin") return true;

  return Boolean(
    tier &&
      CURRENT_PAID_PLAN_TIERS.has(tier) &&
      hasActiveSubscriptionStatus(profile.subscription_status)
  );
}

export function hasCurrentPlanAccess(
  profile: PlanAccessProfile | null | undefined
): boolean {
  if (hasDirectCurrentPlanAccess(profile)) return true;
  return Boolean(normalizePlanValue(profile?.team_id));
}
