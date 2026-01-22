import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabase-server";
import { stripe } from "@/lib/stripe";

export const runtime = "nodejs";

/**
 * Confirms a Stripe Checkout Session belongs to the signed-in user and (if paid)
 * updates Supabase profile tier immediately, so the UI doesn't have to wait on webhook latency.
 *
 * Webhook remains the source of truth for later subscription lifecycle events.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabasePublishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabasePublishableKey) {
      return NextResponse.json(
        { error: "Supabase env not configured" },
        { status: 500 }
      );
    }

    const supabaseAuth = createClient(supabaseUrl, supabasePublishableKey);
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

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

    const supabaseServer = getSupabaseServer();
    const { data: profile } = await supabaseServer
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

    // Verify session belongs to user via metadata or existing stripe_customer_id
    const sessionUserId = session.metadata?.supabase_user_id || session.client_reference_id;
    const ownershipVerified =
      (sessionCustomerId && sessionCustomerId === stripeCustomerId) ||
      (sessionUserId && sessionUserId === user.id);

    if (!ownershipVerified) {
      return NextResponse.json(
        { error: "Session does not belong to this user" },
        { status: 403 }
      );
    }

    const isPaid =
      session.status === "complete" &&
      (session.payment_status === "paid" ||
        session.payment_status === "no_payment_required");

    if (isPaid) {
      // Upsert profile with tier and stripe_customer_id (creates profile if missing)
      await supabaseServer
        .from("profiles")
        .upsert(
          {
            user_id: user.id,
            email: user.email,
            tier: "pro",
            stripe_customer_id: sessionCustomerId,
          },
          { onConflict: "user_id" }
        );
    }

    return NextResponse.json({ confirmed: isPaid });
  } catch (e) {
    console.error("Confirm checkout session error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
