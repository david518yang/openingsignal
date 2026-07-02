import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { hasActiveSubscriptionStatus } from "@/lib/onboarding-routing";

export type CheckoutSessionSnapshot = {
  checkoutSessionId: string;
  customerId: string | null;
  subscriptionId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  tier: string;
  billingCycle: "monthly" | "annual" | null;
  subscriptionStatus: string | null;
  isPaid: boolean;
  isActiveSubscription: boolean;
  trialEndAt: string | null;
};

const env = (name: string) => process.env[name]?.trim() || undefined;

const priceIdToTier: Record<string, string> = {};
for (const [tier, envNames] of Object.entries({
  pro: ["NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID", "NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID"],
  max: ["STRIPE_MAX_MONTHLY_PRICE_ID", "STRIPE_MAX_ANNUAL_PRICE_ID"],
  team: [
    "NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID",
    "NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID",
  ],
  basic: [
    "NEXT_PUBLIC_STRIPE_BASIC_MONTHLY_PRICE_ID",
    "NEXT_PUBLIC_STRIPE_BASIC_ANNUAL_PRICE_ID",
  ],
})) {
  for (const envName of envNames) {
    const priceId = env(envName);
    if (priceId) priceIdToTier[priceId] = tier;
  }
}

export function normalizeCheckoutEmail(email: string | null | undefined) {
  return typeof email === "string" ? email.trim().toLowerCase() : null;
}

export function emailsMatch(
  checkoutEmail: string | null | undefined,
  userEmail: string | null | undefined
) {
  const a = normalizeCheckoutEmail(checkoutEmail);
  const b = normalizeCheckoutEmail(userEmail);
  return Boolean(a && b && a === b);
}

export function tierFromMetadata(metadata: Stripe.Metadata | null | undefined) {
  const tier = metadata?.tier;
  return typeof tier === "string" && tier.trim().length > 0
    ? tier.trim().toLowerCase()
    : null;
}

function billingCycleFromSubscription(subscription: Stripe.Subscription | null) {
  const interval = subscription?.items.data[0]?.price?.recurring?.interval;
  if (interval === "year") return "annual" as const;
  if (interval === "month") return "monthly" as const;
  return null;
}

function inferTierFromSession(session: Stripe.Checkout.Session) {
  const metadataTier = tierFromMetadata(session.metadata);
  if (metadataTier) return metadataTier;

  const lineItems = session.line_items?.data ?? [];
  for (const item of lineItems) {
    const priceId =
      typeof item.price === "string" ? item.price : item.price?.id ?? null;
    if (priceId && priceIdToTier[priceId]) {
      return priceIdToTier[priceId];
    }
  }

  return "max";
}

export function isCheckoutSessionPaid(session: Stripe.Checkout.Session) {
  return (
    session.status === "complete" &&
    (session.payment_status === "paid" ||
      session.payment_status === "no_payment_required")
  );
}

export async function buildCheckoutSessionSnapshot(
  session: Stripe.Checkout.Session,
  options?: { expandLineItems?: boolean }
): Promise<CheckoutSessionSnapshot> {
  const stripe = getStripe();
  let hydratedSession = session;

  if (
    options?.expandLineItems &&
    (!session.line_items?.data || session.line_items.data.length === 0)
  ) {
    hydratedSession = await stripe.checkout.sessions.retrieve(session.id, {
      expand: ["line_items.data.price"],
    });
  }

  const customerId =
    typeof hydratedSession.customer === "string"
      ? hydratedSession.customer
      : hydratedSession.customer?.id ?? null;
  const subscriptionId =
    typeof hydratedSession.subscription === "string"
      ? hydratedSession.subscription
      : hydratedSession.subscription?.id ?? null;

  const metadataBilling =
    hydratedSession.metadata?.billing_cycle === "annual"
      ? "annual"
      : hydratedSession.metadata?.billing_cycle === "monthly"
        ? "monthly"
        : null;

  let subscription: Stripe.Subscription | null = null;
  if (subscriptionId) {
    subscription = await stripe.subscriptions.retrieve(subscriptionId);
  }

  const billingCycle =
    billingCycleFromSubscription(subscription) ?? metadataBilling;
  const subscriptionStatus = subscription?.status ?? null;
  const isPaid = isCheckoutSessionPaid(hydratedSession);
  const isActiveSubscription = hasActiveSubscriptionStatus(subscriptionStatus);
  const trialEndAt = subscription?.trial_end
    ? new Date(subscription.trial_end * 1000).toISOString()
    : null;

  return {
    checkoutSessionId: hydratedSession.id,
    customerId,
    subscriptionId,
    customerEmail:
      normalizeCheckoutEmail(
        hydratedSession.customer_details?.email ?? hydratedSession.customer_email
      ),
    customerName: hydratedSession.customer_details?.name ?? null,
    tier: inferTierFromSession(hydratedSession),
    billingCycle,
    subscriptionStatus,
    isPaid,
    isActiveSubscription,
    trialEndAt,
  };
}

export function profileTierForCheckout(snapshot: CheckoutSessionSnapshot) {
  return snapshot.isActiveSubscription ? snapshot.tier : "free";
}

