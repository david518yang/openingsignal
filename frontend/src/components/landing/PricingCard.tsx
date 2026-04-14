"use client";

import {
  Brain,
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

interface PricingCardProps {
  tier: "pro" | "team";
  isAnnual: boolean;
  seats?: number;
  isFeatured?: boolean;
  featuredLabel?: string;
  onSeatsChange?: (seats: number) => void;
  onCheckout: () => void;
  loading: boolean;
  isPaid?: boolean;
  userTier?: "basic" | "pro" | "team" | "trial" | "free" | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
  hasReferral?: boolean;
}

type Feature = {
  label: string;
  icon: LucideIcon;
};

type TierConfig = {
  name: string;
  kicker: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  /** Fixed annual total billed (Pro only) */
  annualBilledTotalUsd?: number;
  /** Display per-month when annual (can be a rounded number) */
  annualDisplayPerMonth?: number;
  perUser?: boolean;
  minSeats?: number;
  features: Feature[];
};

const tiers: Record<"pro" | "team", TierConfig> = {
  pro: {
    name: "Pro",
    kicker: "For solo operators",
    description:
      "Access to the latest developments in your area. Restaurants opening, permits, and filings in one place.",
    monthlyPrice: 50,
    annualPrice: 42,
    annualBilledTotalUsd: 500,
    annualDisplayPerMonth: 42,
    features: [
      { label: "Daily lead updates", icon: Sparkles },
      { label: "Weekly newsletter", icon: Mail },
      { label: "AI analysis", icon: Brain },
      { label: "10 contact enrichments/month", icon: Phone },
    ],
  },
  team: {
    name: "Team",
    kicker: "For teams",
    description:
      "Unlimited territories, priority support, & dedicated onboarding. Built for teams that scale",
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
  onSeatsChange,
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
  const showReferralPrice = hasReferral && !isTeam;
  const currentPrice = isAnnual
    ? (tierData.annualDisplayPerMonth ?? tierData.annualPrice)
    : tierData.monthlyPrice;
  const referralPrice = Math.round(currentPrice / 2);
  const totalPrice = isTeam ? currentPrice * seats : currentPrice;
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
    isPaid && tierMatchesProfile && hasActiveSubscription && !hasBillingMismatch;
  const isSwitchingBillingCycle =
    isPaid && tierMatchesProfile && hasActiveSubscription && hasBillingMismatch;
  const minSeats = tiers.team.minSeats ?? 1;

  const handleSeatsChange = (value: number) => {
    if (onSeatsChange) {
      onSeatsChange(Math.max(minSeats, value));
    }
  };

  const cardHighlightClass = isFeatured
    ? "border-emerald-500 bg-gradient-to-b from-emerald-50 via-white to-white shadow-xl shadow-emerald-100/80 ring-2 ring-emerald-200/80 md:scale-[1.04] md:-translate-y-3"
    : isTeam
      ? "border-emerald-400 bg-white shadow-lg ring-1 ring-emerald-200/60"
      : "border-slate-300 bg-white";

  return (
    <Card
      className={cn(
        "relative flex w-full flex-col rounded-xl md:rounded-2xl border p-3 md:p-4 shadow-sm transition",
        isFeatured && "md:px-5 md:pb-5 md:pt-7",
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
              className="rounded-full px-2.5 md:px-3 py-0.5 md:py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
            >
              {tierData.kicker}
            </Badge>
          )}
        </div>

        <div className="flex items-start justify-between gap-2 md:gap-3 md:min-h-[3.5rem]">
          <CardTitle className="text-lg md:text-[1.65rem] font-semibold text-slate-900 whitespace-nowrap leading-tight">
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
                <span className="text-3xl md:text-4xl font-bold text-slate-900">
                  ${showReferralPrice ? referralPrice : currentPrice}
                </span>
                <span className="text-xs md:text-sm font-medium text-slate-500">/mo</span>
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

      <CardContent className="mt-2.5 flex-1 px-0 pb-0 pt-0 md:mt-3">
        <div className="text-[10px] md:text-xs font-semibold uppercase tracking-wide text-slate-400">
          What&apos;s included
        </div>
        <ul className="mt-1.5 md:mt-3 grid grid-cols-2 gap-x-2 gap-y-1 md:grid-cols-1 md:gap-y-2.5">
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className="flex items-center gap-1.5 text-xs text-slate-600 md:gap-3 md:text-sm"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 md:h-8 md:w-8">
                  <Icon className="h-2.5 w-2.5 text-emerald-600 md:h-4 md:w-4" />
                </span>
                <span className="leading-tight">{feature.label}</span>
              </li>
            );
          })}
        </ul>
      </CardContent>

      <CardFooter className="mt-2.5 px-0 pb-0 pt-0 md:mt-5">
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
        ) : isTeam ? (
          <a
            href={calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-lg md:rounded-xl bg-emerald-600 py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50 w-full"
          >
            Talk to Sales
          </a>
        ) : !isLoggedIn ? (
          <a href="/sign-up" className="inline-flex items-center justify-center rounded-lg md:rounded-xl bg-emerald-600 py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50 w-full">
            {hasReferral && !isTeam ? "Select Plan" : "Start free month"}
          </a>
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
            {loading ? "..." : hasReferral && !isTeam ? "Get 50% Off" : "Start free month"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
