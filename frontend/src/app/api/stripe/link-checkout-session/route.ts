import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServerClient } from "@/lib/supabase-server";
import {
  assertCheckoutCanBeLinked,
  buildCheckoutSessionSnapshot,
  syncProfileFromCheckout,
} from "@/lib/stripe-checkout-sync";
import { serverFailure } from "@/lib/server-failure";

export const runtime = "nodejs";

/**
 * Links a completed Stripe checkout session to the signed-in Supabase user.
 * Used after guest/direct checkout when the user creates an account on
 * /checkout/activate.
 */
export async function POST(req: NextRequest) {
  try {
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

    const stripe = getStripe();

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items.data.price"],
    });

    const snapshot = await buildCheckoutSessionSnapshot(session, {
      expandLineItems: false,
    });

    const access = await assertCheckoutCanBeLinked({
      userId: user.id,
      userEmail: user.email,
      snapshot,
    });

    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: 403 });
    }

    const result = await syncProfileFromCheckout({
      userId: user.id,
      userEmail: user.email,
      snapshot,
      grantUnlimitedZipcodes: true,
    });

    return NextResponse.json(result);
  } catch (e) {
    const err = e as Error & { raw?: { code?: string; message?: string } };
    console.error("Link checkout session error:", {
      message: err?.message,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
      stack: err?.stack,
    });
    Sentry.captureException(e, {
      tags: { route: "stripe/link-checkout-session" },
    });

    return serverFailure("stripe/link-checkout-session:", e, "We could not link your checkout. Please reload the page.");
  }
}
