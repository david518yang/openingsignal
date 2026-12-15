"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { Button } from "@/components/ui/button";
import { buildPricingDemoUrl } from "@/lib/demo-links";
import { cn } from "@/lib/utils";
import type { PlanTier } from "@/lib/plan-limits";

// Internal keys stay pro/max/team: Stripe prices, profiles and checkout use
// them. National has no self-serve price yet, so it books a demo.
type PricingTier = "pro" | "max" | "national" | "team";

interface PricingCardProps {
  tier: PricingTier;
  isAnnual: boolean;
  isFeatured?: boolean;
  featuredLabel?: string;
  loading: boolean;
  isPaid?: boolean;
  userTier?: PlanTier | null;
  currentBillingCycle?: "monthly" | "annual" | null;
  subscriptionStatus?: string | null;
  onManageSubscription?: () => void;
  /** Logged-in individual checkout instead of Calendly. */
  onCheckout?: () => void;
  /** When false, charge today instead of starting a trial. */
  offerTrial?: boolean;
  /** Stripe trial length for this card when offerTrial is true. */
  trialDays?: number;
}

type PlanDetail = {
  label: string;
  value: string;
  // Filled segments out of METER_SEGMENTS.
  filled: number;
};

const METER_SEGMENTS = 18;

// Segments taper from left to right: the first is twice as wide as the last.
const meterSegments = Array.from({ length: METER_SEGMENTS }, (_, index) => ({
  index,
  grow: 2 - index / (METER_SEGMENTS - 1),
}));

type TierConfig = {
  name: string;
  description: string;
  /** Quoted tiers have no listed price. */
  monthlyPrice?: number;
  /** Annual plan, shown per month; billed as 12x this. */
  annualPerMonth?: number;
  /** Only these tiers have a Stripe price for self-serve checkout. */
  selfServe: boolean;
  details: PlanDetail[];
  included: string[];
};

// The CRM bullet shows the Salesforce and HubSpot marks instead of a checkmark.
function CrmBadges() {
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      <span className="relative z-10 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white">
        <SalesforceLogo className="h-auto w-3" />
      </span>
      <span className="-ml-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white">
        <HubSpotLogo className="h-2.5 w-2.5" />
      </span>
    </span>
  );
}

// Bullets with their own icon in place of the checkmark.
const featureIconSrc: Record<string, string> = {
  "Team access": "/assets/team-icon.png",
  "MCP & API integrations": "/assets/mcp-logo.png",
};

function FeatureIcon({ feature }: { feature: string }) {
  if (feature === "Custom CRM integrations & workflows") return <CrmBadges />;

  const iconSrc = featureIconSrc[feature];

  if (iconSrc)
    return (
      <img
        src={iconSrc}
        alt=""
        aria-hidden="true"
        width={14}
        height={14}
        decoding="async"
        className="h-3.5 w-3.5 shrink-0 object-contain"
      />
    );

  return <Check className="h-3.5 w-3.5 shrink-0 text-[#2f8f58]" />;
}

// Ordered cheapest to richest so a subscriber viewing another card gets
// "Upgrade to Regional" vs "Switch to Local" rather than a generic label.
const tierRank: Record<PricingTier, number> = {
  pro: 1,
  max: 2,
  national: 3,
  team: 4,
};

