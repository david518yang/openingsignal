import { INDIVIDUAL_PAID_TIERS } from "@/lib/plan-limits";

export interface PlanAccessProfile {
  tier?: string | null;
  subscription_status?: string | null;
  subscription_cancel_at?: string | null;
}

export const CURRENT_PAID_PLAN_TIERS = new Set<string>([...INDIVIDUAL_PAID_TIERS, "team"]);
export const ACTIVE_PLAN_STATUSES = new Set(["active", "trialing", "past_due"]);
export const NEWSLETTER_ADVOCATE_TIERS = new Set(["newsletter_advocate", "advocate"]);

export function normalizePlanValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  return normalized.length > 0 ? normalized : null;
}

export function isNewsletterAdvocateTier(value: string | null | undefined): boolean {
  const normalized = normalizePlanValue(value);

  return Boolean(normalized && NEWSLETTER_ADVOCATE_TIERS.has(normalized));
}

export function hasActiveSubscriptionStatus(value: unknown): boolean {
  const normalized = normalizePlanValue(value);

  return Boolean(normalized && ACTIVE_PLAN_STATUSES.has(normalized));
}

// subscription_cancel_at is authoritative for manually-activated (non-Stripe) plans:
// no webhook will ever flip their status, so the gate must expire them itself.
export function hasPlanExpired(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const cancelAt = Date.parse(value);

  return Number.isFinite(cancelAt) && cancelAt <= Date.now();
}

/**
 * Billing question only: does this account hold a live plan of its own, a Team
 * plan included? Use it for checkout, plan transfer and settings. It does not
 * open lead data; `canReadLeads` does.
 */
export function hasDirectCurrentPlanAccess(
  profile: PlanAccessProfile | null | undefined
): boolean {
  if (!profile) return false;

  const tier = normalizePlanValue(profile.tier);

  if (tier === "admin") return true;

  if (isNewsletterAdvocateTier(tier)) return false;

  if (hasPlanExpired(profile.subscription_cancel_at)) return false;

  return Boolean(
    tier &&
      CURRENT_PAID_PLAN_TIERS.has(tier) &&
      hasActiveSubscriptionStatus(profile.subscription_status)
  );
}

/** The plans that open lead data. */
export const LEAD_ACCESS_TIERS: ReadonlySet<string> = new Set(INDIVIDUAL_PAID_TIERS);

/**
 * THE rule for who can read lead data: a current pro, max, local, regional or
 * national plan of the user's own, or an admin. Nothing else opens it: not a
 * team membership, not tier `team`, not free, basic, trial or
 * newsletter_advocate.
 *
 * The database applies the same rule in `public.can_read_leads()`
 * (supabase/migrations/20261223180000_lead_read_access.sql). Change both
 * together; src/lib/lead-access-migration.test.ts compares the lists.
 */
export function canReadLeads(profile: PlanAccessProfile | null | undefined): boolean {
  if (!profile) return false;

  const tier = normalizePlanValue(profile.tier);

  if (tier === "admin") return true;

  return Boolean(
    tier &&
      LEAD_ACCESS_TIERS.has(tier) &&
      hasActiveSubscriptionStatus(profile.subscription_status) &&
      !hasPlanExpired(profile.subscription_cancel_at)
  );
}

// profiles.enrichment_tier is an ops-assigned override of the billing tier's
// monthly contact-enrichment cap. Only the service role can change it.
export const UNLIMITED_ENRICHMENT_TIER = "unlimited";

export function hasUnlimitedEnrichmentTier(value: unknown): boolean {
  return normalizePlanValue(value) === UNLIMITED_ENRICHMENT_TIER;
}
