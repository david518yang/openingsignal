import type Stripe from "stripe";

export type CheckoutPlan = "local" | "regional" | "team";

export type CheckoutBillingCycle = "monthly" | "annual";

const checkoutPriceEnvNames: Record<CheckoutPlan, Record<CheckoutBillingCycle, string>> = {
  local: { monthly: "STRIPE_LOCAL_MONTHLY_PRICE_ID", annual: "STRIPE_LOCAL_ANNUAL_PRICE_ID" },
  regional: { monthly: "STRIPE_REGIONAL_MONTHLY_PRICE_ID", annual: "STRIPE_REGIONAL_ANNUAL_PRICE_ID" },
  team: {
    monthly: "NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID",
    annual: "NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID",
  },
};

// The profiles.tier each checkout plan stores. Local and Regional are
// their own keys with their own limits (plan-limits.ts).
export const profileTierForPlan = {
  local: "local",
  regional: "regional",
  team: "team",
} as const satisfies Record<CheckoutPlan, string>;

const checkoutPlanAliases: Record<string, CheckoutPlan> = {
  local: "local",
  regional: "regional",
  team: "team",
  // Older clients (the in-app upgrade button) still send the old keys.
  pro: "local",
  max: "regional",
};

/** Null for National: it is no longer sold, and must not fall back to Local. */
export function checkoutPlanFromRequest(value: string | null | undefined): CheckoutPlan | null {
  const key = value?.trim().toLowerCase() ?? "";

  if (key === "national") return null;

  return checkoutPlanAliases[key] ?? "local";
}

export function checkoutPriceId(plan: CheckoutPlan, cycle: CheckoutBillingCycle) {
  return process.env[checkoutPriceEnvNames[plan][cycle]]?.trim() || undefined;
}

// Every price a subscription can hold, by the profile tier it grants. The
// *_LEGACY_PRICE_IDS variables list grandfathered prices, comma separated, so
// existing Pro and Max subscribers keep their price and their plan. National is
// no longer sold; its prices stay here so an existing subscription still maps.
const tierPriceEnvNames = {
  local: ["STRIPE_LOCAL_MONTHLY_PRICE_ID", "STRIPE_LOCAL_ANNUAL_PRICE_ID"],
  regional: ["STRIPE_REGIONAL_MONTHLY_PRICE_ID", "STRIPE_REGIONAL_ANNUAL_PRICE_ID"],
  national: ["STRIPE_NATIONAL_MONTHLY_PRICE_ID", "STRIPE_NATIONAL_ANNUAL_PRICE_ID"],
  pro: [
    "STRIPE_PRO_LEGACY_PRICE_IDS",
    "NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID",
    "NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID",
  ],
  max: [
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
