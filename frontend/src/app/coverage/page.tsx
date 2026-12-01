import type { Metadata } from "next";
import CoverageMarketingPage from "./CoverageMarketingPage";
import { coverageMapData } from "./live-lead-counts";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Coverage | OpeningSignal",
  description:
    "OpeningSignal coverage by metro, county, and ZIP-level market area.",
  path: "/coverage",
  openGraphTitle: "OpeningSignal Coverage",
});

// Lead counts come from prod once a day; areas and geometry stay static.
export const revalidate = 86400;

export default async function CoveragePage() {
  const { leadCounts, stateTotals } = await coverageMapData();

  return <CoverageMarketingPage leadCounts={leadCounts} stateTotals={stateTotals} />;
}
