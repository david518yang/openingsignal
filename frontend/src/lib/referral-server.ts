import type { SupabaseClient } from "@supabase/supabase-js";
import {
  canAdvanceReferralStatus,
  isClaimableReferralStatus,
  isReferralToken,
  normalizeReferralStatus,
  type ReferralStatus,
} from "@/lib/referrals";

type ReferralRow = {
  id: string;
  status: string;
  referrer_user_id: string;
  referred_email: string;
  referral_token: string;
  referred_user_id: string | null;
  referred_stripe_customer_id: string | null;
  referred_subscription_id: string | null;
  opened_at: string | null;
  account_created_at: string | null;
  trial_started_at: string | null;
  activated_at: string | null;
  completed_at: string | null;
  referrer_rewarded_at: string | null;
  referrer_stripe_subscription_id: string | null;
};

const REFERRAL_SELECT =
  "id, status, referrer_user_id, referred_email, referral_token, referred_user_id, referred_stripe_customer_id, referred_subscription_id, opened_at, account_created_at, trial_started_at, activated_at, completed_at, referrer_rewarded_at, referrer_stripe_subscription_id";

export async function getReferralByToken(
  supabase: SupabaseClient,
  token: string
): Promise<ReferralRow | null> {
  if (!isReferralToken(token)) return null;

  const { data, error } = await supabase
    .from("referrals")
    .select(REFERRAL_SELECT)
    .eq("referral_token", token)
    .maybeSingle();

  if (error) {
    console.error("Referral lookup failed:", error);

    return null;
  }

  return (data as ReferralRow | null) ?? null;
}

async function advanceReferral(
  supabase: SupabaseClient,
  referral: ReferralRow,
  nextStatus: ReferralStatus,
  updates: Record<string, unknown> = {}
): Promise<ReferralRow | null> {
  if (!canAdvanceReferralStatus(referral.status, nextStatus)) {
    // Still allow non-status field updates when already at/beyond this stage.
    if (Object.keys(updates).length === 0) {
      return referral;
    }

    const { data, error } = await supabase
      .from("referrals")
      .update(updates)
      .eq("id", referral.id)
      .select(REFERRAL_SELECT)
      .maybeSingle();

    if (error) {
      console.error(`Referral update failed for ${referral.id}:`, error);

      return null;
    }

    return (data as ReferralRow | null) ?? referral;
  }

  const payload = {
    status: nextStatus,
    ...updates,
  };

  const { data, error } = await supabase
    .from("referrals")
    .update(payload)
    .eq("id", referral.id)
    .select(REFERRAL_SELECT)
    .maybeSingle();

  if (error) {
    console.error(
      `Referral advance to ${nextStatus} failed for ${referral.id}:`,
      error
    );

    return null;
  }

  return (data as ReferralRow | null) ?? null;
}

export async function markReferralOpened(
  supabase: SupabaseClient,
  token: string,
  existingReferral?: ReferralRow | null
): Promise<ReferralRow | null> {
  const referral = existingReferral ?? (await getReferralByToken(supabase, token));

  if (!referral) return null;

  const normalized = normalizeReferralStatus(referral.status);

  if (normalized !== "sent" && normalized !== "opened") {
    return referral;
  }

  // Already opened with timestamp recorded: skip unconditional no-op UPDATE.
  if (normalized === "opened" && Boolean(referral.opened_at)) {
    return referral;
  }

  return advanceReferral(supabase, referral, "opened", {
    opened_at: referral.opened_at ?? new Date().toISOString(),
  });
}

export async function attributeReferralToUser(
  supabase: SupabaseClient,
  token: string,
  userId: string
): Promise<{ referral: ReferralRow | null; error?: string; newlyClaimed?: boolean }> {
  const referral = await getReferralByToken(supabase, token);

  if (!referral) {
    return { referral: null, error: "Token not found" };
  }

  if (referral.referrer_user_id === userId) {
    return { referral: null, error: "Self-referral is not allowed" };
  }

  if (
    referral.referred_user_id &&
    referral.referred_user_id !== userId
  ) {
    return { referral: null, error: "Referral already claimed" };
  }

  if (
    !isClaimableReferralStatus(referral.status) &&
    referral.referred_user_id !== userId
  ) {
    return { referral: null, error: "Referral is no longer available" };
  }

  const now = new Date().toISOString();

  const updated = await advanceReferral(supabase, referral, "account_created", {
    referred_user_id: userId,
    account_created_at: referral.account_created_at ?? now,
    opened_at: referral.opened_at ?? now,
  });

  return { referral: updated, newlyClaimed: !referral.referred_user_id };
}

