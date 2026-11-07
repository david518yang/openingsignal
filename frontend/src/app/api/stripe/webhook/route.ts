import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { tierFromMetadata, tierFromSubscription } from "@/lib/stripe-plan";
import Mixpanel from "mixpanel";
import { trackServerEvent } from "@/lib/mixpanel-server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { notifyCheckoutCompleted } from "@/lib/openclaw-notifications";
import {
  buildCheckoutSessionSnapshot,
  upsertPendingCheckout,
} from "@/lib/stripe-checkout-sync";
import {
  claimReferrerReward,
  clearReferrerRewardClaim,
  markReferralActiveSubscription,
  markReferralFreeTrial,
} from "@/lib/referral-server";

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

// protect_transferred_billing raises this on purpose; retrying cannot succeed.
function isMigratedBillingError(error: { message?: string } | null | undefined) {
  return Boolean(error?.message?.includes("Billing belongs to a migrated account"));
}

// A downgrade must come from the customer's current subscription. Skip it when
// the profile already points at another subscription, or when Stripe still
// lists another live subscription for the customer.
async function isStaleSubscriptionEvent(
  stripe: Stripe,
  customerId: string,
  subscriptionId: string
) {
  const { data, error } = await createServiceRoleClient()
    .from("profiles")
    .select("stripe_subscription_id")
    .eq("stripe_customer_id", customerId);
  if (error) throw error;
  if ((data ?? []).some((row) => row.stripe_subscription_id && row.stripe_subscription_id !== subscriptionId)) {
    return true;
  }
  const live = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  return live.data.some((other) => other.id !== subscriptionId && hasActiveSubscriptionStatus(other.status));
}

function subscriptionIdFromInvoice(invoice: Stripe.Invoice) {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (typeof subscription === "string") return subscription;
  return subscription?.id ?? null;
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

  if (isMigratedBillingError(error)) {
    console.warn(`Webhook: skipped billing for migrated customer ${customerId}`);
    return;
  }
  if (error) {
    console.error("Webhook: Error updating profile by customer:", error);
    throw error;
  }
}

