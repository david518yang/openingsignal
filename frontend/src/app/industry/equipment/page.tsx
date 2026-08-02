import type { Metadata } from "next";
import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Restaurant Leads for Equipment & Supply Sales | OpeningSignal",
  description:
    "Find restaurants during construction when they're making $50k-200k in equipment decisions. Get leads from building permits.",
  path: "/industry/equipment",
  openGraphTitle: "Restaurant Leads for Equipment & Supply Sales",
});

export default function EquipmentPage() {
  return (
    <IndustryPageTemplate
      headline="Sell During the Buildout, Not After"
      badges={[
        { value: "$50-200K", label: "equipment spend" },
        { value: "4-6 mo", label: "before opening" },
        { value: "5-15%", label: "commission" },
      ]}
      strikeZone={{
        timing: "4-6 months pre-opening",
        phase: "Construction Phase",
        uxHook: "Find restaurants during kitchen buildout",
        valueProposition:
          "Equipment specs get locked in during construction. Building permits tell you who's building a commercial kitchen, and we aggregate them so you can find these opportunities earlier.",
        image: "/images/equipment.jpg",
      }}
      timelineSteps={[
        { event: "Permits Filed", timing: "6 mo" },
        { event: "Kitchen Design", timing: "5 mo" },
        { event: "Equipment Spec", timing: "3 mo" },
        { event: "Purchase Order", timing: "2 mo" },
        { event: "Installation", timing: "1 mo" },
        { event: "Opening" },
      ]}
      engageAt={3}
      insight={{
        text: "Once the architect draws the hood vents and floor drains, the equipment package is locked. Your window closes when concrete is poured.",
      }}
      painPoints={[
        {
          icon: "target",
          headline: "Equipment is a one-time purchase window",
        },
        {
          icon: "clock",
          headline: "Big-ticket sales need months of runway",
        },
        {
          icon: "network",
          headline: "Contractor referrals are inconsistent",
        },
      ]}
      dataSources={[
        "Kitchen Permits",
        "TI Permits",
        "Health Permits",
        "Building Permits",
        "Instagram",
        "Local News",
      ]}
      useCases={[
        { icon: "chart", title: "Pipeline Building" },
        { icon: "target", title: "Permit Monitoring" },
        { icon: "network", title: "Territory Coverage" },
      ]}
      roiBreakeven={{ deals: 1, label: "deal to break even" }}
      roiItems={[
        { label: "Equipment package", value: "$50K-$200K" },
        { label: "Commission rate", value: "5-15%" },
        { label: "Per deal", value: "$2.5K-$30K" },
      ]}
      faqs={[
        {
          question: "How early do you see building permits?",
          answer:
            "Typically 3-6 months before opening, within 24-48 hours of public filing.",
        },
        {
          question: "Do you have contractor information?",
          answer:
            "When it's included in the permit record, yes. Availability varies by jurisdiction.",
        },
      ]}
      finalHeadline="Find commercial kitchen projects earlier"
    />
  );
}
