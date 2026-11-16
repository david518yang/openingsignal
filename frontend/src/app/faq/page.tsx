import type { Metadata } from "next";
import {
  ContentShell,
  EndCta,
  FaqList,
  PageIntro,
  RelatedLinks,
  faqStructuredData,
} from "@/components/content/ContentPage";
import { COMPETITORS, comparePath } from "@/lib/competitors";
import { GUIDES, guidePath } from "@/lib/guides";
import { createPageMetadata } from "@/lib/site-metadata";
import { SITE_FAQS } from "@/lib/site-faq";

export const metadata: Metadata = createPageMetadata({
  title: "OpeningSignal FAQ: Pre-Opening Restaurant Leads, Sources, Pricing | OpeningSignal",
  description:
    "Answers about OpeningSignal: where pre-opening restaurant leads come from, what a lead includes, coverage, pricing, CRM push and how it compares.",
  path: "/faq",
  openGraphTitle: "OpeningSignal FAQ",
});

const structuredData = { "@context": "https://schema.org", ...faqStructuredData(SITE_FAQS) };

export default function FaqPage() {
  return (
    <ContentShell structuredData={structuredData}>
      <PageIntro
        h1="Frequently asked questions"
        answer="OpeningSignal finds restaurants before they open, from permits, filings and liquor licenses, so vendor sales teams reach owners first. Here is how it works, what it covers and what it costs."
      />
      <FaqList faqs={SITE_FAQS} heading="Questions" />
      <EndCta />
      <RelatedLinks
        links={[
          ...GUIDES.map((guide) => ({ href: guidePath(guide.slug), label: guide.label })),
          ...COMPETITORS.map((competitor) => ({ href: comparePath(competitor.slug), label: competitor.h1 })),
        ]}
      />
    </ContentShell>
  );
}
