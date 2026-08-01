import type { Metadata } from "next";
import LandingPageClient from "./LandingPageClient";
import {
  createPageMetadata,
  DEFAULT_SITE_DESCRIPTION,
} from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "OpeningSignal - Find New Restaurant Openings",
  description: DEFAULT_SITE_DESCRIPTION,
  path: "/",
  openGraphTitle: "OpeningSignal - Find New Restaurant Openings",
});

export default function LandingPage() {
  return <LandingPageClient />;
}
