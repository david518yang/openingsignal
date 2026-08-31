import {
  hasActiveSubscriptionStatus,
  hasCurrentPlanAccess,
  normalizePlanValue,
} from "@/lib/plan-access";
import { MIGRATION_SIGNUP_UTM_SOURCE, ACCOUNT_MIGRATION_PATH } from "@/lib/signup-access";

export interface OnboardingProfileSnapshot {
  tier?: string | null;
  team_id?: string | null;
  industry?: unknown;
  zipcodes?: unknown;
  subscription_status?: string | null;
  subscription_cancel_at?: string | null;
  map_access_granted_at?: string | null;
  utm_source?: string | null;
}

export type OnboardingRedirectReason =
  | "requires_pricing"
  | "requires_profile"
  | "requires_onboarding"
  | "awaiting_first_newsletter"
  | "awaiting_subscription_transfer"
  | "ready";

export type OnboardingRedirectResult = {
  destination:
    | "/onboarding/survey"
    | "/pricing"
    | "/welcome"
    | "/poteto-mode"
    | "/restaurantmap";
  reason: OnboardingRedirectReason;
};

export { hasActiveSubscriptionStatus };

export const ONBOARDING_PROFILE_SELECT =
  "tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at, utm_source";

export function hasPaidAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  return hasCurrentPlanAccess(profile);
}

export function hasMapAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  if (!profile) return false;
  if (normalizePlanValue(profile.tier) === "admin") return true;
  return Boolean(profile.map_access_granted_at);
}

export function isAccountMigrationProfile(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  return (
    typeof profile?.utm_source === "string" &&
    profile.utm_source.trim().toLowerCase() === MIGRATION_SIGNUP_UTM_SOURCE
  );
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

export function hasCompletedTrialProfile(
  profile: Pick<OnboardingProfileSnapshot, "industry" | "zipcodes"> | null | undefined
): boolean {
  return hasCompletedSurvey(profile?.industry) && hasZipcodes(profile?.zipcodes);
}

export function getPostAuthRedirectResult(
  profile: OnboardingProfileSnapshot | null | undefined,
  options?: { unlockReason?: string | null }
): OnboardingRedirectResult {
  const migration =
    options?.unlockReason === "migration" || isAccountMigrationProfile(profile);

  if (migration) {
    if (!hasPaidAccess(profile)) {
      return {
        destination: ACCOUNT_MIGRATION_PATH,
        reason: "awaiting_subscription_transfer",
      };
    }
    if (!hasMapAccess(profile)) {
      return {
        destination: "/welcome",
        reason: "awaiting_first_newsletter",
      };
    }
    return {
      destination: "/restaurantmap",
      reason: "ready",
    };
  }

  if (!hasPaidAccess(profile)) {
    if (!hasCompletedTrialProfile(profile)) {
      return {
        destination: "/onboarding/survey",
        reason: "requires_profile",
      };
    }

    return {
      destination: "/pricing",
      reason: "requires_pricing",
    };
  }

  // Paid users who haven't completed the onboarding survey finish it there too
  if (!hasCompletedTrialProfile(profile)) {
    return {
      destination: "/onboarding/survey",
      reason: "requires_onboarding",
    };
  }

  if (!hasMapAccess(profile)) {
    return {
      destination: "/welcome",
      reason: "awaiting_first_newsletter",
    };
  }

  return {
    destination: "/restaurantmap",
    reason: "ready",
  };
}

export function getPostAuthRedirect(
  profile: OnboardingProfileSnapshot | null | undefined,
  options?: { unlockReason?: string | null }
): OnboardingRedirectResult["destination"] {
  return getPostAuthRedirectResult(profile, options).destination;
}
