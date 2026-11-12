"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PricingTier = "pro" | "max" | "team";

interface PricingCardProps {
  tier: PricingTier;
  isAnnual: boolean;
  isFeatured?: boolean;
  featuredLabel?: string;
  loading: boolean;
  isPaid?: boolean;
  userTier?:
    | "basic"
    | "pro"
    | "max"
    | "team"
    | "trial"
    | "admin"
    | "free"
    | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  onManageSubscription?: () => void;
  /** Logged-in individual checkout instead of Calendly. */
  onCheckout?: () => void;
  /** When false, charge today instead of starting a trial. */
  offerTrial?: boolean;
  /** Stripe trial length for this card when offerTrial is true. */
  trialDays?: number;
}

type PlanDetail = {
  label: string;
  value: string;
  meter: number;
};

type TierConfig = {
  name: string;
  kicker: string;
  description: string;
  /** Team is quoted, not listed: it has no self-serve price to show. */
  monthlyPrice?: number;
  annualBilledTotalUsd?: number;
  annualDisplayPerMonth?: number;
  details: PlanDetail[];
  included: string[];
};

// Every CTA on this page routes here: the funnel is sales-led, so no card
// starts a self-serve checkout.
const calendlyUrl =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";

// Ordered cheapest to richest so a subscriber viewing another card gets
// "Upgrade to Max" vs "Switch to Pro" rather than a generic label.
const tierRank: Record<PricingTier, number> = { pro: 1, max: 2, team: 3 };

const tiers: Record<PricingTier, TierConfig> = {
  pro: {
    name: "Pro",
    kicker: "Core territory",
    description:
      "For one rep tracking pre-opening restaurant activity in a focused market.",
    monthlyPrice: 50,
    annualBilledTotalUsd: 500,
    annualDisplayPerMonth: 42,
    details: [
      { label: "ZIPs", value: "30", meter: 30 },
      { label: "Enrichments", value: "10 contacts", meter: 34 },
    ],
    included: [
      "Daily lead updates",
      "Permit, license, web, and social signals",
      "RestaurantMap access",
      "Weekly newsletters",
    ],
  },
  max: {
    name: "Max",
    kicker: "Most coverage",
    description:
      "For larger territories where speed, contacts, and custom workflows matter.",
    monthlyPrice: 199,
    annualBilledTotalUsd: 1999,
    annualDisplayPerMonth: 167,
    details: [
      { label: "ZIPs", value: "100", meter: 78 },
      { label: "Enrichments", value: "30 contacts", meter: 74 },
    ],
    included: [
      "Everything in Pro",
      "More market coverage",
      "More contact enrichment",
      "Custom AI lead workflows",
    ],
  },
  team: {
    name: "Team",
    kicker: "Team rollout",
    description:
      "For sales managers rolling OpeningSignal out across a rep team.",
    details: [
      { label: "ZIPs", value: "∞", meter: 100 },
      { label: "Enrichments", value: "∞ enrichments", meter: 100 },
    ],
    included: ["Everything in Max", "Team access"],
  },
};

