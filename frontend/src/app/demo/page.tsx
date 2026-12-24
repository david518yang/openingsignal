import type { Metadata } from "next";
import LandingPageClient from "../LandingPageClient";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Book a Demo | OpeningSignal",
  description: "Pick a time for an OpeningSignal demo with Matt on Google Meet.",
  path: "/demo",
});

/** The landing page behind the booking modal, which DemoModalHost opens on this path. */
export default function DemoPage() {
  return <LandingPageClient />;
}