const tiers: Record<PricingTier, TierConfig> = {
  pro: {
    name: "Local",
    description: "For hyperlocal sales reps",
    monthlyPrice: 99,
    annualPerMonth: 79,
    selfServe: true,
    details: [
      { label: "Coverage", value: "1 metro", filled: 1 },
      { label: "Contact enrichments", value: "10", filled: 2 },
    ],
    included: [
      "Restaurant & Retail Leads",
      "Filter by cuisine type & opening scale",
      "Verified owner contacts",
      "RestaurantMap access",
    ],
  },
  max: {
    name: "Regional",
    description: "For multi-territory reps",
    monthlyPrice: 299,
    annualPerMonth: 249,
    selfServe: true,
    details: [
      { label: "Coverage", value: "5 metros", filled: 5 },
      { label: "Contact enrichments", value: "50", filled: 9 },
    ],
    included: [
      "Everything in Local",
      "Export 100 leads to CSV",
    ],
  },
  national: {
    name: "National",
    description: "For reps selling nationwide",
    monthlyPrice: 499,
    annualPerMonth: 399,
    selfServe: true,
    details: [
      { label: "Coverage", value: "Nationwide", filled: 18 },
      { label: "Contact enrichments", value: "100", filled: 18 },
    ],
    included: ["Everything in Regional", "Export 250 leads to CSV"],
  },
  team: {
    name: "Enterprise",
    description: "For teams scaling outbound",
    selfServe: false,
    details: [
      { label: "Coverage", value: "Nationwide", filled: 18 },
      { label: "Contact enrichments", value: "Custom", filled: 18 },
    ],
    included: [
      "Team access",
      "Custom CRM integrations & workflows",
      "MCP & API integrations",
    ],
  },
};

