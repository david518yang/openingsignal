import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CoverageMarketingPage from "../CoverageMarketingPage";
import { faqStructuredData } from "@/components/content/ContentPage";
import JsonLd from "@/components/industry/JsonLd";
import { absoluteUrl, createPageMetadata } from "@/lib/site-metadata";
import {
  coverageStatePath,
  coverageStates,
  getCoverageState,
  stateFaqs,
  stateH1,
  stateMetaDescription,
  stateMetaTitle,
  withLiveCounts,
} from "../coverage-states";
import { coverageMapData } from "../live-lead-counts";

export const dynamicParams = false;

// Lead counts come from prod once a day; areas and geometry stay static.
export const revalidate = 86400;

type Params = { params: { state: string } };

export function generateStaticParams() {
  return coverageStates().map((state) => ({ state: state.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const state = getCoverageState(params.state);

  if (!state) return {};

  return createPageMetadata({
    title: stateMetaTitle(state),
    description: stateMetaDescription(state),
    path: coverageStatePath(state.slug),
    openGraphTitle: stateH1(state),
  });
}

/** The coverage map with this state selected; its text sits below the map. */
export default async function CoverageStatePage({ params }: Params) {
  const state = getCoverageState(params.state);

  if (!state) notFound();

  const { leadCounts, stateTotals } = await coverageMapData();
  const liveState = { ...state, areas: withLiveCounts(state.areas, leadCounts) };
  const faqs = stateFaqs(liveState, stateTotals[state.id]);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Coverage", item: absoluteUrl("/coverage") },
          { "@type": "ListItem", position: 2, name: state.label, item: absoluteUrl(coverageStatePath(state.slug)) },
        ],
      },
      faqStructuredData(faqs),
    ],
  };

  return (
    <>
      <JsonLd data={structuredData} />
      <CoverageMarketingPage
        initialStateId={state.id}
        key={state.id}
        leadCounts={leadCounts}
        stateTotals={stateTotals}
      />
    </>
  );
}
