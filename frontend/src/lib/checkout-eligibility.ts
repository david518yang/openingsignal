import { isClaimableReferralStatus, isReferralToken } from "./referrals";
import {
  hasActiveSubscriptionStatus,
  hasDirectCurrentPlanAccess,
  normalizePlanValue,
} from "./plan-access";

export const CHECKOUT_REQUIRES_DEMO_MESSAGE =
  "A demo or invite is required before starting a trial. Book a demo to get access.";

export const CHECKOUT_DENIED_CALENDLY_URL =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";

/** Admin-issued demo token: 32 lowercase hex. Not utm_source=demo. */
export function isDemoAccessToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value.trim());
}

export function isTeamInviteId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.trim()
    )
  );
}

export function isAdminProfile(profile: {
  tier?: unknown;
  is_admin?: unknown;
} | null | undefined): boolean {
  if (!profile) return false;
  if (profile.is_admin === true) return true;
  return normalizePlanValue(profile.tier) === "admin";
}

export type CheckoutEligibilityFacts = {
  isAdmin: boolean;
  /** Already paid or trialing — including the existing Square Max trial. */
  hasExistingPaidAccess: boolean;
  /** Persisted profiles.demo_completed or demo_completions row. */
  demoCompleted: boolean;
  /** Server-verified referral token or team membership/invite. */
  hasServerInvite: boolean;
};

export type CheckoutEligibilityDecision = {
  allowed: boolean;
  reason:
    | "admin"
    | "existing_subscription"
    | "demo_completed"
    | "invite"
    | "denied";
  error?: string;
  calendlyUrl?: string;
};

/**
 * Server-side checkout gate. Marketing UTMs and sessionStorage are not
 * inputs — they are not facts.
 */
export function decideCheckoutAccess(
  facts: CheckoutEligibilityFacts
): CheckoutEligibilityDecision {
  if (facts.isAdmin) {
    return { allowed: true, reason: "admin" };
  }
  if (facts.hasExistingPaidAccess) {
    return { allowed: true, reason: "existing_subscription" };
  }
  if (facts.demoCompleted) {
    return { allowed: true, reason: "demo_completed" };
  }
  if (facts.hasServerInvite) {
    return { allowed: true, reason: "invite" };
  }
  return {
    allowed: false,
    reason: "denied",
    error: CHECKOUT_REQUIRES_DEMO_MESSAGE,
    calendlyUrl: CHECKOUT_DENIED_CALENDLY_URL,
  };
}

export function profileHasExistingPaidAccess(profile: {
  tier?: unknown;
  subscription_status?: unknown;
  subscription_cancel_at?: unknown;
} | null | undefined): boolean {
  if (!profile) return false;
  if (
    hasDirectCurrentPlanAccess({
      tier: typeof profile.tier === "string" ? profile.tier : null,
      subscription_status:
        typeof profile.subscription_status === "string"
          ? profile.subscription_status
          : null,
      subscription_cancel_at:
        typeof profile.subscription_cancel_at === "string"
          ? profile.subscription_cancel_at
          : null,
    })
  ) {
    return true;
  }
  return hasActiveSubscriptionStatus(profile.subscription_status);
}

export function referralIsServerInvite(referral: {
  referrer_user_id?: string | null;
  referred_user_id?: string | null;
  status?: unknown;
} | null | undefined, userId: string): boolean {
  if (!referral) return false;
  if (referral.referrer_user_id && referral.referrer_user_id === userId) {
    return false;
  }
  if (referral.referred_user_id && referral.referred_user_id === userId) {
    return true;
  }
  if (referral.referred_user_id && referral.referred_user_id !== userId) {
    return false;
  }
  return isClaimableReferralStatus(referral.status);
}

export function requestedReferralToken(value: unknown): string | null {
  return isReferralToken(value) ? value : null;
}