export async function markReferralFreeTrial(
  supabase: SupabaseClient,
  opts: {
    token?: string | null;
    userId?: string | null;
    stripeCustomerId: string;
    subscriptionId: string | null;
  }
): Promise<ReferralRow | null> {
  let referral: ReferralRow | null = null;

  if (opts.token) {
    referral = await getReferralByToken(supabase, opts.token);
  }

  if (!referral && opts.userId) {
    const { data } = await supabase
      .from("referrals")
      .select(REFERRAL_SELECT)
      .eq("referred_user_id", opts.userId)
      .in("status", ["sent", "opened", "account_created", "pending"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    referral = (data as ReferralRow | null) ?? null;
  }

  if (!referral) return null;

  if (
    referral.referred_user_id &&
    opts.userId &&
    referral.referred_user_id !== opts.userId
  ) {
    return null;
  }

  if (referral.referrer_user_id === opts.userId) {
    return null;
  }

  const now = new Date().toISOString();

  return advanceReferral(supabase, referral, "free_trial", {
    referred_user_id: referral.referred_user_id ?? opts.userId ?? null,
    referred_stripe_customer_id: opts.stripeCustomerId,
    referred_subscription_id: opts.subscriptionId,
    trial_started_at: referral.trial_started_at ?? now,
    account_created_at: referral.account_created_at ?? now,
    opened_at: referral.opened_at ?? now,
    completed_at: referral.completed_at ?? now,
  });
}

export async function markReferralActiveSubscription(
  supabase: SupabaseClient,
  stripeCustomerId: string
): Promise<ReferralRow | null> {
  const now = new Date().toISOString();

  // Advance free_trial → active_subscription when the referred user pays.
  const { data: advanced, error: advanceError } = await supabase
    .from("referrals")
    .update({
      status: "active_subscription",
      activated_at: now,
    })
    .eq("referred_stripe_customer_id", stripeCustomerId)
    .in("status", ["free_trial", "completed"])
    .select(REFERRAL_SELECT)
    .maybeSingle();

  if (advanceError) {
    console.error("Referral activation update failed:", advanceError);
  }

  if (advanced) {
    return advanced as ReferralRow;
  }

  // Already active but maybe not rewarded yet — fetch for reward retry.
  const { data: existing, error: existingError } = await supabase
    .from("referrals")
    .select(REFERRAL_SELECT)
    .eq("referred_stripe_customer_id", stripeCustomerId)
    .in("status", ["active_subscription", "rewarded"])
    .is("referrer_rewarded_at", null)
    .maybeSingle();

  if (existingError) {
    console.error("Referral activation lookup failed:", existingError);

    return null;
  }

  return (existing as ReferralRow | null) ?? null;
}

/**
 * Atomically claim the referrer reward. Returns the row only if this caller
 * won the claim (referrer_rewarded_at was previously null).
 */
export async function claimReferrerReward(
  supabase: SupabaseClient,
  referralId: string,
  referrerStripeSubscriptionId: string
): Promise<ReferralRow | null> {
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("referrals")
    .update({
      status: "active_subscription",
      referrer_rewarded_at: now,
      referrer_stripe_subscription_id: referrerStripeSubscriptionId,
      activated_at: now,
    })
    .eq("id", referralId)
    .is("referrer_rewarded_at", null)
    .select(REFERRAL_SELECT)
    .maybeSingle();

  if (error) {
    console.error("Referral reward claim failed:", error);

    return null;
  }

  return (data as ReferralRow | null) ?? null;
}

export async function clearReferrerRewardClaim(
  supabase: SupabaseClient,
  referralId: string
): Promise<void> {
  await supabase
    .from("referrals")
    .update({
      referrer_rewarded_at: null,
      referrer_stripe_subscription_id: null,
    })
    .eq("id", referralId);
}
