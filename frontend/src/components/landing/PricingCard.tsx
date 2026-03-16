"use client";

import {
  Check,
  Download,
  Filter,
  Globe,
  Headset,
  Layers,
  MapPin,
  Plug,
  Sparkles,
  LucideIcon,
} from "lucide-react";

interface PricingCardProps {
  tier: "basic" | "pro" | "team";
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
  perUser?: boolean;
  minSeats?: number;
  features: Feature[];
};

const tiers: Record<"basic" | "pro" | "team", TierConfig> = {
  basic: {
    name: "Basic",
    kicker: "Getting started",
    description: "Great for reps exploring new territories\nGet started today",
    monthlyPrice: 59,
    annualPrice: 49,
    features: [
      { label: "Daily lead updates", icon: Sparkles },
      { label: "Up to 10 zip codes", icon: MapPin },
      { label: "Basic filtering", icon: Filter },
      { label: "Export data", icon: Download },
    ],
  },
  pro: {
    name: "Pro",
    kicker: "For solo operators",
    description:
      "Perfect for reps covering a larger territory\nMore zip codes, better filtering",
    monthlyPrice: 99,
    annualPrice: 79,
    features: [
      { label: "Daily lead updates", icon: Sparkles },
      { label: "Up to 30 zip codes", icon: MapPin },
      { label: "Advanced filtering", icon: Filter },
      { label: "Export data", icon: Download },
    ],
  },
  team: {
    name: "Team",
    kicker: "For teams",
    description:
      "Unlimited territories, priority support, & dedicated onboarding. Built for teams that scale",
    monthlyPrice: 89,
    annualPrice: 64,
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
  const currentPrice = isAnnual ? tierData.annualPrice : tierData.monthlyPrice;
  const referralPrice = Math.round(currentPrice / 2);
  const totalPrice = isTeam ? currentPrice * seats : currentPrice;
  const annualTotal = tierData.annualPrice * 12 * (isTeam ? seats : 1);
  const normalizedStatus = subscriptionStatus?.toLowerCase() ?? null;
  const hasActiveSubscription =
    !normalizedStatus ||
    ["active", "trialing", "past_due"].includes(normalizedStatus);
  const desiredCycle = isAnnual ? "annual" : "monthly";
  const hasBillingMismatch =
    currentBillingCycle && currentBillingCycle !== desiredCycle;
  const isCurrentPlan =
    isPaid && userTier === tier && hasActiveSubscription && !hasBillingMismatch;
  const isSwitchingBillingCycle =
    isPaid && userTier === tier && hasActiveSubscription && hasBillingMismatch;
  // Check if this is an upgrade scenario (basic user viewing pro card)
  const isUpgradeScenario = isPaid && userTier === "basic" && tier === "pro" && hasActiveSubscription;
  // Check if this is viewing a lower tier (pro user viewing basic card)
  const isLowerTierScenario = isPaid && userTier === "pro" && tier === "basic" && hasActiveSubscription;
  const minSeats = tiers.team.minSeats ?? 1;
  const primaryButton =
    "inline-flex items-center justify-center rounded-lg md:rounded-xl bg-emerald-600 py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50";
  const secondaryButton =
    "inline-flex items-center justify-center rounded-lg md:rounded-xl border border-slate-300 bg-white py-1.5 md:py-2.5 text-center text-xs md:text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50";
  const tertiaryButton =
    "inline-flex items-center justify-center rounded-lg md:rounded-xl border border-slate-200 bg-white/90 py-2 md:py-2.5 text-center text-xs md:text-sm font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-white hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/40";

  const handleSeatsChange = (value: number) => {
    if (onSeatsChange) {
      onSeatsChange(Math.max(minSeats, value));
    }
  };

  const cardHighlightClass = isFeatured
    ? "border-emerald-500 bg-gradient-to-b from-emerald-50/60 to-white shadow-lg shadow-emerald-100/70 ring-2 ring-emerald-200/70 md:scale-[1.02] md:-translate-y-1"
    : isTeam
      ? "border-emerald-400 bg-white shadow-lg ring-1 ring-emerald-200/60"
      : "border-slate-300 bg-white";

  return (
    <div
      className={`relative w-full rounded-xl md:rounded-2xl border p-3 md:p-5 shadow-sm transition flex flex-col ${cardHighlightClass}`}
    >
      {isFeatured ? (
        <span className="absolute -top-3 left-3 md:left-6 rounded-full bg-emerald-600 px-2.5 md:px-3 py-1 text-xs font-semibold text-white shadow-sm">
          {featuredLabel ?? "Best for individual operators"}
        </span>
      ) : isTeam ? (
          <span className="absolute -top-3 left-3 md:left-6 rounded-full bg-emerald-600 px-2.5 md:px-3 py-1 text-xs font-semibold text-white shadow-sm">
            Best value
          </span>
      ) : null}

      {/* Header section - fixed height for alignment on desktop */}
      <div className="md:h-[120px]">
        {/* Kicker badge */}
        <div className="mb-1 md:mb-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 md:px-3 py-0.5 md:py-1 text-xs font-semibold ${
              isTeam
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {tierData.kicker}
          </span>
        </div>

        {/* Plan name and price row */}
        <div className="flex items-start justify-between gap-2 md:gap-3">
          {/* Plan name - with description on mobile only */}
          <div className="min-w-0">
            <h3 className="text-lg md:text-[1.65rem] font-semibold text-slate-900 whitespace-nowrap leading-tight">
              {tierData.name} Plan
            </h3>
            {/* Description on mobile - directly under plan name */}
            <p className="md:hidden mt-0.5 text-[11px] text-slate-500 line-clamp-1">
              {tierData.description}
            </p>
          </div>

          {/* Price section */}
          <div className="text-right shrink-0">
            <div className="flex items-baseline justify-end gap-1.5">
              {showReferralPrice && (
                <span className="text-lg md:text-xl font-semibold text-slate-400 line-through">
                  ${currentPrice}
                </span>
              )}
              <span className="text-2xl md:text-3xl font-bold text-slate-900">
                ${showReferralPrice ? referralPrice : currentPrice}
              </span>
              <span className="text-xs md:text-sm font-medium text-slate-500">
                {isTeam ? "/user/mo" : "/mo"}
              </span>
            </div>
            {isTeam ? (
              <div className="mt-0.5 whitespace-nowrap text-[11px] md:text-xs text-slate-500">
                <span className="inline-flex items-center gap-0.5 text-xs md:text-[13px] font-semibold text-slate-700">
                  {seats}
                  <span className="flex flex-col leading-none text-[6px] md:text-[7px] text-slate-400">
                    <button
                      onClick={() => handleSeatsChange(seats + 1)}
                      className="h-2 w-2"
                      aria-label="Increase seats"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => handleSeatsChange(seats - 1)}
                      disabled={seats <= minSeats}
                      className="h-2 w-2 disabled:opacity-40"
                      aria-label="Decrease seats"
                    >
                      ▼
                    </button>
                  </span>
                </span>
                <span className="ml-0.5">seats,</span>
                <span className="ml-1">
                  {isAnnual
                    ? `$${annualTotal.toLocaleString()}/yr`
                    : `$${totalPrice.toLocaleString()}/mo`}
                </span>
              </div>
            ) : showReferralPrice ? (
              <div className="mt-0.5 text-[11px] md:text-xs text-emerald-600 font-medium">
                First month only, then ${currentPrice}/mo
              </div>
            ) : (
              <div className="mt-0.5 text-[11px] md:text-xs text-slate-500">
                {isAnnual
                  ? `Billed $${annualTotal.toLocaleString()}/yr`
                  : "Billed monthly"}
              </div>
            )}
          </div>
        </div>

        {/* Description on desktop - below the row */}
        <p className="hidden md:block mt-2 text-sm text-slate-500">
          {tierData.description}
        </p>
      </div>

      <div className="mt-2.5 md:mt-8 flex-1">
        <div className="text-[10px] md:text-xs font-semibold uppercase tracking-wide text-slate-400">
          What&apos;s included
        </div>
        {/* Mobile: 2x2 grid, Desktop: vertical list */}
        <ul className="mt-1.5 md:mt-3 grid grid-cols-2 gap-x-2 gap-y-1 md:grid-cols-1 md:gap-y-2.5">
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className="flex items-center gap-1.5 md:gap-3 text-xs md:text-sm text-slate-600"
              >
                <span className="flex h-5 w-5 md:h-8 md:w-8 items-center justify-center rounded-full bg-emerald-50 shrink-0">
                  <Icon className="h-2.5 w-2.5 md:h-4 md:w-4 text-emerald-600" />
                </span>
                <span className="leading-tight">{feature.label}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-2.5 md:mt-5">
        {isCurrentPlan ? (
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg md:rounded-xl border border-emerald-200 bg-emerald-50 py-2 md:py-2.5 text-xs md:text-sm font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5 md:h-4 md:w-4" />
              Current Plan
            </div>
            <button
              onClick={onManageSubscription}
              disabled={loading}
              className={`flex-1 ${secondaryButton}`}
            >
              {loading ? "..." : "Manage"}
            </button>
          </div>
        ) : isSwitchingBillingCycle ? (
          <button
            onClick={onManageSubscription}
            disabled={loading}
            className={`w-full ${primaryButton}`}
          >
            {loading ? "..." : `Switch to ${isAnnual ? "Annual" : "Monthly"}`}
          </button>
        ) : isUpgradeScenario ? (
          <button
            onClick={onCheckout}
            disabled={loading}
            className={`w-full ${primaryButton}`}
          >
            {loading ? "..." : "Upgrade to Pro"}
          </button>
        ) : isLowerTierScenario ? (
          <div className="h-[44px]" />
        ) : isTeam ? (
          <a
            href={calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full ${primaryButton}`}
          >
            Talk to Sales
          </a>
        ) : !isLoggedIn ? (
          <a href="/sign-up" className={`w-full ${primaryButton}`}>
            {hasReferral && !isTeam ? "Select Plan" : "Start Free Trial"}
          </a>
        ) : isPaid ? (
          <button
            onClick={onManageSubscription}
            disabled={loading}
            className={`w-full ${secondaryButton}`}
          >
            {loading ? "..." : "Manage Subscription"}
          </button>
        ) : (
          <button
            onClick={onCheckout}
            disabled={loading}
            className={`w-full ${primaryButton}`}
          >
            {loading ? "..." : hasReferral && !isTeam ? "Get 50% Off" : "Start Free Trial"}
          </button>
        )}
      </div>
    </div>
  );
}
