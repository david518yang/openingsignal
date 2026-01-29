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
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
}

const tiers = {
  pro: {
    name: "Pro",
    monthlyPrice: 99,
    annualPrice: 79,
    features: ["Daily leads", "10 territories", "Advanced filters", "Export data"],
  },
  team: {
    name: "Team",
    monthlyPrice: 89,
    annualPrice: 64,
    perUser: true,
    minSeats: 8,
    features: ["Everything in Pro", "Unlimited territories", "Team analytics", "Priority support"],
  },
};

export default function PricingCard({
  tier,
  isAnnual,
  seats = 8,
  onSeatsChange,
  onCheckout,
  loading,
  isPaid,
  isLoggedIn,
  onManageSubscription,
}: PricingCardProps) {
  const tierData = tiers[tier];
  const currentPrice = isAnnual ? tierData.annualPrice : tierData.monthlyPrice;
  const isTeam = tier === "team";
  const totalPrice = isTeam ? currentPrice * seats : currentPrice;

  const handleSeatsChange = (value: number) => {
    if (onSeatsChange) {
      onSeatsChange(Math.max(tiers.team.minSeats, value));
    }
  };

  return (
    <div
      className={`relative rounded-xl border bg-white ${
        isTeam
          ? "border-emerald-300 ring-2 ring-emerald-500/20"
          : "border-slate-200"
      } p-4 w-full`}
    >
      {isTeam && (
        <span className="absolute -top-2.5 left-4 bg-emerald-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
          Popular
        </span>
      )}

      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-base font-semibold text-slate-900">{tierData.name}</h3>
        <div className="text-right">
          <span className="text-2xl font-bold text-slate-900">${currentPrice}</span>
          <span className="text-slate-500 text-sm">{isTeam && "/user"}/mo</span>
        </div>
      </div>

      {isTeam && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-slate-50 rounded-lg">
          <span className="text-xs text-slate-600">Seats:</span>
          <button
            onClick={() => handleSeatsChange(seats - 1)}
            disabled={seats <= tiers.team.minSeats}
            className="w-6 h-6 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40 text-sm"
          >
            -
          </button>
          <span className="w-8 text-center font-semibold text-sm">{seats}</span>
          <button
            onClick={() => handleSeatsChange(seats + 1)}
            className="w-6 h-6 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 text-sm"
          >
            +
          </button>
          <span className="text-xs text-slate-500 ml-auto">${totalPrice}/mo total</span>
        </div>
      )}

      <ul className="space-y-1.5 mb-4">
        {tierData.features.map((feature) => (
          <li key={feature} className="flex items-center gap-2 text-sm text-slate-600">
            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            {feature}
          </li>
        ))}
      </ul>

      {!isLoggedIn ? (
        <a
          href="/sign-up"
          className={`block w-full rounded-lg py-2 text-center text-sm font-semibold transition ${
            isTeam
              ? "bg-emerald-500 text-white hover:bg-emerald-600"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          Get Started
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
          className={`block w-full rounded-lg py-2 text-center text-sm font-semibold transition disabled:opacity-50 ${
            isTeam
              ? "bg-emerald-500 text-white hover:bg-emerald-600"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {loading ? "..." : "Get Started"}
        </button>
      )}
    </div>
  );
}
