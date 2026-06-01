"use client";

import {
  BrainCircuit,
  Check,
  Globe,
  Headset,
  Layers,
  Mail,
  Phone,
  Plug,
  Sparkles,
  LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PricingTier = "pro" | "max" | "team";

interface PricingCardProps {
  tier: PricingTier;
  isAnnual: boolean;
  seats?: number;
  isFeatured?: boolean;
  onCheckout?: () => void;
  loading: boolean;
  isPaid?: boolean;
  userTier?: "basic" | "pro" | "max" | "team" | "trial" | "free" | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
  hasReferral?: boolean;
}

type Feature = {
  label: string;
  icon?: LucideIcon;
};

type TierConfig = {
  name: string;
  kicker: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  /** Fixed annual total billed. */
  annualBilledTotalUsd?: number;
  /** Display per-month when annual (can be a rounded number) */
  annualDisplayPerMonth?: number;
  perUser?: boolean;
  minSeats?: number;
  requiresSales?: boolean;
  features: Feature[];
};

const tiers: Record<PricingTier, TierConfig> = {
  pro: {
    name: "Pro",
    kicker: "Core coverage",
    description:
      "Track restaurant openings, permits, filings, and weekly lead movement across your core territory.",
    monthlyPrice: 50,
    annualPrice: 42,
    annualBilledTotalUsd: 500,
    annualDisplayPerMonth: 42,
    features: [
      { label: "Daily lead updates", icon: Sparkles },
      { label: "30 ZIP codes", icon: Globe },
      { label: "10 contact enrichments", icon: Phone },
      { label: "Weekly newsletters", icon: Mail },
    ],
  },
  max: {
    name: "Max",
    kicker: "Expanded coverage",
    description:
      "Expand coverage across larger markets with more ZIPs, contact credits, and custom AI workflows.",
    monthlyPrice: 100,
    annualPrice: 80,
    annualBilledTotalUsd: 960,
    annualDisplayPerMonth: 80,
    features: [
      { label: "Everything in Pro", icon: Layers },
      { label: "100 ZIP codes", icon: Globe },
      { label: "30 contact enrichments", icon: Phone },
      { label: "Custom AI workflows", icon: BrainCircuit },
    ],
  },
  team: {
    name: "Team",
    kicker: "Shared coverage",
    description:
      "Coordinate territory coverage, onboarding, and priority support for teams working across many markets.",
    // $45/seat/mo · $450/seat/yr (same 2-months-free discount as Pro).
    // Min 5 seats is enforced server-side in create-checkout-session.
    monthlyPrice: 45,
    annualPrice: 38, // displayed per-seat per-month when billed annually
    annualBilledTotalUsd: 450, // per-seat annual bill
    annualDisplayPerMonth: 38,
    perUser: true,
    minSeats: 5,
    features: [
      { label: "Everything in Pro", icon: Layers },
      { label: "Unlimited territories", icon: Globe },
      { label: "Priority support", icon: Headset },
      { label: "Dedicated onboarding", icon: Plug },
    ],
  },
};

export default function PricingCard({
  tier,
  isAnnual,
  seats = 5,
  onCheckout,
  loading,
  isPaid,
  userTier,
  currentBillingCycle,
  subscriptionStatus,
  isLoggedIn,
  onManageSubscription,
  calendlyUrl = "https://calendly.com/matt-openingsignal/openingsignal-demo-remote",
  hasReferral,
  isFeatured = false,
}: PricingCardProps) {
  const tierData = tiers[tier];
  const isTeam = tier === "team";
  const isMax = tier === "max";
  const requiresSales = tierData.requiresSales || isTeam;
  const showReferralPrice = hasReferral && tier === "pro";
  const currentPrice = isAnnual
    ? (tierData.annualDisplayPerMonth ?? tierData.annualPrice)
    : tierData.monthlyPrice;
  const referralPrice = Math.round(currentPrice / 2);
  // Prefer the exact annual bill (annualBilledTotalUsd) over
  // annualPrice * 12 so rounding of the displayed per-month figure
  // doesn't inflate the quoted annual total.
  const annualPerSeat =
    tierData.annualBilledTotalUsd ?? tierData.annualPrice * 12;
  const annualTotal = isTeam ? annualPerSeat * seats : annualPerSeat;
  const normalizedStatus = subscriptionStatus?.toLowerCase() ?? null;
  const hasActiveSubscription =
    !normalizedStatus ||
    ["active", "trialing", "past_due"].includes(normalizedStatus);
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
  const cardHighlightClass = isFeatured
    ? "border-slate-950 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.10)] ring-1 ring-slate-950 md:-translate-y-1"
    : isTeam
      ? "border-slate-200 bg-white/85"
      : "border-slate-200 bg-white/85";

  return (
    <Card
      className={cn(
        "relative flex h-full w-full flex-col rounded-lg border p-4 shadow-none transition-colors md:p-5",
        isFeatured && "md:px-6 md:pb-6",
        cardHighlightClass
      )}
    >
      <CardHeader className="px-0 pb-0 pt-0">
        <div className="mb-4 flex min-h-6 items-center justify-between gap-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
            {tierData.kicker}
          </span>
          {isFeatured ? (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          ) : null}
        </div>

        <div className="min-h-[7.25rem]">
          <CardTitle
            className="text-xl font-semibold leading-tight tracking-tight text-slate-950 md:text-2xl"
          >
            {tierData.name}
          </CardTitle>
          {!isTeam && (
            <div className="mt-4">
              <div className="flex items-baseline gap-2">
                {showReferralPrice && (
                  <span className="text-2xl font-semibold text-slate-400 line-through">
                    ${currentPrice}
                  </span>
                )}
                <span className="text-4xl font-semibold tracking-[-0.02em] text-slate-950 md:text-5xl">
                  ${showReferralPrice ? referralPrice : currentPrice}
                </span>
                <span className="text-sm font-medium text-slate-500">/mo</span>
              </div>
              {showReferralPrice ? (
                <div className="mt-1 text-xs font-medium text-emerald-700">
                  First month only, then ${currentPrice}/mo
                </div>
              ) : (
                <div className="mt-1 text-xs text-slate-500">
                  {isAnnual
                    ? `Billed $${annualTotal.toLocaleString()}/yr`
                    : "Billed monthly"}
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-5 min-h-[3rem] border-t border-slate-200 pt-4 text-sm leading-6 text-slate-600">
          {tierData.description}
        </p>
      </CardHeader>

      <CardContent className="mt-5 px-0 pb-0 pt-0">
        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
          What&apos;s included
        </div>
        <ul className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className="flex items-center gap-3 py-2.5 text-sm text-slate-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center text-slate-400">
                  {Icon ? (
                    <Icon className="h-3.5 w-3.5" />
                  ) : null}
                </span>
                <span className="leading-tight">{feature.label}</span>
              </li>
            );
          })}
        </ul>
      </CardContent>

      <CardFooter className="mt-auto px-0 pb-0 pt-5">
        {isCurrentPlan ? (
          <div className="flex w-full items-center gap-2">
            <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5 md:h-4 md:w-4" />
              Current Plan
            </div>
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              variant="outline"
              className="flex-1 rounded-md border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 shadow-none transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              {loading ? "..." : "Manage"}
            </Button>
          </div>
        ) : isSwitchingBillingCycle ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            className="w-full rounded-md bg-slate-950 py-2.5 text-center text-sm font-semibold text-white shadow-none transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:opacity-50"
          >
            {loading ? "..." : `Switch to ${isAnnual ? "Annual" : "Monthly"}`}
          </Button>
        ) : requiresSales ? (
          <Button
            asChild
            className={cn(
              "inline-flex h-auto w-full items-center justify-center rounded-md py-2.5 text-center text-sm font-semibold text-white shadow-none transition focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50",
              isMax
                ? "bg-slate-950 hover:bg-slate-800 focus-visible:ring-slate-500/40"
                : "bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/40"
            )}
          >
            <a href={calendlyUrl} target="_blank" rel="noopener noreferrer">
              Talk to Sales
            </a>
          </Button>
        ) : !isLoggedIn ? (
          <Button
            asChild
            className={cn(
              "h-auto w-full rounded-md py-2.5 text-center text-sm font-semibold shadow-none transition",
              isFeatured
                ? "bg-slate-950 text-white hover:bg-slate-800"
                : "bg-white text-slate-950 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
            )}
          >
            <a href="/sign-up">
              {hasReferral && !isTeam ? "Select Plan" : "Start free month"}
            </a>
          </Button>
        ) : isPaid ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            variant="outline"
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 text-center text-sm font-semibold text-slate-700 shadow-none transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
          >
            {loading ? "..." : "Manage Subscription"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className={cn(
              "w-full rounded-md py-2.5 text-center text-sm font-semibold shadow-none transition focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50",
              isFeatured
                ? "bg-slate-950 text-white hover:bg-slate-800 focus-visible:ring-slate-500/40"
                : "bg-white text-slate-950 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus-visible:ring-slate-300/50"
            )}
          >
            {loading
              ? "..."
              : hasReferral && !isTeam
                ? "Get 50% Off"
                : "Start free month"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
