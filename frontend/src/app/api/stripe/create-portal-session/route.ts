import { NextRequest, NextResponse } from "next/server";
import { stripeReturnOrigin } from "@/lib/stripe-return-origin";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const stripe = getStripe();
    // Get auth token from Authorization header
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

    const baseUrl = stripeReturnOrigin({
      appUrl: process.env.NEXT_PUBLIC_APP_URL,
      vercelEnv: process.env.VERCEL_ENV,
      requestOrigin: req.nextUrl.origin,
    });

    const returnUrl =
      (body?.return_url as string | undefined) || `${baseUrl}/settings`;

    const { data: profile } = await supabase
      .from("profiles")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const stripeCustomerId = (profile as any)?.stripe_customer_id as
      | string
      | null
      | undefined;

    if (!stripeCustomerId) {
      return NextResponse.json(
        { error: "No Stripe customer found for user" },
        { status: 400 }
      );
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: returnUrl,
    });

    return NextResponse.json({ url: portal.url });
  } catch (error) {
    const err = error as Error & { raw?: { code?: string; message?: string } };
    console.error("Error creating portal session:", {
      message: err?.message,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
      stack: err?.stack,
    });
    Sentry.captureException(error, {
      tags: { route: "stripe/create-portal-session" },
    });

    return NextResponse.json(
      { error: "Failed to create portal session" },
      { status: 500 }
    );
  }
}
