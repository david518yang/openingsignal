/**
 * Plan keys stored in profiles.tier and the limits each one sets.
 *
 * local / regional are the metro plans on sale. national is no longer sold
 * (nationwide coverage is Enterprise only); the key stays for existing accounts.
 * pro / max are the older plans: current subscribers keep their limits.
 */

export const PLAN_TIERS = [
  "basic",
  "pro",
  "max",
  "local",
  "regional",
  "national",
  "team",
  "trial",
  "admin",
  "free",
] as const;

export type PlanTier = (typeof PLAN_TIERS)[number];

export const METRO_PLAN_TIERS = ["local", "regional", "national"] as const;

export type MetroPlanTier = (typeof METRO_PLAN_TIERS)[number];

/** Tiers that pay for an individual plan, old and new. */
export const INDIVIDUAL_PAID_TIERS = ["pro", "max", ...METRO_PLAN_TIERS] as const;

const PLAN_TIER_SET = new Set<string>(PLAN_TIERS);

const METRO_PLAN_TIER_SET = new Set<string>(METRO_PLAN_TIERS);

export function isPlanTier(value: string): value is PlanTier {
  return PLAN_TIER_SET.has(value);
}

export function isMetroPlanTier(value: string | null | undefined): value is MetroPlanTier {
  return value != null && METRO_PLAN_TIER_SET.has(value);
}

/** profiles.tier → a known plan key (trimmed, lower case), or null. */
export function parsePlanTier(value: string | null | undefined): PlanTier | null {
  const normalized = value?.trim().toLowerCase() ?? "";

  return isPlanTier(normalized) ? normalized : null;
}

export interface MetroPlanLimits {
  /** Metros the plan may hold. Infinity = no metro or ZIP cap. */
  metros: number;
  /** Contact enrichments per calendar month. */
  enrichmentsPerMonth: number;
  /**
   * "lifetime": every metro the account ever held counts (total_zips ∪
   * zipcodes), so a Local user cannot rotate metros month to month.
   * "current": only the metros held now.
   */
  basis: "lifetime" | "current";
}

export const METRO_PLAN_LIMITS: Record<MetroPlanTier, MetroPlanLimits> = {
  local: { metros: 1, enrichmentsPerMonth: 10, basis: "lifetime" },
  regional: { metros: 5, enrichmentsPerMonth: 50, basis: "lifetime" },
  national: { metros: Infinity, enrichmentsPerMonth: 100, basis: "current" },
};

/** Monthly enrichments for accounts with no paid plan. */
export const FREE_ENRICHMENTS_PER_MONTH = 5;

const ENRICHMENTS_PER_MONTH: Record<PlanTier, number> = {
  basic: 10,
  pro: 10,
  trial: 10,
  max: 30,
  team: 15,
  admin: Infinity,
  free: FREE_ENRICHMENTS_PER_MONTH,
  local: METRO_PLAN_LIMITS.local.enrichmentsPerMonth,
  regional: METRO_PLAN_LIMITS.regional.enrichmentsPerMonth,
  national: METRO_PLAN_LIMITS.national.enrichmentsPerMonth,
};

/**
 * Monthly contact-enrichment cap for a plan. Team membership counts as
 * "team"; profiles.enrichment_tier = 'unlimited' lifts any cap.
 */
export function monthlyEnrichmentLimit(
  tier: PlanTier | null,
  options: { hasTeam?: boolean; unlimited?: boolean } = {}
): number {
  if (options.unlimited || tier === "admin") return Infinity;

  if (options.hasTeam) return ENRICHMENTS_PER_MONTH.team;

  return tier ? ENRICHMENTS_PER_MONTH[tier] : FREE_ENRICHMENTS_PER_MONTH;
}

/** Display name of a plan key ("Local", "Max", ...). */
export const PLAN_LABELS: Record<PlanTier, string> = {
  basic: "Pro",
  pro: "Pro",
  max: "Max",
  local: "Local",
  regional: "Regional",
  national: "National",
  team: "Team",
  trial: "Trial",
  admin: "Admin",
  free: "Free",
};

/** The next metro plan up, for upgrade prompts. After Regional comes Enterprise, through sales. */
export function nextMetroPlan(tier: MetroPlanTier): MetroPlanTier | null {
  return tier === "local" ? "regional" : null;
}
