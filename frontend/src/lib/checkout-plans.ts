export type SelfServeCheckoutTier = "pro" | "max";
export type CheckoutTier = SelfServeCheckoutTier | "team";
export type BillingCycle = "monthly" | "annual";

export const SELF_SERVE_CHECKOUT_PLANS: Record<
  SelfServeCheckoutTier,
  {
    name: string;
    kicker: string;
    description: string;
    monthlyPrice: number;
    annualBilledTotalUsd: number;
    annualDisplayPerMonth: number;
    zipCount: string;
    enrichments: string;
  }
> = {
  pro: {
    name: "Pro",
    kicker: "Core territory",
    description: "One rep covering a focused market.",
    monthlyPrice: 50,
    annualBilledTotalUsd: 500,
    annualDisplayPerMonth: 42,
    zipCount: "30 ZIPs",
    enrichments: "10 contacts",
  },
  max: {
    name: "Max",
    kicker: "Most coverage",
    description: "Larger territories, more contacts, custom workflows.",
    monthlyPrice: 100,
    annualBilledTotalUsd: 960,
    annualDisplayPerMonth: 80,
    zipCount: "100 ZIPs",
    enrichments: "30 contacts",
  },
};

export function parseSelfServePlan(
  value: string | null | undefined
): SelfServeCheckoutTier | null {
  if (value === "pro" || value === "max") return value;
  return null;
}

export function shouldOfferPlanChoice(input: {
  hasPaidAccess: boolean;
  isDirectCheckout: boolean;
  requestedPlan?: string | null;
}): boolean {
  if (input.hasPaidAccess || input.isDirectCheckout) return false;
  if (input.requestedPlan === "team") return false;
  return true;
}

export function checkoutPriceLabel(
  plan: SelfServeCheckoutTier,
  cycle: BillingCycle
): { monthlyEquivalent: number; billedText: string } {
  const data = SELF_SERVE_CHECKOUT_PLANS[plan];
  if (cycle === "annual") {
    return {
      monthlyEquivalent: data.annualDisplayPerMonth,
      billedText: `Billed $${data.annualBilledTotalUsd}/yr`,
    };
  }
  return {
    monthlyEquivalent: data.monthlyPrice,
    billedText: "Billed monthly",
  };
}
