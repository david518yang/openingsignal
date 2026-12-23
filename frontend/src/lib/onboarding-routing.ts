import {
  hasActiveSubscriptionStatus,
  hasDirectCurrentPlanAccess,
  isNewsletterAdvocateTier,
  normalizePlanValue,
} from "@/lib/plan-access";
import { isMetroPlanTier } from "@/lib/plan-limits";
import { hasAllZipAccess } from "@/lib/zip-limits";
import { isDemoSignupUtm, MIGRATION_SIGNUP_UTM_SOURCE } from "@/lib/signup-access";

export interface OnboardingProfileSnapshot {
  tier?: string | null;
  team_id?: string | null;
  industry?: unknown;
  zipcodes?: unknown;
  subscription_status?: string | null;
  subscription_cancel_at?: string | null;
  map_access_granted_at?: string | null;
  utm_source?: string | null;
  /** Set by `withTeamAccess`: an Enterprise team opens the map for this member. */
  team_access?: boolean;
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
    | "/migrate"
    | "/restaurantmap";
  reason: OnboardingRedirectReason;
};

export { hasActiveSubscriptionStatus };

export const ONBOARDING_PROFILE_SELECT =
  "tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at, utm_source";

/** The user's own plan opens the map, or the Enterprise plan of the team. */
export function hasPaidAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  return hasDirectCurrentPlanAccess(profile) || profile?.team_access === true;
}

export function hasMapAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  if (!profile) return false;

  if (normalizePlanValue(profile.tier) === "admin") return true;

  if (isNewsletterAdvocateTier(profile.tier)) return false;

  return Boolean(profile.map_access_granted_at) || skipsNewsletterGate(profile);
}

/**
 * Pro, Local, Regional, National and Enterprise (owner and members) have no
 * newsletter, so they open the map at once. Matt's demo Max trials do too.
 * Other Max plans wait for their first newsletter.
 */
export function skipsNewsletterGate(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  if (isDemoMaxTrial(profile) || profile?.team_access === true) return true;

  const tier = normalizePlanValue(profile?.tier);

  return Boolean(
    profile &&
      (tier === "pro" || tier === "team" || isMetroPlanTier(tier)) &&
      hasDirectCurrentPlanAccess(profile)
  );
}

/** Matt's post-demo Max trial. */
export function isDemoMaxTrial(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  return Boolean(
    profile &&
      isDemoSignupUtm(profile.utm_source) &&
      normalizePlanValue(profile.tier) === "max" &&
      normalizePlanValue(profile.subscription_status) === "trialing" &&
      hasDirectCurrentPlanAccess(profile)
  );
}

/** A checkout return may resume before onboarding; the endpoint checks ownership. */
export function getCheckoutSuccessReturnPath(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value, "https://www.openingsignal.com");
    const sessionId = url.searchParams.get("session_id");

    if (
      url.origin !== "https://www.openingsignal.com" ||
      url.pathname !== "/checkout/success" ||
      !sessionId || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)
    ) return null;

    return `${url.pathname}?${new URLSearchParams({ session_id: sessionId })}`;
  } catch {
    return null;
  }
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

/**
 * A territory is saved ZIPs, or the National plan, which covers every ZIP
 * by tier. Only the tier counts here: unlimited_zipcodes is not in the
 * routing select, and direct-checkout users still pick ZIPs in the survey.
 */
export function hasTerritory(
  profile: Pick<OnboardingProfileSnapshot, "tier" | "zipcodes"> | null | undefined
): boolean {
  return hasZipcodes(profile?.zipcodes) || hasAllZipAccess({ tier: profile?.tier });
}

export function hasCompletedTrialProfile(
  profile: Pick<OnboardingProfileSnapshot, "tier" | "industry" | "zipcodes"> | null | undefined
): boolean {
  return hasCompletedSurvey(profile?.industry) && hasTerritory(profile);
}

export function getPostAuthRedirectResult(
  profile: OnboardingProfileSnapshot | null | undefined,
  options?: { unlockReason?: string | null }
): OnboardingRedirectResult {
  // Newsletter Advocates receive curated email digests only and never get
  // RestaurantMap access; landing on /restaurantmap sends them to /pricing.
  if (isNewsletterAdvocateTier(profile?.tier)) {
    return {
      destination: "/pricing",
      reason: "requires_pricing",
    };
  }

  const migration =
    options?.unlockReason === "migration" || isAccountMigrationProfile(profile);

  if (migration) {
    if (!hasPaidAccess(profile)) {
      return {
        destination: "/migrate",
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
    // Matt's link unlocks signup, then Stripe checkout comes before the survey.
    if (options?.unlockReason === "demo" || isDemoSignupUtm(profile?.utm_source)) {
      return { destination: "/pricing", reason: "requires_pricing" };
    }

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
