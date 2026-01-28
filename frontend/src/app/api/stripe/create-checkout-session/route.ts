import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    // Get auth token from Authorization header
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the token with Supabase (publishable key is safe to use for verification)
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
    const token = authHeader.replace("Bearer ", "");

    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;
    const userEmail = user.email;

    // SECURITY: do not accept arbitrary redirect URLs or price IDs from the client.
    const expectedPriceId =
      process.env.STRIPE_PRICE_ID || process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
    if (!expectedPriceId) {
      return NextResponse.json(
        {
          error: "STRIPE_PRICE_ID (or NEXT_PUBLIC_STRIPE_PRICE_ID) is not set",
        },
        { status: 500 }
      );
    }

    // Prefer the configured public app URL (stable in production environments),
    // otherwise fall back to the request origin.
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      req.headers.get("origin") ||
      req.nextUrl.origin;

    const successUrl = `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/pricing`;

    // Find or create Stripe customer, persist to Supabase.
    const supabaseServer = getSupabaseServer();
    let stripeCustomerId: string | null = null;
    const { data: profile } = await supabaseServer
      .from("profiles")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .maybeSingle();

    stripeCustomerId = (profile as any)?.stripe_customer_id ?? null;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: userEmail ?? undefined,
        metadata: {
          supabase_user_id: userId,
        },
      });
      stripeCustomerId = customer.id;

      // First try to update existing profile
      const { data: updateResult, error: updateError } = await supabaseServer
        .from("profiles")
        .update({ stripe_customer_id: stripeCustomerId })
        .eq("user_id", userId)
        .select();

      if (updateError) {
        console.error("Error updating profile with stripe_customer_id:", updateError);
      }

      // If no profile exists, create one
      if (!updateResult || updateResult.length === 0) {
        const { error: insertError } = await supabaseServer
          .from("profiles")
          .insert({
            user_id: userId,
            email: userEmail ?? null,
            stripe_customer_id: stripeCustomerId,
          });

        if (insertError) {
          console.error("Error inserting profile with stripe_customer_id:", insertError);
        }
      }
      
      console.log(`Set stripe_customer_id=${stripeCustomerId} for user ${userId}`);
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: stripeCustomerId,
      client_reference_id: userId,
      line_items: [{ price: expectedPriceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      subscription_data: {
        trial_period_days: 30,
        metadata: {
          supabase_user_id: userId,
        },
      },
      metadata: {
        supabase_user_id: userId,
      },
      allow_promotion_codes: true,
    });

    return NextResponse.json({
      session_id: session.id,
      url: session.url,
    });
  } catch (error) {
    console.error("Stripe checkout session error:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
