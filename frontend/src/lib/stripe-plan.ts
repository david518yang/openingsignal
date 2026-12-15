import type Stripe from "stripe";

// LEGACY = grandfathered prices that existing subscribers keep. A LEGACY
// variable may hold several price ids separated by commas.
const tierPriceEnvNames = {
  pro: [
    "NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID",
    "NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID",
    "STRIPE_PRO_LEGACY_MONTHLY_PRICE_ID",
    "STRIPE_PRO_LEGACY_ANNUAL_PRICE_ID",
  ],
  max: [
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
