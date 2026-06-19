import {
  hasActiveSubscriptionStatus,
  hasCurrentPlanAccess,
} from "@/lib/plan-access";

export interface OnboardingProfileSnapshot {
  tier?: string | null;
  team_id?: string | null;
  industry?: unknown;
  zipcodes?: unknown;
  subscription_status?: string | null;
}

export type OnboardingRedirectReason =
  | "requires_pricing"
  | "requires_profile"
  | "requires_onboarding"
  | "ready";

export type OnboardingRedirectResult = {
  destination:
    | "/onboarding/survey"
    | "/pricing"
    | "/onboarding/territory"
    | "/restaurantmap";
  reason: OnboardingRedirectReason;
};

export { hasActiveSubscriptionStatus };

export function hasPaidAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  return hasCurrentPlanAccess(profile);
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
  profile: OnboardingProfileSnapshot | null | undefined
): OnboardingRedirectResult {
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

  // Paid users who haven't completed the onboarding survey go to territory setup
  if (!hasCompletedTrialProfile(profile)) {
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
): "/onboarding/survey" | "/pricing" | "/onboarding/territory" | "/restaurantmap" {
  return getPostAuthRedirectResult(profile).destination;
}
