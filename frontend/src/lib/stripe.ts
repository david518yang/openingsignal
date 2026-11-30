import "server-only";

import Stripe from "stripe";

function requireEnv(name: string): string {
  const v = process.env[name];

  if (!v) throw new Error(`${name} is not set`);

  return v;
}

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripeClient) return stripeClient;

  stripeClient = new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    apiVersion: "2026-01-28.clover",
  });

  return stripeClient;
}
