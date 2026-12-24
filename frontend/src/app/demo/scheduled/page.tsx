import type { Metadata } from "next";
import LandingPageClient from "../../LandingPageClient";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...createPageMetadata({
    title: "Demo Scheduled | OpeningSignal",
    description: "Your OpeningSignal demo is scheduled.",
    path: "/demo/scheduled",
  }),
  robots: { index: false },
};

/** Seen on a refresh: the landing page behind the modal, which DemoModalHost opens on this path. */
export default function DemoScheduledPage() {
  return <LandingPageClient />;
}
