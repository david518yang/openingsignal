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
import { Badge } from "@/components/ui/badge";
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
  featuredLabel?: string;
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
    kicker: "For solo operators",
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
    kicker: "For larger territories",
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
    kicker: "For teams",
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
  featuredLabel,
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
    ? "border-emerald-500 bg-gradient-to-b from-emerald-50 via-white to-white shadow-xl shadow-emerald-200/70 ring-2 ring-emerald-300/70 md:-translate-y-2"
    : isTeam
      ? "border-slate-300 bg-white shadow-sm"
      : "border-slate-300 bg-white";

  return (
    <Card
      className={cn(
        "relative flex w-full flex-col rounded-xl md:rounded-2xl border p-3 md:p-4 shadow-sm transition",
        isMax && "md:px-5 md:pb-5 md:pt-7",
        cardHighlightClass
      )}
    >
      {isFeatured ? (
        <Badge className="absolute -top-3 left-3 md:left-6 bg-emerald-600 px-2.5 md:px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-emerald-600">
          {featuredLabel ?? "Best for individual operators"}
        </Badge>
      ) : null}

      <CardHeader className="px-0 pt-0 pb-0">
        <div className="mb-0.5 md:mb-1 min-h-[1.625rem]">
          {isTeam && (
            <Badge
              variant="secondary"
              className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 md:px-3 md:py-1"
            >
              {tierData.kicker}
            </Badge>
          )}
        </div>

        <div className="flex items-start justify-between gap-2 md:gap-3 md:min-h-[3.5rem]">
          <CardTitle
            className="whitespace-nowrap text-lg font-semibold leading-tight text-slate-900 md:text-[1.65rem]"
          >
            {tierData.name} Plan
          </CardTitle>
          {!isTeam && (
            <div className="shrink-0 text-right flex flex-col items-end">
              <div className="flex items-baseline justify-end gap-1.5">
                {showReferralPrice && (
                  <span className="text-xl md:text-2xl font-semibold text-slate-400 line-through">
                    ${currentPrice}
                  </span>
                )}
                <span className="text-3xl font-bold text-slate-900 md:text-4xl">
                  ${showReferralPrice ? referralPrice : currentPrice}
                </span>
                <span className="text-xs md:text-sm font-medium text-slate-500">
                  /mo
                </span>
              </div>
              {showReferralPrice ? (
                <div className="text-[11px] md:text-xs text-emerald-600 font-medium">
                  First month only, then ${currentPrice}/mo
                </div>
              ) : (
                <div className="text-[11px] md:text-xs text-slate-500">
                  {isAnnual
                    ? `Billed $${annualTotal.toLocaleString()}/yr`
                    : "Billed monthly"}
                </div>
              )}
            </div>
          )}
        </div>

        <p className="md:hidden mt-0.5 text-[11px] text-slate-500 line-clamp-1">
          {tierData.description}
        </p>

        <p className="hidden md:block mt-2 text-sm leading-snug text-slate-500">
          {tierData.description}
        </p>
      </CardHeader>

      <CardContent className={cn("mt-2.5 px-0 pb-0 pt-0 md:mt-3", isMax && "md:mt-4")}>
        <div className="text-[10px] md:text-xs font-semibold uppercase tracking-wide text-slate-400">
          What&apos;s included
        </div>
        <ul className={cn("mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 md:mt-3 md:grid-cols-1 md:gap-y-2.5", isMax && "md:gap-y-3")}>
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className={cn(
                  "flex items-center gap-1.5 text-xs text-slate-600 md:gap-3 md:text-sm",
                  isMax && "md:text-sm"
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 md:h-8 md:w-8",
                    isMax && "bg-emerald-100 md:h-8 md:w-8"
                  )}
                >
                  {Icon ? (
                    <Icon className="h-2.5 w-2.5 text-emerald-600 md:h-4 md:w-4" />
                  ) : null}
                </span>
                <span className="leading-tight">{feature.label}</span>
              </li>
            );
          })}
        </ul>
      </CardContent>

      <CardFooter className={cn("mt-3 px-0 pb-0 pt-0 md:mt-5", isMax && "md:mt-6")}>
        {isCurrentPlan ? (
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg md:rounded-xl border border-emerald-200 bg-emerald-50 py-2 md:py-2.5 text-xs md:text-sm font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5 md:h-4 md:w-4" />
              Current Plan
            </div>
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              variant="outline"
              className="flex-1 rounded-lg md:rounded-xl border border-slate-300 bg-white py-1.5 md:py-2.5 text-xs md:text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              {loading ? "..." : "Manage"}
            </Button>
          </div>
        ) : isSwitchingBillingCycle ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            className="w-full rounded-lg md:rounded-xl bg-emerald-600 py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
          >
            {loading ? "..." : `Switch to ${isAnnual ? "Annual" : "Monthly"}`}
          </Button>
        ) : requiresSales ? (
          <Button
            asChild
            className={cn(
              "inline-flex h-auto w-full items-center justify-center rounded-lg py-1.5 text-center text-xs font-semibold text-white shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 md:rounded-xl md:py-2.5 md:text-sm",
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
            className="h-auto w-full rounded-lg bg-emerald-600 py-1.5 text-center text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 hover:shadow-md md:rounded-xl md:py-2.5 md:text-sm"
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
            className="w-full rounded-lg md:rounded-xl border border-slate-300 bg-white py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
          >
            {loading ? "..." : "Manage Subscription"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className="w-full rounded-lg md:rounded-xl bg-emerald-600 py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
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
