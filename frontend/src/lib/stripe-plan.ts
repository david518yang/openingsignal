import type Stripe from "stripe";

export type CheckoutPlan = "local" | "regional" | "national" | "team";

export type CheckoutBillingCycle = "monthly" | "annual";

const checkoutPriceEnvNames: Record<CheckoutPlan, Record<CheckoutBillingCycle, string>> = {
  local: { monthly: "STRIPE_LOCAL_MONTHLY_PRICE_ID", annual: "STRIPE_LOCAL_ANNUAL_PRICE_ID" },
  regional: { monthly: "STRIPE_REGIONAL_MONTHLY_PRICE_ID", annual: "STRIPE_REGIONAL_ANNUAL_PRICE_ID" },
  national: { monthly: "STRIPE_NATIONAL_MONTHLY_PRICE_ID", annual: "STRIPE_NATIONAL_ANNUAL_PRICE_ID" },
  team: {
    monthly: "NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID",
    annual: "NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID",
  },
};

// Profiles still store the old plan keys, which set ZIP and enrichment limits.
// Until those limits move to the new plan names, each new plan is stored as
// the old key closest to it.
export const profileTierForPlan = {
  local: "pro",
  regional: "max",
  national: "max",
  team: "team",
} as const satisfies Record<CheckoutPlan, string>;

const checkoutPlanAliases: Record<string, CheckoutPlan> = {
  local: "local",
  regional: "regional",
  national: "national",
  team: "team",
  // Older clients (the in-app upgrade button) still send the old keys.
  pro: "local",
  max: "regional",
};

export function checkoutPlanFromRequest(value: string | null | undefined): CheckoutPlan {
  return checkoutPlanAliases[value?.trim().toLowerCase() ?? ""] ?? "local";
}

export function checkoutPriceId(plan: CheckoutPlan, cycle: CheckoutBillingCycle) {
  return process.env[checkoutPriceEnvNames[plan][cycle]]?.trim() || undefined;
}

// Every price a subscription can hold, by the profile tier it grants. The
// *_LEGACY_PRICE_IDS variables list grandfathered prices, comma separated, so
// existing Pro and Max subscribers keep their price and their plan.
const tierPriceEnvNames = {
  pro: [
    "STRIPE_LOCAL_MONTHLY_PRICE_ID",
    "STRIPE_LOCAL_ANNUAL_PRICE_ID",
    "STRIPE_PRO_LEGACY_PRICE_IDS",
    "NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID",
    "NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID",
  ],
  max: [
    "STRIPE_REGIONAL_MONTHLY_PRICE_ID",
    "STRIPE_REGIONAL_ANNUAL_PRICE_ID",
    "STRIPE_NATIONAL_MONTHLY_PRICE_ID",
    "STRIPE_NATIONAL_ANNUAL_PRICE_ID",
    "STRIPE_MAX_LEGACY_PRICE_IDS",
    "STRIPE_MAX_MONTHLY_PRICE_ID",
    "STRIPE_MAX_ANNUAL_PRICE_ID",
    "STRIPE_MAX_LEGACY_MONTHLY_PRICE_ID",
    "STRIPE_MAX_LEGACY_ANNUAL_PRICE_ID",
  ],
  team: ["NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID", "NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID"],
  basic: ["NEXT_PUBLIC_STRIPE_BASIC_MONTHLY_PRICE_ID", "NEXT_PUBLIC_STRIPE_BASIC_ANNUAL_PRICE_ID"],
} as const;

function envPriceIds(name: string) {
  return (process.env[name] ?? "").split(",").flatMap((id) => {
    const trimmed = id.trim();

    return trimmed ? [trimmed] : [];
  });
}

export function tierFromPrices(prices: Array<{ id: string } | null>) {
  const tiers = new Set<string>();

  for (const price of prices) {
    for (const [tier, names] of Object.entries(tierPriceEnvNames)) {
      if (price && names.some((name) => envPriceIds(name).includes(price.id))) {
        tiers.add(tier);
      }
    }
  }

  if (tiers.size > 1) throw new Error("Subscription contains conflicting plan prices");

  return tiers.values().next().value ?? null;
}

export function tierFromMetadata(metadata: Stripe.Metadata | null | undefined) {
  const tier = metadata?.tier?.trim().toLowerCase();

  return tier && Object.hasOwn(tierPriceEnvNames, tier) ? tier : null;
}

export function tierFromSubscription(subscription: Stripe.Subscription) {
  // Portal plan changes replace the price but do not update checkout metadata.
  return tierFromPrices(subscription.items.data.map((item) => item.price))
    ?? tierFromMetadata(subscription.metadata);
}
