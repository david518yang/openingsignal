import type { Metadata } from "next";
import CoverageMarketingPage from "./CoverageMarketingPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Coverage | OpeningSignal",
  description:
    "OpeningSignal coverage by region, public-record source, and ZIP-level market area.",
  path: "/coverage",
  openGraphTitle: "OpeningSignal Coverage",
});

export default function CoveragePage() {
  return <CoverageMarketingPage />;
}
