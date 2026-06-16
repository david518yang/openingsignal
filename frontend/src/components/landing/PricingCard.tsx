"use client";

import {
  BrainCircuit,
  Check,
  Globe,
  Layers,
  LucideIcon,
  Mail,
  Minus,
  Phone,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
  userTier?: "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
  hasReferral?: boolean;
}

type Capability = {
  label: string;
  value: string;
  meter: number;
};

type TierConfig = {
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  annualBilledTotalUsd?: number;
  annualDisplayPerMonth?: number;
  perUser?: boolean;
  minSeats?: number;
  requiresSales?: boolean;
  features: Feature[];
};

const tiers: Record<PricingTier, TierConfig> = {
  pro: {
    name: "Pro",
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
    description:
      "Expand ZIP coverage across more markets with more contact credits and custom AI workflows.",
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
    description:
      "Give your sales team Max access with unlimited ZIPs and contact enrichments.",
    monthlyPrice: 45,
    annualPrice: 38,
    annualBilledTotalUsd: 450,
    annualDisplayPerMonth: 38,
    perUser: true,
    minSeats: 5,
    requiresSales: true,
    features: [
      { label: "Everything in Max", icon: Layers },
      { label: "Unlimited ZIP coverage", icon: Globe },
      { label: "Unlimited contact enrichments", icon: Phone },
      { label: "Multi-seat team access", icon: Users },
    ],
  },
};

function CapabilityMeter({ capability }: { capability: Capability }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[0.78rem] font-medium text-[#424a43]">
          {capability.label}
        </span>
        <span className="text-right text-[0.72rem] font-semibold text-[#747b70]">
          {capability.value}
        </span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-[#e3ddd2]">
        <div
          className="h-full rounded-full bg-[#18211c]"
          style={{ width: `${capability.meter}%` }}
        />
      </div>
    </li>
  );
}

export default function PricingCard({
  tier,
  isAnnual,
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
  const requiresSales = tierData.requiresSales || isTeam;
  const showReferralPrice = hasReferral && tier === "pro";
  const currentPrice = isAnnual
    ? (tierData.annualDisplayPerMonth ?? tierData.annualPrice)
    : tierData.monthlyPrice;
  const referralPrice = Math.round(currentPrice / 2);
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
  const isUpgradeFromProToMax =
    isPaid &&
    hasActiveSubscription &&
    tier === "max" &&
    (userTier === "pro" || userTier === "basic");
  const displayedPrice = showReferralPrice ? referralPrice : currentPrice;
  const priceSuffix = "/mo";
  const actionLabel =
    loading
      ? "..."
      : hasReferral && !isTeam
        ? "Get 50% off"
        : `Try ${tierData.name} free`;

  const priceBlock = isTeam ? null : (
    <div className="mb-5 flex items-baseline gap-2 text-slate-950">
      {showReferralPrice && (
        <span className="text-xl font-medium text-slate-400 line-through">
          ${currentPrice}
        </span>
      )}
      <span className="text-2xl font-medium">${displayedPrice}</span>
      <span className="text-base text-slate-950">{priceSuffix}</span>
    </div>
  );

  return (
    <section
      className={cn(
        "flex h-full min-h-[29rem] w-full flex-col rounded-lg border border-slate-200 bg-white p-7 shadow-none md:min-h-[29rem] md:p-7",
        isFeatured && "md:-translate-y-1"
      )}
      aria-label={`${tierData.name} pricing`}
    >
      <CardHeader className="px-0 pb-0 pt-0">
        <div className="flex items-start justify-between gap-4">
          <CardTitle className="text-2xl font-medium tracking-tight text-slate-950 md:text-[1.7rem]">
            {tierData.name}
          </CardTitle>
          {isTeam && tierData.minSeats ? (
            <span className="mt-1 text-xs font-medium text-slate-400">
              Min. {tierData.minSeats} seats
            </span>
          ) : null}
        </div>
        <p className="mt-5 min-h-[5rem] text-[1.02rem] leading-8 text-slate-950 md:text-[1.06rem]">
          {tierData.description}
        </p>
      </CardHeader>

      <CardContent className="mt-7 px-0 pb-0 pt-0">
        <ul className="space-y-3.5">
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className="grid grid-cols-[1.25rem_1fr] gap-4 text-[0.98rem] leading-7 text-slate-950"
              >
                <Icon className="mt-1 h-4 w-4 stroke-[1.85] text-slate-500" />
                <span>{feature.label}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <CardFooter
        className={cn(
          "flex flex-col items-start px-0 pb-0 pt-0",
          isTeam ? "mt-auto" : "mt-5"
        )}
      >
        {isCurrentPlan ? (
          <>
            {priceBlock}
            <div className="flex w-full items-center gap-2">
              <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-slate-100 py-3 text-sm font-medium text-slate-700">
                <Check className="h-3.5 w-3.5 md:h-4 md:w-4" />
                Current Plan
              </div>
              <Button
                type="button"
                onClick={onManageSubscription}
                disabled={loading}
                variant="outline"
                className="flex-1 rounded-full border-0 bg-slate-100 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
              >
                {loading ? "..." : "Manage"}
              </Button>
            </div>
          </>
        ) : isSwitchingBillingCycle ? (
          <>
            {priceBlock}
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              className="h-auto rounded-full bg-slate-100 px-7 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              {loading ? "..." : `Switch to ${isAnnual ? "Annual" : "Monthly"}`}
            </Button>
          </>
        ) : requiresSales ? (
          <>
            {priceBlock}
            <Button
              asChild
              className="h-auto rounded-full bg-slate-100 px-7 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              <a href={calendlyUrl} target="_blank" rel="noopener noreferrer">
                Talk to sales
              </a>
            </Button>
          </>
        ) : !isLoggedIn ? (
          <>
            {priceBlock}
            <Button
              asChild
              className="h-auto rounded-full bg-slate-100 px-7 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50"
            >
              <a href="/sign-up">{actionLabel}</a>
            </Button>
          </>
        ) : isPaid ? (
          <>
            {priceBlock}
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              variant="outline"
              className="h-auto rounded-full border-0 bg-slate-100 px-7 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              {loading
                ? "..."
                : isUpgradeFromProToMax
                  ? "Upgrade plan"
                  : "Manage Subscription"}
            </Button>
          </>
        ) : (
          <>
            {priceBlock}
            <Button
              type="button"
              onClick={onCheckout}
              disabled={loading}
              className="h-auto rounded-full bg-slate-100 px-7 py-3 text-sm font-medium text-slate-950 shadow-none transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50"
            >
              {actionLabel}
            </Button>
          </>
        )}

        <p className="mt-3 flex items-start gap-1.5 text-[0.72rem] leading-5 text-[#747b70]">
          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Current subscribers keep their plan price if public pricing changes.
          </span>
        </p>
      </div>
    </section>
  );
}
