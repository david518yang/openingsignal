"use client";

import { Check } from "lucide-react";

interface PricingCardProps {
  tier: "pro" | "team";
  isAnnual: boolean;
  seats?: number;
  onSeatsChange?: (seats: number) => void;
  onCheckout: () => void;
  loading: boolean;
  isPaid?: boolean;
  userTier?: "pro" | "team" | "trial" | null;
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
}

const tiers = {
  pro: {
    name: "Pro",
    monthlyPrice: 99,
    annualPrice: 79,
    features: [
      "Daily leads",
      "Up to 25 zip codes",
      "Advanced filters",
      "Export data",
    ],
  },
  team: {
    name: "Team",
    monthlyPrice: 89,
    annualPrice: 64,
    perUser: true,
    minSeats: 5,
    features: [
      "Everything in Pro",
      "Unlimited territories",
      "Priority support",
      "CRM integration",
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
  isLoggedIn,
  onManageSubscription,
  calendlyUrl = "https://calendly.com/matt-openingsignal",
}: PricingCardProps) {
  const tierData = tiers[tier];
  const currentPrice = isAnnual ? tierData.annualPrice : tierData.monthlyPrice;
  const isTeam = tier === "team";
  const totalPrice = isTeam ? currentPrice * seats : currentPrice;
  const isCurrentPlan = isPaid && userTier === tier;

  const handleSeatsChange = (value: number) => {
    if (onSeatsChange) {
      onSeatsChange(Math.max(tiers.team.minSeats, value));
    }
  };

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-6 w-full flex flex-col">
      {isTeam && (
        <span className="absolute -top-3 left-5 bg-emerald-500 text-white text-xs font-semibold px-3 py-1 rounded-full">
          Popular
        </span>
      )}

      {isTeam ? (
        <>
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="text-xl font-semibold text-slate-900">
              {tierData.name}
            </h3>
            <div className="text-right">
              <span className="text-3xl font-bold text-slate-900">
                ${currentPrice}
              </span>
              <span className="text-slate-500 text-base">/user/mo</span>
            </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-base text-slate-600">Seats:</span>
              <span className="font-semibold text-base">{seats}</span>
              <div className="flex flex-col">
                <button
                  onClick={() => handleSeatsChange(seats + 1)}
                  className="w-5 h-4 flex items-center justify-center text-slate-500 hover:text-slate-700 text-xs leading-none"
                >
                  ▲
                </button>
                <button
                  onClick={() => handleSeatsChange(seats - 1)}
                  disabled={seats <= tiers.team.minSeats}
                  className="w-5 h-4 flex items-center justify-center text-slate-500 hover:text-slate-700 disabled:opacity-40 text-xs leading-none"
                >
                  ▼
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-3xl font-bold text-slate-900">
                ${totalPrice}
              </span>
              <span className="text-slate-500 text-base">/mo</span>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="text-xl font-semibold text-slate-900">
              {tierData.name}
            </h3>
            <div className="text-right">
              <span className="text-3xl font-bold text-slate-900">
                ${currentPrice}
              </span>
              <span className="text-slate-500 text-base">/mo</span>
            </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-base text-slate-500">For individuals</span>
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col justify-end mb-5">
        <ul className="space-y-2">
          {tierData.features.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-2.5 text-base text-slate-600"
            >
              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto">
        {isCurrentPlan ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-sm text-emerald-600 font-medium whitespace-nowrap">
              <Check className="w-4 h-4" />
              Current Plan
            </div>
            <button
              onClick={onManageSubscription}
              disabled={loading}
              className="flex-1 rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "..." : "Manage"}
            </button>
          </div>
        ) : isTeam ? (
          <div className="flex items-center gap-2">
            {/* Team tier: show both checkout and sales buttons side by side */}
            {!isLoggedIn ? (
              <a
                href="/sign-up"
                className="flex-1 rounded-lg py-2.5 text-center text-sm font-semibold transition bg-emerald-500 text-white hover:bg-emerald-600 whitespace-nowrap"
              >
                Start Team Trial
              </a>
            ) : isPaid ? (
              <button
                onClick={onManageSubscription}
                disabled={loading}
                className="flex-1 rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                {loading ? "..." : "Manage"}
              </button>
            ) : (
              <button
                onClick={onCheckout}
                disabled={loading}
                className="flex-1 rounded-lg py-2.5 text-center text-sm font-semibold transition disabled:opacity-50 bg-emerald-500 text-white hover:bg-emerald-600 whitespace-nowrap"
              >
                {loading ? "..." : "Start Team Trial"}
              </button>
            )}
            <a
              href={calendlyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 rounded-lg py-2.5 text-center text-sm font-medium transition border border-slate-300 text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              Talk to Sales
            </a>
          </div>
        ) : !isLoggedIn ? (
          <a
            href="/sign-up"
            className="block w-full rounded-lg py-2.5 text-center text-sm font-semibold transition bg-emerald-500 text-white hover:bg-emerald-600"
          >
            Start Free Trial
          </a>
        ) : isPaid ? (
          <button
            onClick={onManageSubscription}
            disabled={loading}
            className="block w-full rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "..." : "Manage Subscription"}
          </button>
        ) : (
          <button
            onClick={onCheckout}
            disabled={loading}
            className="block w-full rounded-lg py-2.5 text-center text-sm font-semibold transition disabled:opacity-50 bg-emerald-500 text-white hover:bg-emerald-600"
          >
            {loading ? "..." : "Start Free Trial"}
          </button>
        )}
      </div>
    </div>
  );
}
