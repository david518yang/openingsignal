import type { SupabaseClient } from "@supabase/supabase-js";
import { INDIVIDUAL_PAID_TIERS } from "@/lib/plan-limits";

export interface PlanAccessProfile {
  tier?: string | null;
  team_id?: string | null;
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
 * Does this account hold a live plan of its own? Enough for checkout, plan
 * transfer and settings. For lead data ask `canReadLeads`: it also lets in the
 * members of an Enterprise team.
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

type LeadAccessClient = Pick<SupabaseClient, "rpc">;

/**
 * Does the account's Enterprise team open lead data? Only the database can say:
 * a member cannot read the owner's plan. `supabase` must carry the user's own
 * token. An error refuses.
 */
async function hasTeamLeadAccess(
  supabase: LeadAccessClient,
  profile: PlanAccessProfile
): Promise<boolean> {
  if (!normalizePlanValue(profile.team_id)) return false;

  const { data, error } = await supabase.rpc("can_read_leads");

  return !error && data === true;
}

/**
 * THE rule for who can read lead data: a current plan of the user's own
 * (`hasDirectCurrentPlanAccess`), or membership of a team whose owner has a
 * current Enterprise plan (tier `team`). The profile must include `team_id`.
 *
 * The database applies the same rule in `public.can_read_leads()`
 * (supabase/migrations/20261223200000_enterprise_lead_access.sql). Change both
 * together; src/lib/lead-access-migration.test.ts compares the lists.
 */
export async function canReadLeads(
  supabase: LeadAccessClient,
  profile: PlanAccessProfile | null | undefined
): Promise<boolean> {
  if (!profile) return false;

  return hasDirectCurrentPlanAccess(profile) || hasTeamLeadAccess(supabase, profile);
}

/** Adds the team answer to a profile, for the synchronous routing rules. */
export async function withTeamAccess<T extends PlanAccessProfile>(
  supabase: LeadAccessClient,
  profile: T | null | undefined
): Promise<(T & { team_access: boolean }) | null> {
  if (!profile) return null;

  const team_access =
    !hasDirectCurrentPlanAccess(profile) && (await hasTeamLeadAccess(supabase, profile));

  return { ...profile, team_access };
}

// profiles.enrichment_tier is an ops-assigned override of the billing tier's
// monthly contact-enrichment cap. Only the service role can change it.
export const UNLIMITED_ENRICHMENT_TIER = "unlimited";

export function hasUnlimitedEnrichmentTier(value: unknown): boolean {
  return normalizePlanValue(value) === UNLIMITED_ENRICHMENT_TIER;
}
