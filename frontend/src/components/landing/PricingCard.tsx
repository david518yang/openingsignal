"use client";

import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  Check,
  Headset,
  Layers,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PricingTier = "pro" | "max" | "team";

interface PricingCardProps {
  tier: PricingTier;
  isAnnual: boolean;
  seats?: number;
  onSeatsChange?: (seats: number) => void;
  zones?: number;
  onZonesChange?: (zones: number) => void;
  isFeatured?: boolean;
  featuredLabel?: string;
  onCheckout?: () => void;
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
  isLoggedIn: boolean;
  onManageSubscription?: () => void;
  calendlyUrl?: string;
  hasReferral?: boolean;
}

type Capability = {
  label: string;
  value: string;
  /** 0–100 fill percentage for the meter bar */
  meter: number;
  icon?: LucideIcon;
};

type TierConfig = {
  name: string;
  kicker: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  annualBilledTotalUsd?: number;
  annualDisplayPerMonth?: number;
  perUser?: boolean;
  minSeats?: number;
  capabilities: Capability[];
  included: string[];
};

const tiers: Record<PricingTier, TierConfig> = {
  pro: {
    name: "Pro",
    kicker: "Core territory",
    description:
      "For one rep tracking pre-opening restaurant activity in a focused market.",
    monthlyPrice: 50,
    annualPrice: 42,
    annualBilledTotalUsd: 500,
    annualDisplayPerMonth: 42,
    capabilities: [
      { label: "Territory coverage", value: "30 ZIP codes", meter: 30 },
      { label: "Contact credits", value: "10 enrichments", meter: 32 },
      { label: "Workflow depth", value: "Weekly lead digest", meter: 38 },
      { label: "Support", value: "Standard support", meter: 35 },
    ],
    included: [
      "Daily pre-opening lead updates",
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
    monthlyPrice: 100,
    annualPrice: 80,
    annualBilledTotalUsd: 960,
    annualDisplayPerMonth: 80,
    capabilities: [
      { label: "Territory coverage", value: "100 ZIP codes", meter: 72 },
      { label: "Contact credits", value: "30 enrichments", meter: 68 },
      { label: "Workflow depth", value: "Custom AI workflows", meter: 78 },
      { label: "Support", value: "Priority support", meter: 70 },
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
      "For sales teams coordinating territory coverage, onboarding, and account ownership.",
    monthlyPrice: 45,
    annualPrice: 38,
    annualBilledTotalUsd: 450,
    annualDisplayPerMonth: 38,
    perUser: true,
    minSeats: 5,
    capabilities: [
      { label: "Territory coverage", value: "Unlimited territories", meter: 100 },
      { label: "Contact credits", value: "Team setup", meter: 86 },
      { label: "Workflow depth", value: "Shared team access", meter: 88 },
      { label: "Support", value: "Dedicated onboarding", meter: 100 },
    ],
    included: [
      "Everything in Pro",
      "Team access",
      "Unlimited territories",
      "Dedicated onboarding",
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

function Stepper({
  label,
  icon: Icon,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  icon: LucideIcon;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange?: (value: number) => void;
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  const set = (n: number) => onChange?.(clamp(n));
  const btn =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d8d0c3] bg-white text-[#353c35] transition-colors hover:bg-[#fbf8f2] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="rounded-[0.8rem] border border-[#eee7dc] bg-[#fbf8f2] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-normal text-[#747b70]">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          className={btn}
          onClick={() => set(value - 1)}
          disabled={value <= min || !onChange}
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="text-center">
          <span className="text-lg font-semibold leading-none text-[#17211c]">
            {value}
            {value >= max ? "+" : ""}
          </span>
          <span className="ml-1 text-xs font-medium text-[#697267]">{suffix}</span>
        </div>
        <button
          type="button"
          className={btn}
          onClick={() => set(value + 1)}
          disabled={value >= max || !onChange}
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function PricingCard({
  tier,
  isAnnual,
  seats = 5,
  onSeatsChange,
  zones = 5,
  onZonesChange,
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
  const showReferralPrice = hasReferral && tier === "pro";
  const currentPrice = isAnnual
    ? (tierData.annualDisplayPerMonth ?? tierData.annualPrice)
    : tierData.monthlyPrice;
  const referralPrice = Math.round(currentPrice / 2);
  const annualPerSeat =
    tierData.annualBilledTotalUsd ?? tierData.annualPrice * 12;
  const annualTotal = isTeam ? annualPerSeat * seats : annualPerSeat;
  const monthlyTeamTotal = tierData.monthlyPrice * seats;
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

  const billedText = isTeam
    ? isAnnual
      ? `Billed $${annualTotal.toLocaleString()}/yr for ${seats} seats`
      : `Starts at $${monthlyTeamTotal.toLocaleString()}/mo for ${seats} seats`
    : isAnnual
      ? `Billed $${annualTotal.toLocaleString()}/yr`
      : "Billed monthly";

  return (
    <section
      className={cn(
        "relative flex min-h-full flex-col border-b border-[#d8d0c3] bg-[#fffdf8] px-4 py-5 text-[#18211c] last:border-b-0 md:border-b-0 md:border-r md:px-5 md:py-6 md:last:border-r-0 lg:px-6",
        isFeatured && "bg-[#fbfff9]",
      )}
      aria-label={`${tierData.name} pricing`}
    >
      {isFeatured ? (
        <Badge className="mb-3 w-fit rounded-full bg-[#17211c] px-2.5 py-1 text-[0.68rem] font-semibold text-white hover:bg-[#17211c]">
          {featuredLabel ?? tierData.kicker}
        </Badge>
      ) : (
        <div className="mb-3 inline-flex h-[1.625rem] w-fit items-center rounded-full border border-[#e2d9cc] px-2.5 text-[0.68rem] font-semibold text-[#697267]">
          {tierData.kicker}
        </div>
      )}

      <div>
        <h2 className="text-[1.45rem] font-semibold leading-tight text-[#17211c]">
          {tierData.name}
        </h2>
        <p className="mt-2 min-h-[3.2rem] text-sm leading-6 text-[#60675c]">
          {tierData.description}
        </p>
      </div>

      <div className="mt-5 border-t border-[#eee7dc] pt-5">
        {isTeam ? (
          <>
            <div className="flex items-end gap-1.5">
              <span className="text-[2.1rem] font-semibold leading-none tracking-normal text-[#17211c]">
                Contact sales
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#747b70]">
              Custom pricing for your team size and coverage
            </p>
            <div className="mt-4 grid gap-2.5">
              <Stepper
                label="People"
                icon={Users}
                value={seats}
                min={tierData.minSeats ?? 1}
                max={100}
                suffix={seats === 1 ? "person" : "people"}
                onChange={onSeatsChange}
              />
              <Stepper
                label="Territory zones"
                icon={MapPin}
                value={zones}
                min={1}
                max={100}
                suffix={zones === 1 ? "zone" : "zones"}
                onChange={onZonesChange}
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-end gap-1.5">
              {showReferralPrice ? (
                <span className="pb-1 text-xl font-semibold text-[#9a968b] line-through">
                  ${currentPrice}
                </span>
              ) : null}
              <span className="text-[2.55rem] font-semibold leading-none tracking-normal text-[#17211c]">
                ${showReferralPrice ? referralPrice : currentPrice}
              </span>
              <span className="pb-1.5 text-sm font-medium text-[#697267]">
                /mo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#747b70]">
              {showReferralPrice
                ? `First month only, then $${currentPrice}/mo`
                : billedText}
            </p>
          </>
        )}
      </div>

      <div className="mt-5 rounded-[0.8rem] border border-[#eee7dc] bg-[#fbf8f2] p-3">
        <div className="mb-3 flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-normal text-[#747b70]">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          Capability scale
        </div>
        <ul className="space-y-3">
          {tierData.capabilities.map((capability) => (
            <CapabilityMeter
              key={capability.label}
              capability={capability}
            />
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <div className="mb-3 flex items-center gap-2 text-[0.72rem] font-semibold uppercase tracking-normal text-[#747b70]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Included
        </div>
        <ul className="space-y-2.5">
          {tierData.included.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2 text-sm leading-5 text-[#424a43]"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#315748]" />
              <span>{feature}</span>
            </li>
          ))}
          {!isTeam ? (
            <li className="flex items-start gap-2 text-sm leading-5 text-[#8a877d]">
              <Minus className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Team onboarding sold separately</span>
            </li>
          ) : null}
        </ul>
      </div>

      <div className="mt-auto pt-6">
        {isCurrentPlan ? (
          <div className="grid gap-2">
            <div className="inline-flex items-center justify-center gap-1.5 rounded-[0.75rem] border border-[#cdddcf] bg-[#f3fbf3] py-2.5 text-sm font-semibold text-[#315748]">
              <Check className="h-4 w-4" />
              Current plan
            </div>
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              variant="outline"
              className="rounded-[0.75rem] border-[#d8d0c3] bg-white py-2.5 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
            >
              {loading ? "..." : "Manage"}
            </Button>
          </div>
        ) : isSwitchingBillingCycle ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            className="w-full rounded-[0.75rem] bg-[#17211c] py-2.5 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading ? "..." : `Switch to ${isAnnual ? "annual" : "monthly"}`}
          </Button>
        ) : isTeam ? (
          <Button
            asChild
            className="w-full rounded-[0.75rem] bg-[#17211c] py-2.5 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a
              href={`${calendlyUrl}${calendlyUrl.includes("?") ? "&" : "?"}seats=${seats}&zones=${zones}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCheckout}
            >
              Contact sales
              <Headset className="h-4 w-4" />
            </a>
          </Button>
        ) : !isLoggedIn ? (
          <Button
            asChild
            className="w-full rounded-[0.75rem] bg-[#17211c] py-2.5 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href="/sign-up">
              {hasReferral ? "Select plan" : "Start free month"}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </Button>
        ) : isPaid ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            variant="outline"
            className="w-full rounded-[0.75rem] border-[#d8d0c3] bg-white py-2.5 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
          >
            {loading ? "..." : "Manage subscription"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className="w-full rounded-[0.75rem] bg-[#17211c] py-2.5 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading ? "..." : hasReferral ? "Get 50% off" : "Start free month"}
            <Phone className="h-4 w-4" />
          </Button>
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
