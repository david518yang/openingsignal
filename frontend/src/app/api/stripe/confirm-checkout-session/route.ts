import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServerClient } from "@/lib/supabase-server";
import { hasActiveSubscriptionStatus } from "@/lib/onboarding-routing";

export const runtime = "nodejs";

/**
 * Confirms a Stripe Checkout Session belongs to the signed-in user and (if paid)
 * updates Supabase profile tier immediately, so the UI doesn't have to wait on webhook latency.
 *
 * Webhook remains the source of truth for later subscription lifecycle events.
 */
export async function POST(req: NextRequest) {
  try {
    const stripe = getStripe();
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const sessionId = body?.session_id as string | undefined;
    if (!sessionId) {
      return NextResponse.json(
        { error: "session_id is required" },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const stripeCustomerId = (profile as Record<string, unknown>)?.stripe_customer_id as
      | string
      | null
      | undefined;

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const sessionCustomerId =
      typeof session.customer === "string" ? session.customer : null;

    // Verify session belongs to user via metadata, client_reference_id, or existing stripe_customer_id
    const sessionUserId = session.metadata?.supabase_user_id || session.client_reference_id;

    // Check ownership - at least one must match
    const customerMatch = sessionCustomerId && sessionCustomerId === stripeCustomerId;
    const userIdMatch = sessionUserId && sessionUserId === user.id;

    console.log(`Ownership check: customerMatch=${customerMatch}, userIdMatch=${userIdMatch}, sessionUserId=${sessionUserId}, userId=${user.id}, sessionCustomerId=${sessionCustomerId}, stripeCustomerId=${stripeCustomerId}`);

    if (!customerMatch && !userIdMatch) {
      console.error(`Ownership verification failed for user ${user.id}, session ${sessionId}`);
      return NextResponse.json(
        { error: "Session does not belong to this user" },
        { status: 403 }
      );
    }

    const isPaid =
      session.status === "complete" &&
      (session.payment_status === "paid" ||
        session.payment_status === "no_payment_required");
    let confirmed = false;
    let tier: string | null = null;

    if (isPaid) {
      // Read tier from session metadata
      const requestedTier = session.metadata?.tier || "pro";
      const metadataBilling =
        session.metadata?.billing_cycle === "annual"
          ? "annual"
          : session.metadata?.billing_cycle === "monthly"
            ? "monthly"
            : null;
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : null;
      let billingCycle = metadataBilling;
      let subscriptionStatus: string | null = null;

      if (subscriptionId) {
        try {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          subscriptionStatus = subscription.status;
          const interval = subscription.items.data[0]?.price?.recurring?.interval;
          if (interval === "year") {
            billingCycle = "annual";
          } else if (interval === "month") {
            billingCycle = "monthly";
          }
        } catch (err) {
          console.error("Failed to fetch Stripe subscription:", err);
        }
      }
      const isActiveSubscription = hasActiveSubscriptionStatus(subscriptionStatus);
      confirmed = isPaid && isActiveSubscription;
      tier = confirmed ? requestedTier : null;
      const profileUpdates = {
        tier,
        stripe_customer_id: sessionCustomerId,
        stripe_subscription_id: subscriptionId,
        billing_cycle: confirmed ? billingCycle : null,
        subscription_status: subscriptionStatus,
      };

      // First, try to update existing profile
      const { data: updateData, error: updateError } = await supabase
        .from("profiles")
        .update(profileUpdates)
        .eq("user_id", user.id)
        .select();

      if (updateError) {
        console.error("Error updating profile tier:", updateError);
      }

      // If no rows were updated (profile doesn't exist), insert it
      if (!updateData || updateData.length === 0) {
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            user_id: user.id,
            email: user.email,
            ...profileUpdates,
          });

        if (insertError) {
          console.error("Error inserting profile:", insertError);
          return NextResponse.json(
            { error: "Failed to update subscription status" },
            { status: 500 }
          );
        }
      }

      // Unlock RestaurantMap as soon as the subscription is active; only fill
      // the column when NULL so the original grant timestamp is preserved.
      if (confirmed) {
        const { error: mapAccessError } = await supabase
          .from("profiles")
          .update({ map_access_granted_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .is("map_access_granted_at", null);

        if (mapAccessError) {
          console.error("Error granting map access:", mapAccessError);
        }
      }

      console.log(`Successfully processed checkout for user ${user.id} confirmed=${confirmed}`);
    }

    return NextResponse.json({ confirmed, tier });
  } catch (e) {
    const err = e as Error & { raw?: { code?: string; message?: string } };
    console.error("Confirm checkout session error:", {
      message: err?.message,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
      stack: err?.stack,
    });
    Sentry.captureException(e, {
      tags: { route: "stripe/confirm-checkout-session" },
    });
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
