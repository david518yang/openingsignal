import type { Metadata } from "next";
import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "New Restaurant Leads for Alcohol Distributors | OpeningSignal",
  description:
    "Reach restaurants when they're building their bar program. Get leads during the liquor license phase.",
  path: "/industry/alcohol-distribution",
  openGraphTitle: "New Restaurant Leads for Alcohol Distributors",
});

export default function AlcoholDistributionPage() {
  return (
    <IndustryPageTemplate
      headline="Reach Them While Building the Bar Program"
      badges={[
        { value: "4-6 mo", label: "before opening" },
        { value: "$20-100K", label: "first-year value" },
        { value: "Daily", label: "ABC updates" },
      ]}
      strikeZone={{
        timing: "4-6 months pre-opening",
        phase: "ABC License Filed",
        uxHook: "See liquor license applications as they're filed",
        valueProposition:
          "We scan Alcohol Beverage Control records daily and match them with other permit data, so you can see who's opening a bar or restaurant with an alcohol program and reach them early.",
        image: "/images/alcohol-distribution.jpg",
      }}
      timelineSteps={[
        { event: "Lease Signed", timing: "7 mo" },
        { event: "License Filed", timing: "5 mo" },
        { event: "Menu Planning", timing: "3 mo" },
        { event: "Bar Design", timing: "2 mo" },
        { event: "Inventory Order", timing: "3 wks" },
        { event: "Opening" },
      ]}
      engageAt={4}
      insight={{
        text: "The rep who helps build the first drink menu becomes part of the concept. Everyone after that is competing against a relationship that started with tastings.",
      }}
      painPoints={[
        {
          icon: "lock",
          headline: "First distributor often becomes the default",
        },
        {
          icon: "network",
          headline: "Word of mouth is slow and incomplete",
        },
        {
          icon: "clock",
          headline: "Liquor licenses are public but scattered",
        },
      ]}
      dataSources={[
        "ABC Licenses",
        "Health Permits",
        "Business Filings",
        "Building Permits",
        "Instagram",
        "Local News",
      ]}
      useCases={[
        { icon: "calendar", title: "New License Monitoring" },
        { icon: "target", title: "Concept Filtering" },
        { icon: "chart", title: "Portfolio Matching" },
      ]}
      roiBreakeven={{ deals: 1, label: "account to break even" }}
      roiItems={[
        { label: "First-year purchases", value: "$20K-$100K" },
        { label: "Typical margin", value: "15-25%" },
        { label: "First-year profit", value: "$3K-$25K" },
      ]}
      faqs={[
        {
          question: "Do you track all license types?",
          answer:
            "We track common restaurant liquor license types including Type 41, 47, and 48 in California.",
        },
        {
          question: "Can I filter by concept?",
          answer:
            "Yes—filter for bar-forward concepts vs. restaurants-with-bar based on license type and other indicators.",
        },
      ]}
      finalHeadline="Get visibility into new accounts earlier"
    />
  );
}
