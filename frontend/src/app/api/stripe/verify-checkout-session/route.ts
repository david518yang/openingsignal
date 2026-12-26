import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import {
  buildCheckoutSessionSnapshot,
  getPendingCheckout,
  getProfileByStripeCustomerId,
} from "@/lib/stripe-checkout-sync";
import { serverFailure } from "@/lib/server-failure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public endpoint used by /checkout/activate to confirm a Stripe Payment Link
 * or guest checkout completed successfully before account creation.
 */
export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get("session_id")?.trim();

    if (!sessionId) {
      return NextResponse.json(
        { error: "session_id is required" },
        { status: 400 }
      );
    }

    const stripe = getStripe();

    const [session, pending] = await Promise.all([
      stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["line_items.data.price", "subscription"],
      }),
      getPendingCheckout(sessionId),
    ]);

    const snapshot = await buildCheckoutSessionSnapshot(session, {
      expandLineItems: false,
    });

    let claimedByUserId: string | null = pending?.claimed_by_user_id ?? null;

    if (!claimedByUserId && snapshot.customerId) {
      const profile = await getProfileByStripeCustomerId(snapshot.customerId);

      if (
        profile?.user_id &&
        profile.subscription_status &&
        ["active", "trialing", "past_due"].includes(profile.subscription_status)
      ) {
        claimedByUserId = profile.user_id;
      }
    }

    return NextResponse.json({
      checkout_session_id: snapshot.checkoutSessionId,
      paid: snapshot.isPaid,
      active: snapshot.isActiveSubscription,
      tier: snapshot.tier,
      billing_cycle: snapshot.billingCycle,
      customer_email: snapshot.customerEmail,
      customer_name: snapshot.customerName,
      claimed: Boolean(claimedByUserId),
      claimed_by_user_id: claimedByUserId,
    });
  } catch (e) {
    const err = e as Error & { raw?: { code?: string; message?: string } };
    console.error("Verify checkout session error:", {
      message: err?.message,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
    });
    Sentry.captureException(e, {
      tags: { route: "stripe/verify-checkout-session" },
    });

    return serverFailure("stripe/verify-checkout-session:", e, "We could not check your checkout. Please reload the page.");
  }
}
