import type { Metadata } from "next";
import PricingPageClient from "./PricingPageClient";
import { createPageMetadata } from "@/lib/site-metadata";

// Indexable again: every plan CTA books a demo rather than opening self-serve
// checkout, so cold search traffic lands on the sales funnel, not a card form.
export const metadata: Metadata = createPageMetadata({
  title: "Pricing | OpeningSignal",
  description:
    "Choose an OpeningSignal plan for daily pre-opening restaurant leads, contact credits, and territory coverage.",
  path: "/pricing",
  openGraphTitle: "OpeningSignal Pricing",
});

export default function PricingPage() {
  return <PricingPageClient />;
}