async function linkOwnerProfileToTeam(
  ownerId: string,
  teamId: string,
  customerId: string,
  subscriptionId: string
) {
  const supabaseServer = createServiceRoleClient();
  const { error } = await supabaseServer
    .from("profiles")
    .update({
      team_id: teamId,
      tier: "team",
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      subscription_cancel_at: null,
    })
    .eq("user_id", ownerId);
  if (isMigratedBillingError(error)) {
    console.warn(`Webhook: skipped team billing for migrated account ${ownerId}`);
    return;
  }
  if (error) throw error;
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
      .select("id")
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
    .select("id")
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
            .select("id")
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
        let tier = tierFromMetadata(session.metadata) || "pro";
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
        let userId = session.metadata?.supabase_user_id || session.client_reference_id;
        // Checkout metadata predates an account transfer. Follow current billing ownership.
        if (customerId) {
          const owner = await supabaseServer.from("profiles").select("user_id")
            .eq("stripe_customer_id", customerId).limit(2);
          if (owner.error) throw owner.error;
          if (owner.data?.length === 1) userId = owner.data[0].user_id;
        }

        console.log(`Webhook: checkout.session.completed - userId=${userId}, customerId=${customerId}, tier=${tier}`);

        let subscription: Stripe.Subscription | null = null;
        if (subscriptionId) {
          subscription = await stripe.subscriptions.retrieve(subscriptionId);
          tier = tierFromSubscription(subscription) ?? tier;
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

        if (
          customerId &&
          subscriptionId &&
          !isActiveSubscription &&
          (await isStaleSubscriptionEvent(stripe, customerId, subscriptionId))
        ) {
          console.log(`Webhook: skipped stale checkout downgrade for ${subscriptionId}`);
          break;
        }

        if (customerId && userId) {
          // First try to update existing profile
          const profileUpdates: Record<string, unknown> = {
            tier: profileTier,
            stripe_customer_id: customerId,
            subscription_status: subscriptionStatus,
            billing_cycle: isActiveSubscription ? billingCycle : null,
            stripe_subscription_id: subscriptionId,
            trial_end_at: trialEndAt,
            ...(isActiveSubscription ? { subscription_cancel_at: null } : {}),
          };
          const { data: updateData, error: updateError } = await supabaseServer
            .from("profiles")
            .update(profileUpdates)
            .eq("user_id", userId)
            .select("user_id");

          if (isMigratedBillingError(updateError)) {
            console.warn(`Webhook: skipped checkout for migrated account ${userId}`);
            break;
          }
          if (updateError) {
            console.error("Webhook: Error updating profile:", updateError);
            throw updateError;
          }

          // If no rows updated, try insert
          if (!updateData || updateData.length === 0) {
            const { error: insertError } = await supabaseServer
              .from("profiles")
              .insert({ user_id: userId, ...profileUpdates });

            if (isMigratedBillingError(insertError)) {
              console.warn(`Webhook: skipped checkout for migrated account ${userId}`);
              break;
            }
            if (insertError) {
              console.error("Webhook: Error inserting profile:", insertError);
              throw insertError;
            }
            console.log(`Webhook: Inserted new profile with tier=${tier} for ${userId}`);
          } else {
            console.log(`Webhook: Updated existing profile to tier=${tier} for ${userId}`);
          }

          // Track Subscription Created server-side
          if (mixpanelServer) {
            await trackServerEvent(mixpanelServer, "Subscription Created", {
              $insert_id: `stripe:${event.id}:subscription_created`,
              time: event.created,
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

          // Referral: trial started for attributed user (benefit remains referrer-only).
          const referralToken = session.metadata?.referral_token;
          if (customerId) {
            try {
              const referral = await markReferralFreeTrial(supabaseServer, {
                token: referralToken,
                userId,
                stripeCustomerId: customerId,
                subscriptionId,
              });

              if (referral) {
                console.log(
                  `Webhook: Referral ${referral.referral_token} marked free_trial`
                );
                if (mixpanelServer && userId) {
                  await trackServerEvent(mixpanelServer, "Referral Free Trial Started", {
                    distinct_id: userId,
                    referral_token: referral.referral_token,
                  });
                }
              }
            } catch (refErr) {
              console.error("Webhook: Referral free trial update error:", refErr);
            }
          }

          // Create team for team tier subscriptions
          if (tier === "team" && subscriptionId && customerId) {
            const team = await upsertTeamForOwner(
              userId,
              subscriptionId,
              customerId,
              seatCount ?? 5
            );
            if (!team) throw new Error(`Team activation failed for ${subscriptionId}`);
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
            ...(isActiveSubscription ? { subscription_cancel_at: null } : {}),
          });

          if (mixpanelServer) {
            const { data: profile } = await supabaseServer
              .from("profiles")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();
            if (profile?.user_id) {
              await trackServerEvent(mixpanelServer, "Subscription Created", {
              $insert_id: `stripe:${event.id}:subscription_created`,
              time: event.created,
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
        // Read current state so a delayed event cannot replay an earlier plan.
        const sub = await stripe.subscriptions.retrieve(
          (event.data.object as Stripe.Subscription).id
        );
        const tier = tierFromSubscription(sub);
        if (!tier) throw new Error(`Cannot resolve plan for subscription ${sub.id}`);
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

          if (!isActiveSubscription && (await isStaleSubscriptionEvent(stripe, customerId, sub.id))) {
            console.log(`Webhook: skipped stale downgrade for ${sub.id}`);
            break;
          }

          await updateProfileByCustomerId(customerId, {
            tier: profileTierForSubscription(tier, sub.status),
            billing_cycle: isActiveSubscription ? billingCycle : null,
            subscription_status: sub.status,
            stripe_subscription_id: sub.id,
            trial_end_at: trialEndAt,
            ...(isActiveSubscription ? { subscription_cancel_at: null } : {}),
          });

          // Track Subscription Updated server-side
          if (mixpanelServer && event.type === "customer.subscription.updated") {
            const { data: profile } = await supabaseServer
              .from("profiles")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();
            if (profile?.user_id) {
              await trackServerEvent(mixpanelServer, "Subscription Updated", {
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
        const tier = tierFromSubscription(sub);
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;

        if (tier === "team") {
          // Members lose team access only. Their own plan columns stay; the
          // owner is downgraded below through the customer id.
          const { data: team } = await supabaseServer
            .from("teams")
            .select("id")
            .eq("stripe_subscription_id", sub.id)
            .single();

          if (team) {
            const { error } = await supabaseServer
              .from("profiles")
              .update({ team_id: null })
              .eq("team_id", team.id);
            if (error) throw error;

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
              await trackServerEvent(mixpanelServer, "Subscription Canceled", {
                distinct_id: profile.user_id,
                plan_tier: tier,
                billing_cycle: billingCycle,
              });
            }
          }

          if (await isStaleSubscriptionEvent(stripe, customerId, sub.id)) {
            console.log(`Webhook: skipped stale cancellation for ${sub.id}`);
            break;
          }

          await updateProfileByCustomerId(customerId, {
            tier: "free",
            billing_cycle: null,
            subscription_status: "canceled",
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
          subscription = await stripe.subscriptions.retrieve(invoiceSubscriptionId);
        }

        const invoiceTier = subscription ? tierFromSubscription(subscription) : null;
        if (subscription && !invoiceTier) {
          throw new Error(`Cannot resolve plan for subscription ${subscription.id}`);
        }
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

        if (hasActiveSubscriptionStatus(invoiceStatus)) {
          paidInvoiceProfileUpdates.subscription_cancel_at = null;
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

        // When the referred user's free trial ends and they pay, mark active and
        // apply one month of 50% off to the referrer's next invoice.
        const referral = await markReferralActiveSubscription(
          supabaseServer,
          invoiceCustomerId
        );

        if (!referral || referral.referrer_rewarded_at) break;

        try {
          const { data: referrerProfile } = await supabaseServer
            .from("profiles")
            .select("stripe_subscription_id, subscription_status")
            .eq("user_id", referral.referrer_user_id)
            .maybeSingle();

          if (
            !referrerProfile?.stripe_subscription_id ||
            referrerProfile.subscription_status !== "active"
          ) {
            console.warn(
              `Webhook: Referrer ${referral.referrer_user_id} has no active subscription — reward deferred`
            );
            break;
          }

          const couponId = process.env.STRIPE_REFERRAL_REFERRER_COUPON_ID;
          if (!couponId) {
            throw new Error("STRIPE_REFERRAL_REFERRER_COUPON_ID not set");
          }

          // Atomically claim before applying coupon to avoid double-discount.
          const claimed = await claimReferrerReward(
            supabaseServer,
            referral.id,
            referrerProfile.stripe_subscription_id
          );
          if (!claimed) break;

          try {
            await stripe.subscriptions.update(
              referrerProfile.stripe_subscription_id,
              { discounts: [{ coupon: couponId }] }
            );
          } catch (couponErr) {
            await clearReferrerRewardClaim(supabaseServer, referral.id);
            throw couponErr;
          }

          console.log(
            `Webhook: Referral ${referral.referral_token} active_subscription — 50% referrer coupon applied to ${referral.referrer_user_id}`
          );

          if (mixpanelServer) {
            await trackServerEvent(mixpanelServer, "Referral Rewarded", {
              distinct_id: referral.referrer_user_id,
              referral_token: referral.referral_token,
              referred_customer_id: invoiceCustomerId,
            });
          }
        } catch (rewardErr) {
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
