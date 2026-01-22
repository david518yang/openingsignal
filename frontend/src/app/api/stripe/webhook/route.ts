import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

async function setTierByCustomerId(customerId: string, tier: string | null) {
  // We store stripe_customer_id on profiles, so we can update tier by customer.
  const supabaseServer = getSupabaseServer();
  await supabaseServer
    .from("profiles")
    .update({ tier })
    .eq("stripe_customer_id", customerId);
}

export async function POST(req: NextRequest) {
  try {
    const sig = req.headers.get("stripe-signature");
    if (!sig) {
      return NextResponse.json(
        { error: "Missing stripe-signature header" },
        { status: 400 }
      );
    }

    const webhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET");
    const payload = await req.text();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(payload, sig, webhookSecret);
    } catch (err) {
      console.error("Stripe webhook signature verification failed:", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId =
          typeof session.customer === "string" ? session.customer : null;
        const userId = session.metadata?.supabase_user_id || session.client_reference_id;

        if (customerId && userId) {
          // Upsert profile with tier and stripe_customer_id (creates profile if missing)
          const supabaseServer = getSupabaseServer();
          await supabaseServer.from("profiles").upsert(
            {
              user_id: userId,
              tier: "pro",
              stripe_customer_id: customerId,
            },
            { onConflict: "user_id" }
          );
        } else if (customerId) {
          // Fallback: update existing profile by customer_id
          await setTierByCustomerId(customerId, "pro");
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;
        if (customerId) {
          const isActive = ["active", "trialing", "past_due"].includes(
            sub.status
          );
          await setTierByCustomerId(customerId, isActive ? "pro" : null);
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;
        if (customerId) {
          await setTierByCustomerId(customerId, null);
        }
        break;
      }
      default:
        // Ignore other events
        break;
    }

    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("Stripe webhook handler error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
