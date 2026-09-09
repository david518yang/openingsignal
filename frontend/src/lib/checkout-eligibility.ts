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
  /**
   * Churned Pro/Max (or legacy Basic) with subscription_status=canceled.
   * They may check out again, but not onto a new trial.
   */
  hasReturningCanceledSubscription: boolean;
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
    | "returning_subscriber"
    | "demo_completed"
    | "invite"
    | "denied";
  error?: string;
  calendlyUrl?: string;
  /** Individual Pro/Max checkout includes a trial when true. */
  trialAllowed?: boolean;
  /**
   * Signed up through Matt's post-demo link (`utm_source=demo` /
   * `utm_campaign=matt_demo`) or stamped `demo_completed`. Max then gets a
   * 14-day Stripe trial; Pro stays at a free month.
   */
  demoSignup?: boolean;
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
  if (facts.hasReturningCanceledSubscription) {
    return { allowed: true, reason: "returning_subscriber" };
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

export const INDIVIDUAL_CHECKOUT_TRIAL_DAYS = 30;
/** Max after Matt's post-demo signup link; Pro still uses a free month. */
export const DEMO_MAX_CHECKOUT_TRIAL_DAYS = 14;

function normalizedAttribution(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Post-demo checkout cohort: the reusable
 * `/sign-up?utm_source=demo&utm_medium=sales&utm_campaign=matt_demo` link,
 * or a profile already stamped `demo_completed` from that flow.
 * Keep UTM string checks here — signup-access imports this module.
 */
export function profileIsDemoSignupCheckout(profile: {
  utm_source?: unknown;
  utm_campaign?: unknown;
  demo_completed?: unknown;
} | null | undefined): boolean {
  if (!profile) return false;
  if (profile.demo_completed === true) return true;
  if (normalizedAttribution(profile.utm_source) === "demo") return true;
  return normalizedAttribution(profile.utm_campaign) === "matt_demo";
}

const CHURNED_INDIVIDUAL_TIERS = new Set(["pro", "max", "basic"]);

export function isCanceledSubscriptionStatus(value: unknown): boolean {
  const normalized = normalizePlanValue(value);
  return normalized === "canceled" || normalized === "cancelled";
}

/**
 * Churned individual subscriber: last paid tier was Pro/Max (or legacy Basic)
 * and Stripe status is canceled. These users pay today instead of starting a
 * new trial.
 */
export function profileIsChurnedCanceledIndividual(profile: {
  tier?: unknown;
  subscription_status?: unknown;
} | null | undefined): boolean {
  if (!profile) return false;
  if (!isCanceledSubscriptionStatus(profile.subscription_status)) return false;
  const tier = normalizePlanValue(profile.tier);
  return Boolean(tier && CHURNED_INDIVIDUAL_TIERS.has(tier));
}

export function profileHasUsedCheckoutTrial(profile: {
  trial_end_at?: unknown;
} | null | undefined): boolean {
  if (!profile || typeof profile.trial_end_at !== "string") return false;
  const trialEndAt = profile.trial_end_at.trim();
  if (!trialEndAt) return false;
  return Number.isFinite(Date.parse(trialEndAt));
}

export function shouldOfferIndividualCheckoutTrial(profile: {
  tier?: unknown;
  subscription_status?: unknown;
  trial_end_at?: unknown;
} | null | undefined): boolean {
  if (profileIsChurnedCanceledIndividual(profile)) return false;
  if (isCanceledSubscriptionStatus(profile?.subscription_status)) return false;
  if (
    profileHasUsedCheckoutTrial(profile) &&
    !hasActiveSubscriptionStatus(profile?.subscription_status)
  ) {
    return false;
  }
  return true;
}

export function individualCheckoutTrialPeriodDays(options: {
  tier: string;
  trialAllowed: boolean;
  demoSignup?: boolean;
}): number | undefined {
  if (options.tier === "team") return undefined;
  if (!options.trialAllowed) return undefined;
  if (options.tier === "max" && options.demoSignup) {
    return DEMO_MAX_CHECKOUT_TRIAL_DAYS;
  }
  return INDIVIDUAL_CHECKOUT_TRIAL_DAYS;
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
