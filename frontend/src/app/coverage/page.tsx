import type { Metadata } from "next";
import CoverageMarketingPage from "./CoverageMarketingPage";
import { buildCoveragePageProps } from "./coverage-page-props";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Coverage | OpeningSignal",
  description:
    "OpeningSignal coverage by metro, county, and ZIP-level market area.",
  path: "/coverage",
  openGraphTitle: "OpeningSignal Coverage",
});

// Rebuilt daily so the year in titles turns over.
export const revalidate = 86400;

export default function CoveragePage() {
  const props = buildCoveragePageProps(null);

  return <CoverageMarketingPage {...props} />;
}
