import type { Metadata } from "next";
import LandingPageClient from "./LandingPageClient";
import {
  createPageMetadata,
  DEFAULT_SITE_DESCRIPTION,
} from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "OpeningSignal",
  description: DEFAULT_SITE_DESCRIPTION,
  path: "/",
  openGraphTitle: "OpeningSignal",
});

export default function LandingPage() {
  return <LandingPageClient />;
}
