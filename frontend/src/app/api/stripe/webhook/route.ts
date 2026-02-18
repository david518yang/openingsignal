import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import Mixpanel from "mixpanel";
import { stripe } from "@/lib/stripe";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

async function updateProfileByCustomerId(
  customerId: string,
  updates: Record<string, unknown>
) {
  // We store stripe_customer_id on profiles, so we can update profiles by customer.
  const supabaseServer = createServiceRoleClient();
  await supabaseServer
    .from("profiles")
    .update(updates)
    .eq("stripe_customer_id", customerId);
}

async function createTeamForOwner(
  ownerId: string,
  subscriptionId: string,
  customerId: string,
  seatCount: number
) {
  const supabaseServer = createServiceRoleClient();

  // Create team
  const { data: team, error } = await supabaseServer
    .from("teams")
    .insert({
      owner_id: ownerId,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
      seat_count: seatCount,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating team:", error);
    return null;
  }

  // Link owner's profile to team
  await supabaseServer
    .from("profiles")
    .update({ team_id: team.id })
    .eq("user_id", ownerId);

  console.log(`Created team ${team.id} for owner ${ownerId} with ${seatCount} seats`);
  return team;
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

    const supabaseServer = createServiceRoleClient();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const tier = session.metadata?.tier || "pro";
        const metadataBilling =
          session.metadata?.billing_cycle === "annual"
            ? "annual"
            : session.metadata?.billing_cycle === "monthly"
              ? "monthly"
              : null;
        const customerId =
          typeof session.customer === "string" ? session.customer : null;
        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : null;
        const userId = session.metadata?.supabase_user_id || session.client_reference_id;

        console.log(`Webhook: checkout.session.completed - userId=${userId}, customerId=${customerId}, tier=${tier}`);

        let subscription: Stripe.Subscription | null = null;
        if (subscriptionId) {
          subscription = await stripe.subscriptions.retrieve(subscriptionId);
        }

        const interval = subscription?.items.data[0]?.price?.recurring?.interval;
        const billingCycle =
          interval === "year"
            ? "annual"
            : interval === "month"
              ? "monthly"
              : metadataBilling;
        const subscriptionStatus = subscription?.status ?? null;

        if (customerId && userId) {
          // First try to update existing profile
          const profileUpdates: Record<string, unknown> = {
            tier,
            stripe_customer_id: customerId,
            subscription_status: subscriptionStatus,
            billing_cycle: billingCycle,
            stripe_subscription_id: subscriptionId,
          };
          const { data: updateData, error: updateError } = await supabaseServer
            .from("profiles")
            .update(profileUpdates)
            .eq("user_id", userId)
            .select();

          if (updateError) {
            console.error("Webhook: Error updating profile:", updateError);
          }

          // If no rows updated, try insert
          if (!updateData || updateData.length === 0) {
            const { error: insertError } = await supabaseServer
              .from("profiles")
              .insert({
                user_id: userId,
                tier,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscriptionId,
                billing_cycle: billingCycle,
                subscription_status: subscriptionStatus,
              });

            if (insertError) {
              console.error("Webhook: Error inserting profile:", insertError);
            } else {
              console.log(`Webhook: Inserted new profile with tier=${tier} for ${userId}`);
            }
          } else {
            console.log(`Webhook: Updated existing profile to tier=${tier} for ${userId}`);
          }

          // Track Subscription Created server-side
          if (mixpanelServer) {
            mixpanelServer.track("Subscription Created", {
              distinct_id: userId,
              checkout_session_id: session.id,
              stripe_subscription_id: subscriptionId,
              stripe_customer_id: customerId,
              plan_tier: tier,
              billing_cycle: billingCycle,
              subscription_status: subscriptionStatus,
              ref: session.metadata?.ref || "organic",
              is_trial: subscriptionStatus === "trialing",
            });
          }

          // Handle referral completion
          const referralToken = session.metadata?.referral_token;
          if (referralToken && customerId) {
            try {
              const { error: refError } = await supabaseServer
                .from("referrals")
                .update({
                  status: "completed",
                  completed_at: new Date().toISOString(),
                  referred_stripe_customer_id: customerId,
                  referred_subscription_id: subscriptionId,
                })
                .eq("referral_token", referralToken)
                .eq("status", "pending");

              if (refError) {
                console.error("Webhook: Error updating referral:", refError);
              } else {
                console.log(`Webhook: Referral ${referralToken} marked completed`);
                if (mixpanelServer && userId) {
                  mixpanelServer.track("Referral Completed", {
                    distinct_id: userId,
                    referral_token: referralToken,
                  });
                }
              }
            } catch (refErr) {
              console.error("Webhook: Referral completion error:", refErr);
            }
          }

          // Create team for team tier subscriptions
          if (tier === "team" && subscriptionId && customerId) {
            const seatCount = subscription?.items.data[0]?.quantity || 5;

            await createTeamForOwner(userId, subscriptionId, customerId, seatCount);
          }
        } else if (customerId) {
          // Fallback: update existing profile by customer_id
          await updateProfileByCustomerId(customerId, {
            tier,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            billing_cycle: billingCycle,
            subscription_status: subscriptionStatus,
          });

          if (mixpanelServer) {
            const { data: profile } = await supabaseServer
              .from("profiles")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();
            if (profile?.user_id) {
              mixpanelServer.track("Subscription Created", {
                distinct_id: profile.user_id,
                checkout_session_id: session.id,
                stripe_subscription_id: subscriptionId,
                stripe_customer_id: customerId,
                plan_tier: tier,
                billing_cycle: billingCycle,
                subscription_status: subscriptionStatus,
                ref: session.metadata?.ref || "organic",
                is_trial: subscriptionStatus === "trialing",
              });
            }
          }
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const tier = sub.metadata?.tier || "pro";
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;
        const seatCount = sub.items.data[0]?.quantity || 1;
        const interval = sub.items.data[0]?.price?.recurring?.interval;
        const billingCycle =
          interval === "year" ? "annual" : interval === "month" ? "monthly" : null;

        if (customerId) {
          const isActive = ["active", "trialing", "past_due"].includes(
            sub.status
          );

          // Update team seat count if team subscription
          if (tier === "team") {
            await supabaseServer
              .from("teams")
              .update({ seat_count: seatCount, updated_at: new Date().toISOString() })
              .eq("stripe_subscription_id", sub.id);
          }

          await updateProfileByCustomerId(customerId, {
            tier: isActive ? tier : null,
            billing_cycle: isActive ? billingCycle : null,
            subscription_status: sub.status,
            stripe_subscription_id: sub.id,
          });

          // Track Subscription Updated server-side
          if (mixpanelServer && event.type === "customer.subscription.updated") {
            const { data: profile } = await supabaseServer
              .from("profiles")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();
            if (profile?.user_id) {
              mixpanelServer.track("Subscription Updated", {
                distinct_id: profile.user_id,
                plan_tier: tier,
                billing_cycle: billingCycle,
                subscription_status: sub.status,
                seat_count: seatCount,
              });
            }
          }
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const tier = sub.metadata?.tier;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;

        if (tier === "team") {
          // Clear team_id from all members' profiles
          const { data: team } = await supabaseServer
            .from("teams")
            .select("id")
            .eq("stripe_subscription_id", sub.id)
            .single();

          if (team) {
            await supabaseServer
              .from("profiles")
              .update({ team_id: null, tier: null })
              .eq("team_id", team.id);

            console.log(`Webhook: Cleared team_id for all members of team ${team.id}`);
          }
        }

        if (customerId) {
          // Track Subscription Canceled server-side
          if (mixpanelServer) {
            const { data: profile } = await supabaseServer
              .from("profiles")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();
            if (profile?.user_id) {
              const interval = sub.items.data[0]?.price?.recurring?.interval;
              const billingCycle = interval === "year" ? "annual" : interval === "month" ? "monthly" : null;
              mixpanelServer.track("Subscription Canceled", {
                distinct_id: profile.user_id,
                plan_tier: tier,
                billing_cycle: billingCycle,
              });
            }
          }

          await updateProfileByCustomerId(customerId, {
            tier: null,
            billing_cycle: null,
            subscription_status: sub.status,
            stripe_subscription_id: null,
          });
        }
        break;
      }
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const amountPaid = invoice.amount_paid ?? 0;
        const invoiceCustomerId =
          typeof invoice.customer === "string" ? invoice.customer : null;

        // Skip $0 invoices (e.g. trial starts)
        if (amountPaid <= 0 || !invoiceCustomerId) break;

        // Check if there's a completed referral for this customer (referred person paid)
        const { data: referral } = await supabaseServer
          .from("referrals")
          .select("id, referrer_user_id, referral_token")
          .eq("referred_stripe_customer_id", invoiceCustomerId)
          .eq("status", "completed")
          .maybeSingle();

        if (referral) {
          try {
            // Get referrer's active subscription
            const { data: referrerProfile } = await supabaseServer
              .from("profiles")
              .select("stripe_subscription_id, subscription_status")
              .eq("user_id", referral.referrer_user_id)
              .maybeSingle();

            if (
              referrerProfile?.stripe_subscription_id &&
              referrerProfile.subscription_status === "active"
            ) {
              // Apply 50% off coupon to referrer's next renewal
              await stripe.subscriptions.update(
                referrerProfile.stripe_subscription_id,
                { discounts: [{ coupon: process.env.STRIPE_REFERRAL_REFERRER_COUPON_ID! }] }
              );

              // Mark referral as rewarded
              await supabaseServer
                .from("referrals")
                .update({ status: "rewarded" })
                .eq("id", referral.id);

              console.log(
                `Webhook: Referral ${referral.referral_token} rewarded — coupon applied to referrer ${referral.referrer_user_id}`
              );

              if (mixpanelServer) {
                mixpanelServer.track("Referral Rewarded", {
                  distinct_id: referral.referrer_user_id,
                  referral_token: referral.referral_token,
                  referred_customer_id: invoiceCustomerId,
                });
              }
            } else {
              console.warn(
                `Webhook: Referrer ${referral.referrer_user_id} has no active subscription — skipping reward`
              );
            }
          } catch (rewardErr) {
            console.error("Webhook: Referral reward error:", rewardErr);
          }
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
