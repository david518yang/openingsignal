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
  userTier?: "pro" | "team" | null;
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
    <div className="relative rounded-xl border border-slate-200 bg-white p-4 w-full flex flex-col">
      {isTeam && (
        <span className="absolute -top-2.5 left-4 bg-emerald-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
          Popular
        </span>
      )}

      {isTeam ? (
        <>
          <div className="flex items-baseline justify-between mb-1">
            <h3 className="text-base font-semibold text-slate-900">
              {tierData.name}
            </h3>
            <div className="text-right">
              <span className="text-2xl font-bold text-slate-900">
                ${currentPrice}
              </span>
              <span className="text-slate-500 text-sm">/user/mo</span>
            </div>
          </div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-slate-600">Seats:</span>
              <span className="font-semibold text-sm">{seats}</span>
              <div className="flex flex-col">
                <button
                  onClick={() => handleSeatsChange(seats + 1)}
                  className="w-4 h-3 flex items-center justify-center text-slate-500 hover:text-slate-700 text-[10px] leading-none"
                >
                  ▲
                </button>
                <button
                  onClick={() => handleSeatsChange(seats - 1)}
                  disabled={seats <= tiers.team.minSeats}
                  className="w-4 h-3 flex items-center justify-center text-slate-500 hover:text-slate-700 disabled:opacity-40 text-[10px] leading-none"
                >
                  ▼
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold text-slate-900">
                ${totalPrice}
              </span>
              <span className="text-slate-500 text-sm">/mo</span>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-baseline justify-between mb-1">
            <h3 className="text-base font-semibold text-slate-900">
              {tierData.name}
            </h3>
            <div className="text-right">
              <span className="text-2xl font-bold text-slate-900">
                ${currentPrice}
              </span>
              <span className="text-slate-500 text-sm">/mo</span>
            </div>
          </div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-slate-500">For individuals</span>
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col justify-end mb-4">
        <ul className="space-y-1.5">
          {tierData.features.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-2 text-sm text-slate-600"
            >
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto">
        {!isLoggedIn ? (
          <a
            href="/sign-up"
            className="block w-full rounded-lg py-2 text-center text-sm font-semibold transition bg-emerald-500 text-white hover:bg-emerald-600"
          >
            Get Started
          </a>
        ) : isCurrentPlan ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-sm text-emerald-600 font-medium">
              <Check className="w-4 h-4" />
              Current Plan
            </div>
            <button
              onClick={onManageSubscription}
              disabled={loading}
              className="flex-1 rounded-lg border border-slate-300 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "..." : "Manage"}
            </button>
          </div>
        ) : isPaid && userTier === "pro" && isTeam ? (
          <a
            href={calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-lg py-2 text-center text-sm font-semibold transition bg-emerald-500 text-white hover:bg-emerald-600"
          >
            Talk to Sales
          </a>
        ) : isPaid ? (
          <button
            onClick={onManageSubscription}
            disabled={loading}
            className="block w-full rounded-lg border border-slate-300 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "..." : "Manage"}
          </button>
        ) : (
          <button
            onClick={onCheckout}
            disabled={loading}
            className="block w-full rounded-lg py-2 text-center text-sm font-semibold transition disabled:opacity-50 bg-emerald-500 text-white hover:bg-emerald-600"
          >
            {loading ? "..." : "Get Started"}
          </button>
        )}
      </div>
    </div>
  );
}
