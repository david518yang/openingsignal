import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import Mixpanel from "mixpanel";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { notifyCheckoutCompleted } from "@/lib/openclaw-notifications";
import {
  buildCheckoutSessionSnapshot,
  upsertPendingCheckout,
} from "@/lib/stripe-checkout-sync";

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

function hasActiveSubscriptionStatus(status: string | null | undefined) {
  return status === "active" || status === "trialing" || status === "past_due";
}

function profileTierForSubscription(
  tier: string,
  status: string | null | undefined
) {
  return hasActiveSubscriptionStatus(status) ? tier : "free";
}

function billingCycleFromSubscription(subscription: Stripe.Subscription | null) {
  const interval = subscription?.items.data[0]?.price?.recurring?.interval;
  if (interval === "year") return "annual";
  if (interval === "month") return "monthly";
  return null;
}

function tierFromMetadata(metadata: Stripe.Metadata | null | undefined) {
  const tier = metadata?.tier;
  return typeof tier === "string" && tier.trim().length > 0
    ? tier.trim()
    : null;
}

function subscriptionIdFromInvoice(invoice: Stripe.Invoice) {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (typeof subscription === "string") return subscription;
  return subscription?.id ?? null;
}

// Unlock RestaurantMap once a subscription is active. Only fills the column
// when it is still NULL so the original grant timestamp is preserved.
async function grantMapAccess(
  column: "user_id" | "stripe_customer_id",
  value: string
) {
  const supabaseServer = createServiceRoleClient();
  const { error } = await supabaseServer
    .from("profiles")
    .update({ map_access_granted_at: new Date().toISOString() })
    .eq(column, value)
    .is("map_access_granted_at", null);

  if (error) {
    console.error("Webhook: Error granting map access:", error);
  }
}

async function updateProfileByCustomerId(
  customerId: string,
  updates: Record<string, unknown>
) {
  // We store stripe_customer_id on profiles, so we can update profiles by customer.
  const supabaseServer = createServiceRoleClient();
  const { error } = await supabaseServer
    .from("profiles")
    .update(updates)
    .eq("stripe_customer_id", customerId);

  if (error) {
    console.error("Webhook: Error updating profile by customer:", error);
  }
}

async function linkOwnerProfileToTeam(
  ownerId: string,
  teamId: string,
  customerId: string,
  subscriptionId: string
) {
  const supabaseServer = createServiceRoleClient();
  await supabaseServer
    .from("profiles")
    .update({
      team_id: teamId,
      tier: "team",
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
    })
    .eq("user_id", ownerId);
}

async function upsertTeamForOwner(
  ownerId: string,
  subscriptionId: string,
  customerId: string,
  seatCount: number
) {
  const supabaseServer = createServiceRoleClient();
  const { data: existingTeam, error: existingError } = await supabaseServer
    .from("teams")
    .select("id, owner_id, seat_count")
    .eq("stripe_subscription_id", subscriptionId)
    .maybeSingle();

  if (existingError) {
    console.error("Error checking for existing team:", existingError);
    return null;
  }

  if (existingTeam) {
    const { data: team, error: updateError } = await supabaseServer
      .from("teams")
      .update({
        owner_id: ownerId,
        stripe_customer_id: customerId,
        seat_count: seatCount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingTeam.id)
      .select()
      .single();

    if (updateError) {
      console.error("Error updating team:", updateError);
      return null;
    }

    await linkOwnerProfileToTeam(ownerId, team.id, customerId, subscriptionId);
    console.log(
      `Updated team ${team.id} for owner ${ownerId} with ${seatCount} seats`
    );
    return team;
  }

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
    if (error.code === "23505") {
      const { data: conflictedTeam, error: conflictError } = await supabaseServer
        .from("teams")
        .select("id, owner_id, seat_count")
        .eq("stripe_subscription_id", subscriptionId)
        .maybeSingle();

      if (conflictError) {
        console.error("Error resolving conflicting team:", conflictError);
        return null;
      }

      if (conflictedTeam) {
        const { data: teamFromConflict, error: conflictUpdateError } =
          await supabaseServer
            .from("teams")
            .update({
              owner_id: ownerId,
              stripe_customer_id: customerId,
              seat_count: seatCount,
              updated_at: new Date().toISOString(),
            })
            .eq("id", conflictedTeam.id)
            .select()
            .single();

        if (conflictUpdateError) {
          console.error("Error updating conflicted team:", conflictUpdateError);
          return null;
        }

        await linkOwnerProfileToTeam(
          ownerId,
          teamFromConflict.id,
          customerId,
          subscriptionId
        );
        console.log(
          `Resolved duplicate team ${teamFromConflict.id} for owner ${ownerId}`
        );
        return teamFromConflict;
      }
    }

    console.error("Error creating team:", error);
    return null;
  }

  await linkOwnerProfileToTeam(ownerId, team.id, customerId, subscriptionId);

  console.log(`Created team ${team.id} for owner ${ownerId} with ${seatCount} seats`);
  return team;
}