export default function PricingCard({
  tier,
  isAnnual,
  loading,
  isPaid,
  userTier,
  currentBillingCycle,
  subscriptionStatus,
  onManageSubscription,
  onCheckout,
  offerTrial = true,
  trialDays,
  isFeatured = false,
}: PricingCardProps) {
  const tierData = tiers[tier];
  const isTeam = tier === "team";
  const currentPrice = isAnnual
    ? (tierData.annualDisplayPerMonth ?? tierData.monthlyPrice)
    : tierData.monthlyPrice;
  const annualTotal = tierData.annualBilledTotalUsd ?? 0;
  const normalizedStatus = subscriptionStatus?.toLowerCase() ?? null;
  const hasActiveSubscription =
    !normalizedStatus ||
    ["active", "trialing", "past_due"].includes(normalizedStatus);
  const isTrialing = normalizedStatus === "trialing";
  const desiredCycle = isAnnual ? "annual" : "monthly";
  const hasBillingMismatch =
    currentBillingCycle && currentBillingCycle !== desiredCycle;
  const tierMatchesProfile =
    userTier === tier || (tier === "pro" && userTier === "basic");
  const isCurrentPlan =
    isPaid &&
    tierMatchesProfile &&
    hasActiveSubscription &&
    !hasBillingMismatch;
  const isSwitchingBillingCycle =
    isPaid && tierMatchesProfile && hasActiveSubscription && hasBillingMismatch;

  // "basic" is the legacy name for Pro, so it ranks with it.
  const normalizedUserTier = userTier === "basic" ? "pro" : userTier;
  const currentRank =
    normalizedUserTier && normalizedUserTier in tierRank
      ? tierRank[normalizedUserTier as PricingTier]
      : null;
  const planChangeLabel =
    currentRank !== null && tierRank[tier] > currentRank
      ? `Upgrade to ${tierData.name}`
      : `Switch to ${tierData.name}`;

  const billedText = isAnnual
    ? `Billed $${annualTotal.toLocaleString()}/yr`
    : "Billed monthly";

  return (
    <section
      className={cn(
        "relative flex min-h-full flex-col border-b border-[#d8d0c3] bg-[#fffdf8] px-4 py-4 text-[#18211c] last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 lg:px-5",
        isFeatured && "bg-[#fbfff9]",
      )}
      aria-label={`${tierData.name} pricing`}
    >
      <div>
        <h2 className="text-[1.32rem] font-semibold leading-tight text-[#17211c]">
          {tierData.name}
        </h2>
        <p className="mt-1 min-h-[2.5rem] text-[0.78rem] leading-5 text-[#60675c]">
          {tierData.description}
        </p>
      </div>

      <div className="mt-3 border-t border-[#eee7dc] pt-3">
        {isTeam ? (
          <>
            <div className="flex items-end gap-1.5">
              <span className="text-[1.75rem] font-semibold leading-none tracking-normal text-[#17211c]">
                Custom pricing
              </span>
            </div>
            <p className="mt-1 text-xs font-medium leading-5 text-[#747b70]">
              Scoped to your team size and territory
            </p>
          </>
        ) : (
          <>
            <div className="flex items-end gap-1.5">
              <span className="text-[2.35rem] font-semibold leading-none tracking-normal text-[#17211c]">
                ${currentPrice}
              </span>
              <span className="pb-1.5 text-sm font-medium text-[#697267]">
                /mo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#747b70]">
              {billedText}
            </p>
            {onCheckout && offerTrial && trialDays ? (
              <p className="mt-0.5 text-xs font-medium text-[#2f8f58]">
                {trialDays >= 30
                  ? "First month free"
                  : `${trialDays}-day trial`}
              </p>
            ) : null}
          </>
        )}
      </div>

      <div className="mt-3 rounded-[0.7rem] border border-[#eee7dc] bg-[#fbf8f2] p-2.5">
        <ul className="space-y-2.5">
          {tierData.details.map((detail) => (
            <li
              key={detail.label}
              className="text-[0.76rem] leading-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[#424a43]">
                  {detail.label}
                </span>
                <span className="text-right font-semibold text-[#747b70]">
                  {detail.value.startsWith("∞") ? (
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className="text-sm leading-none">∞</span>
                      {detail.value.length > 1 ? (
                        <span>{detail.value.slice(1).trim()}</span>
                      ) : null}
                    </span>
                  ) : (
                    detail.value
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-[#e3ddd2]">
                <div
                  className="h-full rounded-full bg-[#2f8f58]"
                  style={{ width: `${detail.meter}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3">
        <ul className="space-y-1.5">
          {tierData.included.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2 text-[0.8rem] leading-5 text-[#424a43]"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2f8f58]" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-4">
        {isCurrentPlan ? (
          // Inert on purpose: billing changes live in Settings, so the card
          // just reports where the account stands.
          <Button
            type="button"
            disabled
            className="w-full cursor-default rounded-[0.7rem] border border-[#cdddcf] bg-[#f3fbf3] py-2 text-sm font-semibold text-[#315748] disabled:pointer-events-none disabled:opacity-100"
          >
            <Check className="h-4 w-4 text-[#2f8f58]" />
            {isTrialing ? "Active trial" : "Current plan"}
          </Button>
        ) : isSwitchingBillingCycle ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading ? "..." : `Switch to ${isAnnual ? "annual" : "monthly"}`}
          </Button>
        ) : isTeam ? (
          <Button
            asChild
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href={calendlyUrl} target="_blank" rel="noopener noreferrer">
              Talk to Sales
              <ArrowUpRight className="h-4 w-4 text-[#67d391]" />
            </a>
          </Button>
        ) : isPaid ? (
          // Subscribers change tier through the billing portal; there is no
          // self-serve checkout to send them to.
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            variant="outline"
            className="w-full rounded-[0.7rem] border-[#d8d0c3] bg-white py-2 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
          >
            {loading ? "..." : planChangeLabel}
          </Button>
        ) : onCheckout ? (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading
              ? "..."
              : offerTrial
                ? `Start ${tierData.name} trial`
                : `Subscribe to ${tierData.name}`}
          </Button>
        ) : (
          <Button
            asChild
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href={calendlyUrl} target="_blank" rel="noopener noreferrer">
              Book a demo
              <ArrowUpRight className="h-4 w-4 text-[#67d391]" />
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