export default function PricingCard({
  tier,
  isAnnual,
  loading,
  isPaid,
  userTier,
  currentBillingCycle,
  subscriptionStatus,
  onManageSubscription,
  onCheckout,
  offerTrial = true,
  trialDays,
  isFeatured = false,
}: PricingCardProps) {
  const tierData = tiers[tier];
  const isTeam = tier === "team";

  const normalizedStatus = subscriptionStatus?.toLowerCase() ?? null;

  const hasActiveSubscription =
    !normalizedStatus ||
    ["active", "trialing", "past_due"].includes(normalizedStatus);

  const isTrialing = normalizedStatus === "trialing";
  const desiredCycle = isAnnual ? "annual" : "monthly";

  const hasBillingMismatch =
    currentBillingCycle && currentBillingCycle !== desiredCycle;

  // The Local card is keyed "pro" and the Regional card "max" (see above).
  const userCardTier =
    userTier === "basic" || userTier === "local"
      ? "pro"
      : userTier === "regional"
        ? "max"
        : userTier;

  const tierMatchesProfile = userCardTier === tier;

  const isCurrentPlan =
    isPaid &&
    tierMatchesProfile &&
    hasActiveSubscription &&
    !hasBillingMismatch;

  const isSwitchingBillingCycle =
    isPaid && tierMatchesProfile && hasActiveSubscription && hasBillingMismatch;

  const displayPrice = isAnnual
    ? (tierData.annualPerMonth ?? tierData.monthlyPrice)
    : tierData.monthlyPrice;

  const billedText =
    isAnnual && tierData.annualPerMonth
      ? `Billed $${(tierData.annualPerMonth * 12).toLocaleString()}/yr`
      : "Billed monthly";

  const currentRank =
    userCardTier && userCardTier in tierRank
      ? // SAFETY: the `in tierRank` check above makes this a PricingTier.
        tierRank[userCardTier as PricingTier]
      : null;

  const planChangeLabel =
    currentRank !== null && tierRank[tier] > currentRank
      ? `Upgrade to ${tierData.name}`
      : `Switch to ${tierData.name}`;

  return (
    <section
      className={cn(
        "relative flex min-h-full flex-col border-b border-[#d8d0c3] bg-[#fffdf8] px-4 py-4 text-[#18211c] last:border-b-0 lg:border-b-0 lg:border-r lg:last:border-r-0 lg:px-5",
        isFeatured && "bg-[#fbfff9]",
      )}
      aria-label={`${tierData.name} pricing`}
    >
      <div>
        <h2 className="text-[1.32rem] font-semibold leading-tight text-[#17211c]">
          {tierData.name}
        </h2>
        <p className="mt-1 whitespace-nowrap text-[0.78rem] leading-5 text-[#60675c]">
          {tierData.description}
        </p>
      </div>

      <div className="mt-3 border-t border-[#eee7dc] pt-3">
        {tierData.monthlyPrice === undefined ? (
          <>
            {/* Same height as a listed price and its "Billed" line, so the
                coverage box lines up across cards. */}
            <div className="flex h-[2.35rem] items-end gap-1.5">
              <span className="text-[1.75rem] font-semibold leading-none tracking-normal text-[#17211c]">
                Custom pricing
              </span>
            </div>
            <p
              aria-hidden="true"
              className="invisible mt-1 text-xs font-medium"
            >
              Billed monthly
            </p>
          </>
        ) : (
          <>
            <div className="flex items-end gap-1.5">
              <span className="text-[2.35rem] font-semibold leading-none tracking-normal text-[#17211c]">
                ${displayPrice}
              </span>
              <span className="pb-1.5 text-sm font-medium text-[#697267]">
                /mo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#747b70]">
              {billedText}
            </p>
            {onCheckout && tierData.selfServe && offerTrial && trialDays ? (
              <p className="mt-0.5 text-xs font-medium text-[#2f8f58]">
                {`${trialDays}-day free trial`}
              </p>
            ) : null}
          </>
        )}
      </div>

      {/* Coverage and enrichments are what separate the plans, so they get
          the most weight on the card. */}
      <div className="mt-3 rounded-[0.7rem] border border-[#eee7dc] bg-[#fbf8f2] p-3">
        <ul className="space-y-3">
          {tierData.details.map((detail) => (
            <li key={detail.label}>
              <p className="text-[0.7rem] font-medium leading-4 text-[#747b70]">
                {detail.label}
              </p>
              <p className="mt-0.5 whitespace-nowrap text-[1.05rem] font-semibold leading-6 text-[#17211c]">
                {detail.value}
              </p>
              <div aria-hidden="true" className="mt-2 flex gap-[2px]">
                {meterSegments.map((segment) => (
                  <span
                    key={segment.index}
                    className={`h-1.5 basis-0 rounded-[2px] ${
                      segment.index < detail.filled ? "bg-[#2f8f58]" : "bg-[#e6e0d5]"
                    }`}
                    style={{ flexGrow: segment.grow }}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3">
        <ul className="space-y-1.5">
          {tierData.included.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-2 text-balance text-[0.8rem] leading-5 text-[#424a43]"
            >
              <FeatureIcon feature={feature} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-4">
        {isCurrentPlan ? (
          // Inert on purpose: billing changes live in Settings, so the card
          // just reports where the account stands.
          <Button
            type="button"
            disabled
            className="w-full cursor-default rounded-[0.7rem] border border-[#cdddcf] bg-[#f3fbf3] py-2 text-sm font-semibold text-[#315748] disabled:pointer-events-none disabled:opacity-100"
          >
            <Check className="h-4 w-4 text-[#2f8f58]" />
            {isTrialing ? "Active trial" : "Current plan"}
          </Button>
        ) : isSwitchingBillingCycle ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading ? "..." : `Switch to ${isAnnual ? "annual" : "monthly"}`}
          </Button>
        ) : isTeam ? (
          <Button
            asChild
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href={buildPricingDemoUrl(tierData.name)} target="_blank" rel="noopener noreferrer">
              Talk to Sales
              <ArrowUpRight className="h-4 w-4 text-[#67d391]" />
            </a>
          </Button>
        ) : isPaid && tierData.selfServe ? (
          // Subscribers change tier through the billing portal; there is no
          // self-serve checkout to send them to.
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            variant="outline"
            className="w-full rounded-[0.7rem] border-[#d8d0c3] bg-white py-2 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
          >
            {loading ? "..." : planChangeLabel}
          </Button>
        ) : onCheckout && tierData.selfServe ? (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading
              ? "..."
              : offerTrial
                ? `Start ${tierData.name} trial`
                : `Subscribe to ${tierData.name}`}
          </Button>
        ) : (
          <Button
            asChild
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href={buildPricingDemoUrl(tierData.name)} target="_blank" rel="noopener noreferrer">
              Book a demo
              <ArrowUpRight className="h-4 w-4 text-[#67d391]" />
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