export async function POST(req: NextRequest) {
  try {
    const stripe = getStripe();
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
        const tier = tierFromMetadata(session.metadata) || "pro";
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

        const billingCycle = billingCycleFromSubscription(subscription) ?? metadataBilling;
        const subscriptionStatus = subscription?.status ?? null;
        const profileTier = profileTierForSubscription(tier, subscriptionStatus);
        const isActiveSubscription = hasActiveSubscriptionStatus(subscriptionStatus);
        const trialEndAt = subscription?.trial_end
          ? new Date(subscription.trial_end * 1000).toISOString()
          : null;
        const seatCount =
          tier === "team" ? subscription?.items.data[0]?.quantity || 5 : null;

        if (customerId && userId) {
          // First try to update existing profile
          const profileUpdates: Record<string, unknown> = {
            tier: profileTier,
            stripe_customer_id: customerId,
            subscription_status: subscriptionStatus,
            billing_cycle: isActiveSubscription ? billingCycle : null,
            stripe_subscription_id: subscriptionId,
            trial_end_at: trialEndAt,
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
                tier: profileTier,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscriptionId,
                billing_cycle: isActiveSubscription ? billingCycle : null,
                subscription_status: subscriptionStatus,
                trial_end_at: trialEndAt,
              });

            if (insertError) {
              console.error("Webhook: Error inserting profile:", insertError);
            } else {
              console.log(`Webhook: Inserted new profile with tier=${tier} for ${userId}`);
            }
          } else {
            console.log(`Webhook: Updated existing profile to tier=${tier} for ${userId}`);
          }

          if (isActiveSubscription) {
            await grantMapAccess("user_id", userId);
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
            await upsertTeamForOwner(
              userId,
              subscriptionId,
              customerId,
              seatCount ?? 5
            );
          }
        } else if (customerId) {
          // Guest/direct checkout: persist until the user claims it on /checkout/activate
          const checkoutSnapshot = await buildCheckoutSessionSnapshot(session);
          await upsertPendingCheckout(checkoutSnapshot);

          // Fallback: update existing profile by customer_id if one already exists
          await updateProfileByCustomerId(customerId, {
            tier: profileTier,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            billing_cycle: isActiveSubscription ? billingCycle : null,
            subscription_status: subscriptionStatus,
            trial_end_at: trialEndAt,
          });

          if (isActiveSubscription) {
            await grantMapAccess("stripe_customer_id", customerId);
          }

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

        const notificationResults = await notifyCheckoutCompleted({
          checkoutSessionId: session.id,
          customerId,
          subscriptionId,
          userId: userId ?? null,
          customerEmail:
            session.customer_details?.email ?? session.customer_email ?? null,
          customerName: session.customer_details?.name ?? null,
          tier,
          billingCycle,
          subscriptionStatus,
          amountTotal: session.amount_total ?? null,
          currency: session.currency ?? null,
          paymentStatus: session.payment_status ?? null,
          mode: session.mode ?? null,
          seatCount,
          ref: session.metadata?.ref ?? null,
          referralToken: session.metadata?.referral_token ?? null,
        });

        for (const result of notificationResults) {
          if (result.status === "queued") {
            console.log(`Webhook: queued checkout notification for ${result.target}`);
          } else if (result.status === "sent") {
            console.log(`Webhook: sent checkout notification to ${result.target}`);
          } else if (result.status === "failed") {
            console.warn(
              `Webhook: checkout notification failed for ${result.target}: ${result.reason}`
            );
          } else {
            console.log(
              `Webhook: checkout notification skipped for ${result.target}: ${result.reason}`
            );
          }
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const tier = tierFromMetadata(sub.metadata) || "pro";
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;
        const seatCount = sub.items.data[0]?.quantity || 1;
        const billingCycle = billingCycleFromSubscription(sub);
        const isActiveSubscription = hasActiveSubscriptionStatus(sub.status);
        const trialEndAt = sub.trial_end
          ? new Date(sub.trial_end * 1000).toISOString()
          : null;

        if (customerId) {
          // Update team seat count if team subscription
          if (tier === "team") {
            await supabaseServer
              .from("teams")
              .update({ seat_count: seatCount, updated_at: new Date().toISOString() })
              .eq("stripe_subscription_id", sub.id);
          }

          await updateProfileByCustomerId(customerId, {
            tier: profileTierForSubscription(tier, sub.status),
            billing_cycle: isActiveSubscription ? billingCycle : null,
            subscription_status: sub.status,
            stripe_subscription_id: sub.id,
            trial_end_at: trialEndAt,
          });

          if (isActiveSubscription) {
            await grantMapAccess("stripe_customer_id", customerId);
          }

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
              .update({
                team_id: null,
                tier: "free",
                billing_cycle: null,
                subscription_status: "inactive",
                stripe_subscription_id: null,
              })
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
            tier: "free",
            billing_cycle: null,
            subscription_status: "inactive",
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
        const invoiceSubscriptionId = subscriptionIdFromInvoice(invoice);

        // Skip $0 invoices (e.g. trial starts)
        if (amountPaid <= 0 || !invoiceCustomerId) break;

        let subscription: Stripe.Subscription | null = null;
        if (invoiceSubscriptionId) {
          try {
            subscription = await stripe.subscriptions.retrieve(invoiceSubscriptionId);
          } catch (err) {
            console.error(
              `Webhook: Failed to fetch subscription ${invoiceSubscriptionId} for paid invoice ${invoice.id}:`,
              err
            );
          }
        }

        const invoiceTier =
          tierFromMetadata(subscription?.metadata) ??
          tierFromMetadata(invoice.parent?.subscription_details?.metadata) ??
          (invoiceSubscriptionId ? "pro" : null);
        const invoiceStatus = subscription?.status ?? "active";
        const invoiceBillingCycle = billingCycleFromSubscription(subscription);
        const paidInvoiceProfileUpdates: Record<string, unknown> = {
          subscription_status: invoiceStatus,
          monthly_enrichment_count: 0,
        };

        if (invoiceSubscriptionId) {
          paidInvoiceProfileUpdates.stripe_subscription_id = invoiceSubscriptionId;
        }

        if (invoiceTier) {
          paidInvoiceProfileUpdates.tier = profileTierForSubscription(
            invoiceTier,
            invoiceStatus
          );
        }

        if (invoiceBillingCycle) {
          paidInvoiceProfileUpdates.billing_cycle = invoiceBillingCycle;
        }

        // Mark subscription as active on real payment (trial→active conversion, renewals)
        // Also reset the enrichment count cache (source of truth is user_contact_enrichments)
        await updateProfileByCustomerId(invoiceCustomerId, paidInvoiceProfileUpdates);
        console.log(
          `Webhook: invoice.paid — synced tier=${invoiceTier ?? "unchanged"}, subscription_status=${invoiceStatus}, reset monthly_enrichment_count for customer ${invoiceCustomerId}`
        );

        // Atomic claim: update status to "rewarded" and return the row only if it was "completed".
        // This prevents double-reward when two invoice.paid webhooks fire concurrently.
        const { data: referral } = await supabaseServer
          .from("referrals")
          .update({ status: "rewarded" })
          .eq("referred_stripe_customer_id", invoiceCustomerId)
          .eq("status", "completed")
          .select("id, referrer_user_id, referral_token")
          .maybeSingle();

        if (!referral) break; // Already claimed by another webhook or no match

        try {
          const { data: referrerProfile } = await supabaseServer
            .from("profiles")
            .select("stripe_subscription_id, subscription_status")
            .eq("user_id", referral.referrer_user_id)
            .maybeSingle();

          if (
            referrerProfile?.stripe_subscription_id &&
            referrerProfile.subscription_status === "active"
          ) {
            const couponId = process.env.STRIPE_REFERRAL_REFERRER_COUPON_ID;
            if (!couponId) throw new Error("STRIPE_REFERRAL_REFERRER_COUPON_ID not set");

            await stripe.subscriptions.update(
              referrerProfile.stripe_subscription_id,
              { discounts: [{ coupon: couponId }] }
            );
            // Status already "rewarded" — done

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
            // Referrer not active — revert to "completed" so the reward is retried
            // on the next invoice.paid event from the referred person
            await supabaseServer
              .from("referrals")
              .update({ status: "completed" })
              .eq("id", referral.id);
            console.warn(
              `Webhook: Referrer ${referral.referrer_user_id} has no active subscription — reverted to completed for retry`
            );
          }
        } catch (rewardErr) {
          // Revert on failure so future webhooks can retry
          await supabaseServer
            .from("referrals")
            .update({ status: "completed" })
            .eq("id", referral.id);
          console.error("Webhook: Referral reward error:", rewardErr);
        }
        break;
      }
      default:
        // Ignore other events
        break;
    }

    return NextResponse.json({ received: true });
  } catch (e) {
    const err = e as Error & { raw?: { code?: string; message?: string } };
    console.error("Stripe webhook handler error:", {
      message: err?.message,
      stripeCode: err?.raw?.code,
      stripeMessage: err?.raw?.message,
      stack: err?.stack,
    });
    Sentry.captureException(e, {
      tags: { route: "stripe/webhook" },
    });
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
