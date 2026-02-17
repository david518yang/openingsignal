import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import Mixpanel from "mixpanel";
import { stripe } from "@/lib/stripe";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

// Price ID mapping for multi-tier pricing
const priceIdMap: Record<string, Record<string, string | undefined>> = {
  basic: {
    monthly: process.env.NEXT_PUBLIC_STRIPE_BASIC_MONTHLY_PRICE_ID,
    annual: process.env.NEXT_PUBLIC_STRIPE_BASIC_ANNUAL_PRICE_ID,
  },
  pro: {
    monthly: process.env.NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID,
    annual: process.env.NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID,
  },
  team: {
    monthly: process.env.NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID,
    annual: process.env.NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID,
  },
};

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

    // Parse tier, billing cycle, and seats from request body
    const body = await req.json().catch(() => ({}));
    const tier = body.tier === "team" ? "team" : body.tier === "basic" ? "basic" : "pro";
    const billingCycle = body.billingCycle === "annual" ? "annual" : "monthly";
    const seats = tier === "team" ? Math.max(5, Math.min(99, body.seats || 5)) : 1;
    const ref = typeof body.ref === "string" ? body.ref : undefined;

    // Get price ID based on tier and billing cycle
    const priceId = priceIdMap[tier][billingCycle];
    if (!priceId) {
      // Fallback to legacy env var for backwards compatibility
      const legacyPriceId = process.env.STRIPE_PRICE_ID || process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
      if (!legacyPriceId) {
        return NextResponse.json(
          { error: "Price configuration not found for selected plan" },
          { status: 500 }
        );
      }
      // Only allow legacy price ID for pro tier
      if (tier !== "pro") {
        return NextResponse.json(
          { error: "Team pricing not configured" },
          { status: 500 }
        );
      }
    }

    const finalPriceId = priceId || process.env.STRIPE_PRICE_ID || process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;

    // Prefer the configured public app URL (stable in production environments),
    // otherwise fall back to the request origin.
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      req.headers.get("origin") ||
      req.nextUrl.origin;

    const successUrl = `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/pricing?checkout_canceled=true`;

    // Find or create Stripe customer, persist to Supabase.
    const supabaseServer = getSupabaseServer();
    let stripeCustomerId: string | null = null;
    const { data: profile } = await supabaseServer
      .from("profiles")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .maybeSingle();

    stripeCustomerId =
      typeof profile?.stripe_customer_id === "string"
        ? profile.stripe_customer_id
        : null;

    // Verify the stored customer exists in the current Stripe mode (test vs live).
    // A customer created in test mode won't exist when using a live mode key.
    if (stripeCustomerId) {
      try {
        await stripe.customers.retrieve(stripeCustomerId);
      } catch {
        console.warn(
          `Stored Stripe customer ${stripeCustomerId} not found (mode mismatch?), creating new one.`
        );
        stripeCustomerId = null;
      }
    }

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

    // Build line items - adjustable quantity for team tier
    const lineItems = tier === "team"
      ? [{
          price: finalPriceId,
          quantity: seats,
          adjustable_quantity: {
            enabled: true,
            minimum: 5,
            maximum: 99,
          },
        }]
      : [{ price: finalPriceId, quantity: 1 }];

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: stripeCustomerId,
      customer_update: { address: "auto" },
      client_reference_id: userId,
      line_items: lineItems,
      success_url: successUrl,
      cancel_url: cancelUrl,
      automatic_tax: { enabled: true },
      subscription_data: {
        trial_period_days: 7,
        metadata: {
          supabase_user_id: userId,
          tier: tier,
          billing_cycle: billingCycle,
          ...(ref && { ref }),
        },
      },
      metadata: {
        supabase_user_id: userId,
        tier: tier,
        billing_cycle: billingCycle,
        ...(ref && { ref }),
      },
      allow_promotion_codes: true,
    });

    if (mixpanelServer) {
      mixpanelServer.track("Checkout Session Created", {
        distinct_id: userId,
        checkout_session_id: session.id,
        plan_tier: tier,
        billing_cycle: billingCycle,
        seat_count: seats,
        ref: ref || "organic",
      });
    }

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
