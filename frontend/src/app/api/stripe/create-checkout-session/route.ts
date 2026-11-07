import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import Mixpanel from "mixpanel";
import { trackServerEvent } from "@/lib/mixpanel-server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import {
  isClaimableReferralStatus,
  isReferralToken,
} from "@/lib/referrals";
import {
  attributeReferralToUser,
  getReferralByToken,
} from "@/lib/referral-server";
import { resolveCheckoutEligibility } from "@/lib/checkout-eligibility-server";
import { individualCheckoutTrialPeriodDays } from "@/lib/checkout-eligibility";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

// Price ID mapping for multi-tier pricing
const env = (name: string) => process.env[name]?.trim() || undefined;
const priceIdMap: Record<string, Record<string, string | undefined>> = {
  pro: {
    monthly: env("NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID"),
    annual: env("NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID"),
  },
  max: {
    monthly: env("STRIPE_MAX_MONTHLY_PRICE_ID"),
    annual: env("STRIPE_MAX_ANNUAL_PRICE_ID"),
  },
  team: {
    monthly: env("NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID"),
    annual: env("NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID"),
  },
};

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

    const userId = user.id;
    const userEmail = user.email;

    // Parse tier, billing cycle, and seats from request body
    const body = await req.json().catch(() => ({}));
    const tier = body.tier === "team" ? "team" : body.tier === "max" ? "max" : "pro";
    const billingCycle = body.billingCycle === "annual" ? "annual" : "monthly";
    const seats = tier === "team" ? Math.max(5, Math.min(99, body.seats || 5)) : 1;
    const ref = typeof body.ref === "string" ? body.ref : undefined;
    const teamId = typeof body.team === "string" ? body.team : undefined;

    const eligibility = await resolveCheckoutEligibility({
      userId,
      userEmail,
      referralToken: ref,
      teamId,
    });
    if (!eligibility.allowed) {
      return NextResponse.json(
        {
          error: eligibility.error,
          calendly_url: eligibility.calendlyUrl,
          reason: eligibility.reason,
        },
        { status: 403 }
      );
    }

    // Attribution-only referral: no referred-user discount, keep normal trial.
    // Link is based on the referral token (not the invite email).
    let referralToken: string | undefined;
    if (ref && isReferralToken(ref) && tier !== "team") {
      try {
        const serviceClient = createServiceRoleClient();
        const referral = await getReferralByToken(serviceClient, ref);

        if (
          referral &&
          referral.referrer_user_id !== userId &&
          (
            !referral.referred_user_id ||
            referral.referred_user_id === userId
          ) &&
          (
            isClaimableReferralStatus(referral.status) ||
            referral.referred_user_id === userId
          )
        ) {
          referralToken = ref;
          // Best-effort: attribute the signup if it hasn't been claimed yet.
          if (!referral.referred_user_id) {
            await attributeReferralToUser(serviceClient, ref, userId);
          }
        }
      } catch (e) {
        console.error("Referral token lookup failed:", e);
      }
    }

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
          { error: "Pricing not configured for selected plan" },
          { status: 500 }
        );
      }
    }

    const finalPriceId = priceId || process.env.STRIPE_PRICE_ID?.trim() || process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim();
    console.log(`Checkout: tier=${tier}, billingCycle=${billingCycle}, priceId=${priceId}, finalPriceId=${finalPriceId}`);

    // Prefer the configured public app URL (stable in production environments),
    // otherwise fall back to the request origin.
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      req.headers.get("origin") ||
      req.nextUrl.origin;

    const successPath =
      tier === "team" ? "/checkout/success/team" : "/checkout/success";
    const successUrl = `${origin}${successPath}?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/pricing?checkout_canceled=true`;

    // Find or create Stripe customer, persist to Supabase.
    let stripeCustomerId: string | null = null;
    const { data: profile } = await supabase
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

      // stripe_customer_id is a billing column only the service role can set.
      const serviceClient = createServiceRoleClient();
      const { data: updateResult, error: updateError } = await serviceClient
        .from("profiles")
        .update({ stripe_customer_id: stripeCustomerId })
        .eq("user_id", userId)
        .select("user_id");

      if (updateError) {
        console.error("Error updating profile with stripe_customer_id:", updateError);
      }

      // If no profile exists, create one
      if (!updateResult || updateResult.length === 0) {
        const { error: insertError } = await serviceClient
          .from("profiles")
          .insert({
            user_id: userId,
            email: userEmail ?? null,
            tier: "free",
            subscription_status: "inactive",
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

    const sharedMetadata = {
      supabase_user_id: userId,
      tier: tier,
      billing_cycle: billingCycle,
      ...(ref && { ref }),
      ...(referralToken && { referral_token: referralToken }),
    };

    const baseParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      customer: stripeCustomerId,
      customer_update: { address: "auto" },
      client_reference_id: userId,
      line_items: lineItems,
      success_url: successUrl,
      cancel_url: cancelUrl,
      automatic_tax: { enabled: true },
      metadata: sharedMetadata,
    };

    const trialPeriodDays = individualCheckoutTrialPeriodDays({
      tier,
      trialAllowed: eligibility.trialAllowed !== false,
      demoSignup: eligibility.demoSignup === true,
    });
    // New individual checkouts get a 30-day trial, except Max after Matt's
    // post-demo signup link (`utm_source=demo`), which is 14 days. Pro stays
    // at a free month. Churned Pro/Max users (canceled subscription) pay
    // today instead of activating another trial. Referred users still use
    // the normal trial; referrer reward is applied later when that trial
    // converts to paid.
    baseParams.subscription_data = {
      ...(trialPeriodDays ? { trial_period_days: trialPeriodDays } : {}),
      metadata: sharedMetadata,
    };
    baseParams.allow_promotion_codes = true;

    const session = await stripe.checkout.sessions.create(baseParams);

    if (mixpanelServer) {
      await trackServerEvent(mixpanelServer, "Checkout Session Created", {
        $insert_id: `checkout:${session.id}`,
        distinct_id: userId,
        checkout_session_id: session.id,
        plan_tier: tier,
        billing_cycle: billingCycle,
        seat_count: seats,
        ref: ref || "organic",
        trial_period_days: trialPeriodDays ?? 0,
        demo_signup: eligibility.demoSignup === true,
      });
    }

    return NextResponse.json({
      session_id: session.id,
      url: session.url,
    });
  } catch (error) {
    const err = error as Error & { raw?: { code?: string; message?: string } };
    // Log full details so they show up in Vercel runtime logs
    console.error("Stripe checkout session error:", {
      message: err?.message,
      name: err?.name,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
      stack: err?.stack,
    });
    // Also send to Sentry — this catch block would otherwise swallow the error
    // and never reach Sentry's auto-instrumentation.
    Sentry.captureException(error, {
      tags: { route: "stripe/create-checkout-session" },
    });
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
