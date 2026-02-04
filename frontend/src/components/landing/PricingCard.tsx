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
  tier: "pro" | "team";
  isAnnual: boolean;
  seats?: number;
  onSeatsChange?: (seats: number) => void;
  onCheckout: () => void;
  loading: boolean;
  isPaid?: boolean;
  userTier?: "pro" | "team" | "trial" | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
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

const tiers: Record<"pro" | "team", TierConfig> = {
  pro: {
    name: "Pro",
    kicker: "For solo operators",
    description: "Perfect for sales reps that want fresh, actionable leads.",
    monthlyPrice: 99,
    annualPrice: 79,
    features: [
      { label: "Daily lead updates", icon: Sparkles },
      { label: "Up to 25 zip codes", icon: MapPin },
      { label: "Advanced filtering", icon: Filter },
      { label: "Export data", icon: Download },
    ],
  },
  team: {
    name: "Team",
    kicker: "Best value",
    description:
      "For sales teams covering cities or multiple territories. Minimum 5 seats",
    monthlyPrice: 89,
    annualPrice: 64,
    perUser: true,
    minSeats: 5,
    features: [
      { label: "Everything in Pro", icon: Layers },
      { label: "Unlimited territories", icon: Globe },
      { label: "Priority support", icon: Headset },
      { label: "CRM integration", icon: Plug },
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
  calendlyUrl = "https://calendly.com/matt-openingsignal",
}: PricingCardProps) {
  const tierData = tiers[tier];
  const currentPrice = isAnnual ? tierData.annualPrice : tierData.monthlyPrice;
  const isTeam = tier === "team";
  const totalPrice = isTeam ? currentPrice * seats : currentPrice;
  const annualTotal = tierData.annualPrice * 12 * (isTeam ? seats : 1);
  const normalizedStatus = subscriptionStatus?.toLowerCase() ?? null;
  const hasActiveSubscription =
    !normalizedStatus || ["active", "trialing", "past_due"].includes(normalizedStatus);
  const desiredCycle = isAnnual ? "annual" : "monthly";
  const hasBillingMismatch =
    currentBillingCycle && currentBillingCycle !== desiredCycle;
  const isCurrentPlan =
    isPaid && userTier === tier && hasActiveSubscription && !hasBillingMismatch;
  const isSwitchingBillingCycle =
    isPaid && userTier === tier && hasActiveSubscription && hasBillingMismatch;
  const minSeats = tiers.team.minSeats ?? 1;
  const primaryButton =
    "inline-flex items-center justify-center rounded-xl bg-emerald-600 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50";
  const secondaryButton =
    "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white py-2.5 text-center text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/50 disabled:opacity-50";
  const tertiaryButton =
    "inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/90 py-2.5 text-center text-sm font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-white hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/40";

  const handleSeatsChange = (value: number) => {
    if (onSeatsChange) {
      onSeatsChange(Math.max(minSeats, value));
    }
  };

  return (
    <div
      className={`relative w-full rounded-2xl border bg-white p-5 shadow-sm transition flex flex-col ${
        isTeam
          ? "border-emerald-400 shadow-lg ring-1 ring-emerald-200/60"
          : "border-slate-300"
      }`}
    >
      {isTeam && (
        <span className="absolute -top-3 left-6 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
          Best value
        </span>
      )}

      <div className="min-h-[138px]">
        {isTeam ? (
          <>
            <div className="mb-1.5">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                For teams
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl font-semibold text-slate-900">
                  {tierData.name} Plan
                </h3>
                <p className="mt-1 max-w-[260px] text-sm text-slate-500">
                  {tierData.description}
                </p>
              </div>
              <div className="min-w-[170px] text-right">
                <div className="text-3xl font-bold text-slate-900">
                  ${currentPrice}
                  <span className="ml-1 text-base font-medium text-slate-500">
                    /user/mo
                  </span>
                </div>
                <div className="min-h-[16px] w-full text-right text-xs text-slate-500 whitespace-nowrap">
                  <span className="mr-1">For</span>
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-700">
                    {seats}
                    <span className="flex flex-col leading-none text-[9px] text-slate-400">
                      <button
                        onClick={() => handleSeatsChange(seats + 1)}
                        className="h-3 w-3"
                        aria-label="Increase seats"
                      >
                        ▲
                      </button>
                      <button
                        onClick={() => handleSeatsChange(seats - 1)}
                        disabled={seats <= minSeats}
                        className="h-3 w-3 disabled:opacity-40"
                        aria-label="Decrease seats"
                      >
                        ▼
                      </button>
                    </span>
                  </span>
                  <span className="ml-1">seats,</span>
                  <span className="ml-1">
                    {isAnnual
                      ? `billed $${annualTotal.toLocaleString()}/yr`
                      : `billed $${totalPrice.toLocaleString()}/mo`}
                  </span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mb-1.5">
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {tierData.kicker}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl font-semibold text-slate-900">
                  {tierData.name} Plan
                </h3>
                <p className="mt-1 max-w-[260px] text-sm text-slate-500">
                  {tierData.description}
                </p>
              </div>
              <div className="min-w-[170px] text-right">
                <div className="text-3xl font-bold text-slate-900">
                  ${currentPrice}
                  <span className="ml-1 text-base font-medium text-slate-500">
                    /mo
                  </span>
                </div>
                <div className="min-h-[16px] w-full text-right text-xs text-slate-500">
                  {isAnnual
                    ? `Billed $${annualTotal.toLocaleString()}/yr`
                    : "Billed monthly"}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="mt-1 flex-1">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          What's included
        </div>
        <ul className="mt-3 space-y-2.5">
          {tierData.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.label}
                className="flex items-center gap-3 text-sm text-slate-600"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50">
                  <Icon className="h-4 w-4 text-emerald-600" />
                </span>
                {feature.label}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-5">
        {isCurrentPlan ? (
          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <Check className="h-4 w-4" />
              Current Plan
            </div>
            <button
              onClick={onManageSubscription}
              disabled={loading}
              className={`h-8 px-3 text-xs ${secondaryButton}`}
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
            {loading
              ? "..."
              : `Switch to ${isAnnual ? "Annual" : "Monthly"}`}
          </button>
        ) : isTeam ? (
          <div className="flex items-center gap-2">
            {/* Team tier: show both checkout and sales buttons side by side */}
            {!isLoggedIn ? (
              <a
                href="/sign-up"
                className={`flex-1 whitespace-nowrap ${primaryButton}`}
              >
                Start Team Trial
              </a>
            ) : isPaid && userTier === "team" ? (
              <button
                onClick={onManageSubscription}
                disabled={loading}
                className={`flex-1 whitespace-nowrap ${secondaryButton}`}
              >
                {loading ? "..." : "Manage"}
              </button>
            ) : (
              <button
                onClick={onCheckout}
                disabled={loading}
                className={`flex-1 whitespace-nowrap ${primaryButton}`}
              >
                {loading ? "..." : "Start Team Trial"}
              </button>
            )}
            <a
              href={calendlyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-1 whitespace-nowrap ${tertiaryButton}`}
            >
              Talk to Sales
            </a>
          </div>
        ) : !isLoggedIn ? (
          <a href="/sign-up" className={`w-full ${primaryButton}`}>
            Start Free Trial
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
            {loading ? "..." : "Start Free Trial"}
          </button>
        )}
      </div>
    </div>
  );
}
