export interface OnboardingProfileSnapshot {
  tier?: string | null;
  team_id?: string | null;
  industry?: unknown;
  zipcodes?: unknown;
  subscription_status?: string | null;
}

export type OnboardingRedirectReason =
  | "requires_pricing"
  | "requires_onboarding"
  | "ready";

export type OnboardingRedirectResult = {
  destination: "/pricing" | "/onboarding/territory" | "/restaurantmap";
  reason: OnboardingRedirectReason;
};

const ACCESS_TIERS = new Set(["basic", "pro", "max", "trial", "team", "admin"]);
const ACTIVE_ACCESS_STATUSES = new Set(["active", "trialing", "past_due"]);

function normalizeSubscriptionStatus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

export function hasActiveSubscriptionStatus(value: unknown): boolean {
  const normalized = normalizeSubscriptionStatus(value);
  if (!normalized) return false;
  return ACTIVE_ACCESS_STATUSES.has(normalized);
}

export function hasPaidAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  if (!profile) return false;
  const normalizedTier =
    typeof profile.tier === "string" ? profile.tier.trim().toLowerCase() : "";
  if (!normalizedTier || !ACCESS_TIERS.has(normalizedTier)) return false;

  if (normalizedTier === "admin") return true;
  if (profile.team_id) return true;
  return hasActiveSubscriptionStatus(profile.subscription_status);
}

export function hasCompletedSurvey(industry: unknown): boolean {
  if (Array.isArray(industry)) {
    return industry.some((entry) => {
      if (typeof entry === "string") return entry.trim().length > 0;
      return Boolean(entry);
    });
  }
  if (typeof industry === "string") return industry.trim().length > 0;
  if (industry && typeof industry === "object") {
    return Object.keys(industry as Record<string, unknown>).length > 0;
  }
  return Boolean(industry);
}

export function hasZipcodes(zipcodes: unknown): boolean {
  if (!Array.isArray(zipcodes)) return false;
  return zipcodes.some((entry) => {
    if (typeof entry === "string") return entry.trim().length > 0;
    return Boolean(entry);
  });
}

export function getPostAuthRedirectResult(
  profile: OnboardingProfileSnapshot | null | undefined
): OnboardingRedirectResult {
  if (!hasPaidAccess(profile)) {
    return {
      destination: "/pricing",
      reason: "requires_pricing",
    };
  }

  // Paid users who haven't completed the onboarding survey go to territory setup
  if (!hasCompletedSurvey(profile?.industry) || !hasZipcodes(profile?.zipcodes)) {
    return {
      destination: "/onboarding/territory",
      reason: "requires_onboarding",
    };
  }

  return {
    destination: "/restaurantmap",
    reason: "ready",
  };
}

export function getPostAuthRedirect(
  profile: OnboardingProfileSnapshot | null | undefined
): "/pricing" | "/onboarding/territory" | "/restaurantmap" {
  return getPostAuthRedirectResult(profile).destination;
}
