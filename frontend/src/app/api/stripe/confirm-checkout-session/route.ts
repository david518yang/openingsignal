import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServerClient } from "@/lib/supabase-server";
import { getPostAuthRedirect, ONBOARDING_PROFILE_SELECT } from "@/lib/onboarding-routing";
import {
  buildCheckoutSessionSnapshot,
  syncProfileFromCheckout,
} from "@/lib/stripe-checkout-sync";
import { serverFailure } from "@/lib/server-failure";

export const runtime = "nodejs";

/**
 * Confirms a Stripe Checkout Session belongs to the signed-in user and (if paid
 * and active) updates Supabase profile tier immediately, so the UI doesn't have to wait on webhook latency.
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
      .select("stripe_customer_id, stripe_subscription_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const stripeCustomerId = (profile as Record<string, unknown>)?.stripe_customer_id as
      | string
      | null
      | undefined;

    const currentSubscriptionId = (profile as Record<string, unknown>)?.stripe_subscription_id as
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

    // One writer for checkout grants. Tier comes from the subscription price.
    const snapshot = await buildCheckoutSessionSnapshot(session);
    const confirmed = snapshot.isPaid && snapshot.isActiveSubscription;

    // Never let an older checkout replace the profile's current subscription.
    const isCurrent =
      !currentSubscriptionId || currentSubscriptionId === snapshot.subscriptionId;

    if (!confirmed || !isCurrent) {
      return NextResponse.json({ confirmed: false, tier: null });
    }

    const { tier } = await syncProfileFromCheckout({
      userId: user.id,
      userEmail: user.email,
      snapshot,
    });

    console.log(`Successfully processed checkout for user ${user.id} confirmed=${confirmed}`);

    // Read back the saved subscription before deciding whether onboarding is next.
    const { data: savedProfile, error: profileError } = await supabase
      .from("profiles")
      .select(ONBOARDING_PROFILE_SELECT)
      .eq("user_id", user.id)
      .single();

    if (profileError || !savedProfile) {
      throw profileError ?? new Error("Could not read the saved subscription");
    }

    return NextResponse.json({ confirmed, tier, redirect: getPostAuthRedirect(savedProfile) });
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

    return serverFailure("stripe/confirm-checkout-session:", e, "We could not confirm your checkout. Please reload the page.");
  }
}
