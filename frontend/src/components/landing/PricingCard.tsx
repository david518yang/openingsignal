"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  onSeatsChange?: (seats: number) => void;
  contactEmail?: string | null;
  hasReferral?: boolean;
}

type PlanDetail = {
  label: string;
  value: string;
  meter: number;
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
  details: PlanDetail[];
  included: string[];
};

const minTeamSeats = 5;
const maxTeamSeats = 30;
const calendlyUrl =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    details: [
      { label: "ZIPs", value: "30", meter: 30 },
      { label: "Enrichments", value: "10 contacts", meter: 34 },
    ],
    included: [
      "Daily lead updates",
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
    details: [
      { label: "ZIPs", value: "100", meter: 78 },
      { label: "Enrichments", value: "30 contacts", meter: 74 },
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
      "For sales managers rolling OpeningSignal out across a rep team.",
    monthlyPrice: 85,
    annualPrice: 70,
    annualBilledTotalUsd: 840,
    annualDisplayPerMonth: 70,
    perUser: true,
    minSeats: 5,
    details: [
      { label: "ZIPs", value: "∞", meter: 100 },
      { label: "Enrichments", value: "∞ enrichments", meter: 100 },
    ],
    included: ["Everything in Max", "Team access"],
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
  onSeatsChange,
  contactEmail,
  hasReferral,
  isFeatured = false,
}: PricingCardProps) {
  const [teamEmail, setTeamEmail] = useState(contactEmail ?? "");
  const [teamEmailError, setTeamEmailError] = useState("");
  const [teamSubmitState, setTeamSubmitState] = useState<
    "idle" | "submitting" | "sent"
  >("idle");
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

  useEffect(() => {
    if (contactEmail && !teamEmail) {
      setTeamEmail(contactEmail);
    }
  }, [contactEmail, teamEmail]);

  const billedText = isTeam
    ? isAnnual
      ? `$${annualTotal.toLocaleString()}/yr for ${seats} seats`
      : `$${monthlyTeamTotal.toLocaleString()}/mo for ${seats} seats`
    : isAnnual
      ? `Billed $${annualTotal.toLocaleString()}/yr`
      : "Billed monthly";
  const teamTotalText = isAnnual
    ? `$${(currentPrice * seats).toLocaleString()}/mo equivalent`
    : `$${monthlyTeamTotal.toLocaleString()}/mo total`;

  const updateTeamSeats = (nextSeats: number) => {
    const clampedSeats = Math.min(
      maxTeamSeats,
      Math.max(minTeamSeats, nextSeats),
    );
    onSeatsChange?.(clampedSeats);
  };

  const handleTeamContactSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = teamEmail.trim().toLowerCase();

    if (!emailPattern.test(email)) {
      setTeamEmailError("Enter a valid email.");
      return;
    }

    setTeamEmailError("");
    setTeamSubmitState("submitting");

    try {
      const response = await fetch("/api/pricing/team-contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          seats,
          billingCycle: isAnnual ? "annual" : "monthly",
          pricePerSeatMonthly: currentPrice,
          monthlyTotal: monthlyTeamTotal,
          annualTotal,
        }),
      });

      if (!response.ok) {
        setTeamEmailError("Could not send. Email david@openingsignal.com.");
        setTeamSubmitState("idle");
        return;
      }

      setTeamSubmitState("sent");
    } catch {
      setTeamEmailError("Could not send. Email david@openingsignal.com.");
      setTeamSubmitState("idle");
    }
  };

  // Logged-out visitors take the survey first (warm-lead capture happens
  // there), carrying the plan they picked through to signup and checkout.
  const guestCheckoutParams = new URLSearchParams({
    intent: "trial",
    plan: tier,
    billingCycle: isAnnual ? "annual" : "monthly",
  });
  if (isTeam) {
    guestCheckoutParams.set("seats", String(seats));
  }
  const guestSurveyHref = `/onboarding/survey?${guestCheckoutParams.toString()}`;

  return (
    <section
      className={cn(
        "relative flex min-h-full flex-col border-b border-[#d8d0c3] bg-[#fffdf8] px-4 py-4 text-[#18211c] last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 lg:px-5",
        isFeatured && "bg-[#fbfff9]",
      )}
      aria-label={`${tierData.name} pricing`}
    >
      <div>
        <h2 className="text-[1.32rem] font-semibold leading-tight text-[#17211c]">
          {tierData.name}
        </h2>
        <p className="mt-1 min-h-[2.5rem] text-[0.78rem] leading-5 text-[#60675c]">
          {tierData.description}
        </p>
      </div>

      <div className="mt-3 border-t border-[#eee7dc] pt-3">
        {isTeam ? (
          <>
            <div className="flex items-end gap-1.5">
              <span className="text-[2.15rem] font-semibold leading-none tracking-normal text-[#17211c]">
                ${currentPrice}
              </span>
              <span className="pb-1.5 text-sm font-medium text-[#697267]">
                /seat/mo
              </span>
            </div>
            <p className="mt-1 text-xs font-medium leading-5 text-[#747b70]">
              {teamTotalText} · {billedText}
            </p>
          </>
        ) : (
          <>
            <div className="flex items-end gap-1.5">
              {showReferralPrice ? (
                <span className="pb-1 text-lg font-semibold text-[#9a968b] line-through">
                  ${currentPrice}
                </span>
              ) : null}
              <span className="text-[2.35rem] font-semibold leading-none tracking-normal text-[#17211c]">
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

      <div className="mt-3 rounded-[0.7rem] border border-[#eee7dc] bg-[#fbf8f2] p-2.5">
        <ul className="space-y-2.5">
          {tierData.details.map((detail) => (
            <li
              key={detail.label}
              className="text-[0.76rem] leading-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[#424a43]">
                  {detail.label}
                </span>
                <span className="text-right font-semibold text-[#747b70]">
                  {detail.value.startsWith("∞") ? (
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className="text-sm leading-none">∞</span>
                      {detail.value.length > 1 ? (
                        <span>{detail.value.slice(1).trim()}</span>
                      ) : null}
                    </span>
                  ) : (
                    detail.value
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-[#e3ddd2]">
                <div
                  className="h-full rounded-full bg-[#2f8f58]"
                  style={{ width: `${detail.meter}%` }}
                />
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
              className="flex items-start gap-2 text-[0.8rem] leading-5 text-[#424a43]"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2f8f58]" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-4">
        {isCurrentPlan ? (
          <div className="grid gap-2">
            <div className="inline-flex items-center justify-center gap-1.5 rounded-[0.7rem] border border-[#cdddcf] bg-[#f3fbf3] py-2 text-sm font-semibold text-[#315748]">
              <Check className="h-4 w-4 text-[#2f8f58]" />
              Current plan
            </div>
            <Button
              type="button"
              onClick={onManageSubscription}
              disabled={loading}
              variant="outline"
              className="rounded-[0.7rem] border-[#d8d0c3] bg-white py-2 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
            >
              {loading ? "..." : "Manage"}
            </Button>
          </div>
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
          <div className="grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
            <div className="grid h-9 grid-cols-[3.15rem_minmax(0,1fr)] overflow-hidden rounded-[0.7rem] bg-[#17211c] text-white shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]">
              <div
                role="group"
                aria-label="Team seats"
                className="grid min-w-0 grid-cols-[1.8rem_1.35rem] items-stretch border-r border-white/15"
              >
                <span
                  aria-live="polite"
                  className="flex items-center justify-center text-sm font-semibold tabular-nums"
                >
                  {seats}
                </span>
                <span className="grid border-l border-white/15">
                  <button
                    type="button"
                    onClick={() => updateTeamSeats(seats + 1)}
                    disabled={seats >= maxTeamSeats}
                    aria-label="Increase team seats"
                    className="flex items-center justify-center text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:text-white/25"
                  >
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTeamSeats(seats - 1)}
                    disabled={seats <= minTeamSeats}
                    aria-label="Decrease team seats"
                    className="flex items-center justify-center border-t border-white/15 text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:text-white/25"
                  >
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              </div>
              <button
                type="button"
                onClick={onCheckout}
                disabled={loading}
                className="flex min-w-0 items-center justify-center whitespace-nowrap px-2 text-xs font-semibold transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-60"
              >
                {loading ? "..." : "Start first month"}
              </button>
            </div>
            <Dialog
              onOpenChange={(open) => {
                if (!open && teamSubmitState === "sent") {
                  setTeamSubmitState("idle");
                }
              }}
            >
              <DialogTrigger asChild>
                <Button
                  type="button"
                  className="h-9 w-full rounded-[0.7rem] bg-white px-2 text-xs font-semibold text-[#17211c] ring-1 ring-[#d8d0c3] hover:bg-[#fbf8f2]"
                >
                  Talk to Sales
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md rounded-[1rem] border-[#d8d0c3] bg-[#fffdf8] p-5 text-[#18211c]">
                <DialogHeader>
                  <DialogTitle className="text-lg text-[#17211c]">
                    Team pricing
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-6 text-[#60675c]">
                    Please leave your email and we&apos;ll get back to you.
                  </DialogDescription>
                </DialogHeader>
                {teamSubmitState === "sent" ? (
                  <div className="rounded-[0.75rem] border border-[#cdddcf] bg-[#f3fbf3] px-3 py-2 text-sm font-semibold text-[#315748]">
                    Sent. We will follow up shortly.
                  </div>
                ) : (
                  <form
                    className="space-y-4"
                    onSubmit={handleTeamContactSubmit}
                  >
                    <a
                      href={calendlyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-[0.7rem] border border-[#d8d0c3] bg-white px-3 py-2 text-sm font-semibold text-[#17211c] transition-colors hover:bg-[#fbf8f2]"
                    >
                      <Image
                        src="/icons/calendly.png"
                        alt=""
                        width={16}
                        height={16}
                        className="h-4 w-4"
                      />
                      Schedule on Calendly
                    </a>
                    <div className="space-y-2">
                      <Label
                        htmlFor="team-follow-up-email"
                        className="text-xs font-semibold text-[#424a43]"
                      >
                        Email
                      </Label>
                      <Input
                        id="team-follow-up-email"
                        type="email"
                        value={teamEmail}
                        onChange={(event) => {
                          setTeamEmail(event.target.value);
                          setTeamEmailError("");
                        }}
                        placeholder="you@company.com"
                        required
                        className="border-[#d8d0c3] bg-white"
                      />
                      {teamEmailError ? (
                        <p className="text-xs font-medium text-red-600">
                          {teamEmailError}
                        </p>
                      ) : null}
                    </div>
                    <Button
                      type="submit"
                      disabled={teamSubmitState === "submitting"}
                      className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
                    >
                      {teamSubmitState === "submitting"
                        ? "Sending..."
                        : "Send request"}
                    </Button>
                  </form>
                )}
              </DialogContent>
            </Dialog>
          </div>
        ) : !isLoggedIn ? (
          <Button
            asChild
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            <a href={guestSurveyHref}>
              {hasReferral ? "Select plan" : "Start free month"}
              <ArrowUpRight className="h-4 w-4 text-[#67d391]" />
            </a>
          </Button>
        ) : isPaid ? (
          <Button
            type="button"
            onClick={onManageSubscription}
            disabled={loading}
            variant="outline"
            className="w-full rounded-[0.7rem] border-[#d8d0c3] bg-white py-2 text-sm font-semibold text-[#353c35] hover:bg-[#fbf8f2]"
          >
            {loading ? "..." : "Manage subscription"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onCheckout}
            disabled={loading}
            className="w-full rounded-[0.7rem] bg-[#17211c] py-2 text-sm font-semibold text-white hover:bg-[#26342c]"
          >
            {loading ? "..." : hasReferral ? "Get 50% off" : "Start free month"}
          </Button>
        )}
      </div>
    </section>
  );
}
