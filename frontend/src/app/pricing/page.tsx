import type { Metadata } from "next";
import PricingPageClient from "./PricingPageClient";
import { createPageMetadata } from "@/lib/site-metadata";

// Reachable (checkout + in-app upgrade still link here) but not a landing
// page: kept out of the sitemap and nav, and noindex so search does not send
// cold traffic straight to self-serve checkout instead of a demo.
export const metadata: Metadata = {
  ...createPageMetadata({
    title: "Pricing | OpeningSignal",
    description:
      "Choose an OpeningSignal plan for daily pre-opening restaurant leads, contact credits, and territory coverage.",
    path: "/pricing",
    openGraphTitle: "OpeningSignal Pricing",
  }),
  robots: { index: false, follow: true },
};

export default function PricingPage() {
  return <PricingPageClient />;
}
