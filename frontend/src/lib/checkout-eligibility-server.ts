import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { getReferralByToken } from "@/lib/referral-server";
import { getStripe } from "@/lib/stripe";
import { hasActiveSubscriptionStatus } from "@/lib/plan-access";
import {
  decideCheckoutAccess,
  isAdminProfile,
  isCanceledSubscriptionStatus,
  isTeamInviteId,
  profileHasExistingPaidAccess,
  profileIsChurnedCanceledIndividual,
  profileIsDemoSignupCheckout,
  referralIsServerInvite,
  requestedReferralToken,
  shouldOfferIndividualCheckoutTrial,
  type CheckoutEligibilityDecision,
} from "@/lib/checkout-eligibility";
import {
  DEMO_SIGNUP_UTM_CAMPAIGN,
  DEMO_SIGNUP_UTM_MEDIUM,
  DEMO_SIGNUP_UTM_SOURCE,
} from "@/lib/signup-access";

type ProfileRow = {
  tier?: string | null;
  is_admin?: boolean | null;
  team_id?: string | null;
  subscription_status?: string | null;
  subscription_cancel_at?: string | null;
  demo_completed?: boolean | null;
  email?: string | null;
  stripe_customer_id?: string | null;
  trial_end_at?: string | null;
  utm_source?: string | null;
  utm_campaign?: string | null;
};

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();

  return email.includes("@") ? email : null;
}

export async function emailHasDemoCompletion(
  serviceClient: SupabaseClient,
  email: string | null | undefined
): Promise<boolean> {
  const normalized = normalizeEmail(email);

  if (!normalized) return false;

  const { data, error } = await serviceClient
    .from("demo_completions")
    .select("email")
    .eq("email", normalized)
    .maybeSingle();

  if (error) {
    console.error("demo_completions lookup failed:", error);

    return false;
  }

  return Boolean(data);
}

export async function demoTokenExists(
  serviceClient: SupabaseClient,
  token: string
): Promise<boolean> {
  const { data, error } = await serviceClient
    .from("demo_completions")
    .select("token")
    .eq("token", token)
    .maybeSingle();

  if (error) {
    console.error("demo token lookup failed:", error);

    return false;
  }

  return Boolean(data);
}

export async function teamInviteExists(
  serviceClient: SupabaseClient,
  teamId: string
): Promise<boolean> {
  if (!isTeamInviteId(teamId)) return false;

  const { data, error } = await serviceClient
    .from("teams")
    .select("id")
    .eq("id", teamId)
    .maybeSingle();

  if (error) {
    console.error("team invite lookup failed:", error);

    return false;
  }

  return Boolean(data?.id);
}

async function userHasAttributedReferral(
  serviceClient: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data, error } = await serviceClient
    .from("referrals")
    .select("id, referrer_user_id, referred_user_id, status")
    .eq("referred_user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("attributed referral lookup failed:", error);

    return false;
  }

  return referralIsServerInvite(data, userId);
}

export async function stampDemoCompletedOnProfile(options: {
  serviceClient: SupabaseClient;
  userId: string;
}): Promise<void> {
  const now = new Date().toISOString();

  const { error } = await options.serviceClient
    .from("profiles")
    .update({
      demo_completed: true,
      demo_completed_at: now,
    })
    .eq("user_id", options.userId);

  if (error) {
    console.error("Failed to stamp profile.demo_completed:", error);
  }
}

export async function stampDemoSignupAttributionIfEmpty(options: {
  serviceClient: SupabaseClient;
  userId: string;
}): Promise<void> {
  const { data: profile, error: lookupError } = await options.serviceClient
    .from("profiles")
    .select("utm_source, utm_medium, utm_campaign")
    .eq("user_id", options.userId)
    .maybeSingle();

  if (lookupError) {
    console.error("Demo signup attribution lookup failed:", lookupError);

    return;
  }

  if (!profile) return;

  if (profile.utm_source || profile.utm_medium || profile.utm_campaign) return;

  const { error } = await options.serviceClient
    .from("profiles")
    .update({
      utm_source: DEMO_SIGNUP_UTM_SOURCE,
      utm_medium: DEMO_SIGNUP_UTM_MEDIUM,
      utm_campaign: DEMO_SIGNUP_UTM_CAMPAIGN,
    })
    .eq("user_id", options.userId);

  if (error) {
    console.error("Failed to stamp demo signup UTM on profile:", error);
  }
}