export async function upsertPendingCheckout(snapshot: CheckoutSessionSnapshot) {
  const supabase = createServiceRoleClient();
  const { error } = await supabase.from("pending_checkouts").upsert(
    {
      checkout_session_id: snapshot.checkoutSessionId,
      stripe_customer_id: snapshot.customerId,
      stripe_subscription_id: snapshot.subscriptionId,
      customer_email: snapshot.customerEmail,
      tier: snapshot.tier,
      billing_cycle: snapshot.billingCycle,
      subscription_status: snapshot.subscriptionStatus,
      trial_end_at: snapshot.trialEndAt,
    },
    { onConflict: "checkout_session_id" }
  );

  if (error) {
    console.error("Failed to upsert pending checkout:", error);
  }
}

export async function getPendingCheckout(checkoutSessionId: string) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("pending_checkouts")
    .select("*")
    .eq("checkout_session_id", checkoutSessionId)
    .maybeSingle();

  if (error) {
    console.error("Failed to fetch pending checkout:", error);
    return null;
  }

  return data;
}

export async function markPendingCheckoutClaimed(
  checkoutSessionId: string,
  userId: string
) {
  const supabase = createServiceRoleClient();
  const { error } = await supabase
    .from("pending_checkouts")
    .update({
      claimed_by_user_id: userId,
      claimed_at: new Date().toISOString(),
    })
    .eq("checkout_session_id", checkoutSessionId)
    .is("claimed_by_user_id", null);

  if (error) {
    console.error("Failed to mark pending checkout claimed:", error);
  }
}

export async function getProfileByStripeCustomerId(customerId: string) {
  const supabase = createServiceRoleClient();
  const { data } = await supabase
    .from("profiles")
    .select("user_id, email, tier, subscription_status, stripe_subscription_id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();

  return data;
}

export async function syncProfileFromCheckout({
  userId,
  userEmail,
  snapshot,
  grantUnlimitedZipcodes = false,
}: {
  userId: string;
  userEmail: string | null | undefined;
  snapshot: CheckoutSessionSnapshot;
  grantUnlimitedZipcodes?: boolean;
}) {
  const supabase = createServiceRoleClient();
  const confirmed = snapshot.isPaid && snapshot.isActiveSubscription;
  const profileTier = confirmed ? snapshot.tier : "free";

  const profileUpdates = {
    email: userEmail ?? snapshot.customerEmail,
    tier: profileTier,
    stripe_customer_id: snapshot.customerId,
    stripe_subscription_id: snapshot.subscriptionId,
    billing_cycle: confirmed ? snapshot.billingCycle : null,
    subscription_status: snapshot.subscriptionStatus,
    trial_end_at: snapshot.trialEndAt,
    ...(grantUnlimitedZipcodes ? { unlimited_zipcodes: true } : {}),
  };

  const { data: updateData, error: updateError } = await supabase
    .from("profiles")
    .update(profileUpdates)
    .eq("user_id", userId)
    .select("user_id");

  if (updateError) {
    console.error("Error updating profile from checkout:", updateError);
    throw updateError;
  }

  if (!updateData || updateData.length === 0) {
    const { error: insertError } = await supabase.from("profiles").insert({
      user_id: userId,
      ...profileUpdates,
    });

    if (insertError) {
      console.error("Error inserting profile from checkout:", insertError);
      throw insertError;
    }
  }

  if (snapshot.customerId) {
    const stripe = getStripe();
    await stripe.customers.update(snapshot.customerId, {
      metadata: {
        supabase_user_id: userId,
      },
    });

    if (snapshot.subscriptionId) {
      await stripe.subscriptions.update(snapshot.subscriptionId, {
        metadata: {
          supabase_user_id: userId,
          tier: snapshot.tier,
          ...(snapshot.billingCycle
            ? { billing_cycle: snapshot.billingCycle }
            : {}),
        },
      });
    }
  }

  await markPendingCheckoutClaimed(snapshot.checkoutSessionId, userId);

  return {
    confirmed,
    tier: confirmed ? snapshot.tier : null,
    unlimited_zipcodes: grantUnlimitedZipcodes,
  };
}

export async function assertCheckoutCanBeLinked({
  userId,
  userEmail,
  snapshot,
}: {
  userId: string;
  userEmail: string | null | undefined;
  snapshot: CheckoutSessionSnapshot;
}) {
  if (!snapshot.isPaid) {
    return { ok: false as const, error: "Checkout is not paid yet" };
  }

  if (!snapshot.isActiveSubscription) {
    return { ok: false as const, error: "Subscription is not active yet" };
  }

  if (!snapshot.customerEmail) {
    return {
      ok: false as const,
      error: "Checkout email is missing. Contact support to activate your account.",
    };
  }

  if (!emailsMatch(snapshot.customerEmail, userEmail)) {
    return {
      ok: false as const,
      error: "Sign in with the same email used at checkout to activate your subscription.",
    };
  }

  const pending = await getPendingCheckout(snapshot.checkoutSessionId);
  if (
    pending?.claimed_by_user_id &&
    pending.claimed_by_user_id !== userId
  ) {
    return {
      ok: false as const,
      error: "This checkout has already been linked to another account.",
    };
  }

  if (snapshot.customerId) {
    const existingProfile = await getProfileByStripeCustomerId(snapshot.customerId);
    if (
      existingProfile?.user_id &&
      existingProfile.user_id !== userId &&
      existingProfile.subscription_status &&
      hasActiveSubscriptionStatus(existingProfile.subscription_status)
    ) {
      return {
        ok: false as const,
        error: "This subscription is already linked to another account.",
      };
    }
  }

  return { ok: true as const };
}