export async function applyDemoCompletedToProfile(options: {
  serviceClient: SupabaseClient;
  userId: string;
  email?: string | null;
}): Promise<boolean> {
  const demoCompleted = await emailHasDemoCompletion(
    options.serviceClient,
    options.email
  );

  if (!demoCompleted) return false;

  const now = new Date().toISOString();

  const [{ error }] = await Promise.all([
    options.serviceClient
      .from("profiles")
      .update({
        demo_completed: true,
        demo_completed_at: now,
      })
      .eq("user_id", options.userId),
    options.serviceClient
      .from("demo_completions")
      .update({ user_id: options.userId })
      .eq("email", normalizeEmail(options.email) ?? "")
      .is("user_id", null),
  ]);

  if (error) {
    console.error("Failed to stamp profile.demo_completed:", error);
  }

  return true;
}

export async function resolveCheckoutEligibility(options: {
  userId: string;
  userEmail?: string | null;
  referralToken?: string | null;
  teamId?: string | null;
  profile?: ProfileRow | null;
}): Promise<CheckoutEligibilityDecision> {
  const serviceClient = createServiceRoleClient();

  let profile = options.profile ?? null;

  if (!profile) {
    const { data } = await serviceClient
      .from("profiles")
      .select(
        "tier, team_id, subscription_status, subscription_cancel_at, demo_completed, email, stripe_customer_id, trial_end_at, utm_source, utm_campaign"
      )
      .eq("user_id", options.userId)
      .maybeSingle();

    profile = (data as ProfileRow | null) ?? null;
  }

  const email = normalizeEmail(options.userEmail) ?? normalizeEmail(profile?.email);
  const requestedRef = requestedReferralToken(options.referralToken);

  const requestedTeam =
    typeof options.teamId === "string" ? options.teamId.trim() : "";

  const [
    demoFromEmail,
    attributedReferral,
    tokenReferral,
    teamFromRequest,
    hasPriorStripeSubscription,
  ] = await Promise.all([
    profile?.demo_completed === true
      ? Promise.resolve(true)
      : emailHasDemoCompletion(serviceClient, email),
    userHasAttributedReferral(serviceClient, options.userId),
    requestedRef
      ? getReferralByToken(serviceClient, requestedRef).then((referral) =>
          referralIsServerInvite(referral, options.userId)
        )
      : Promise.resolve(false),
    requestedTeam
      ? teamInviteExists(serviceClient, requestedTeam)
      : Promise.resolve(false),
    (shouldOfferIndividualCheckoutTrial(profile) &&
    !hasActiveSubscriptionStatus(profile?.subscription_status)
      ? stripeCustomerHasPriorSubscription(profile?.stripe_customer_id)
      : Promise.resolve(false)),
  ]);

  const hasServerInvite = Boolean(
    (typeof profile?.team_id === "string" && profile.team_id.trim()) ||
      attributedReferral ||
      tokenReferral ||
      teamFromRequest
  );

  const hasReturningCanceledSubscription =
    profileIsChurnedCanceledIndividual(profile) ||
    isCanceledSubscriptionStatus(profile?.subscription_status);

  const access = decideCheckoutAccess({
    isAdmin: isAdminProfile(profile),
    hasExistingPaidAccess: profileHasExistingPaidAccess(profile),
    hasReturningCanceledSubscription,
    demoCompleted: profile?.demo_completed === true || demoFromEmail,
    hasServerInvite,
  });

  const trialAllowed =
    access.allowed &&
    shouldOfferIndividualCheckoutTrial(profile) &&
    (hasActiveSubscriptionStatus(profile?.subscription_status) ||
      !hasPriorStripeSubscription);

  return {
    ...access,
    trialAllowed,
    demoSignup: profileIsDemoSignupCheckout(profile),
  };
}

async function stripeCustomerHasPriorSubscription(
  customerId: string | null | undefined
): Promise<boolean> {
  if (typeof customerId !== "string" || !customerId.trim()) return false;

  try {
    const subscriptions = await getStripe().subscriptions.list({
      customer: customerId.trim(),
      status: "all",
      limit: 1,
    });

    return subscriptions.data.length > 0;
  } catch (error) {
    console.error("Prior Stripe subscription lookup failed:", error);

    return false;
  }
}
