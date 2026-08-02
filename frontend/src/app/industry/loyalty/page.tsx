import type { Metadata } from "next";
import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Restaurant Leads for Loyalty & Marketing Platforms | OpeningSignal",
  description:
    "Get in before competitors during soft launch planning. Find restaurants building their marketing strategy.",
  path: "/industry/loyalty",
  openGraphTitle: "Restaurant Leads for Loyalty & Marketing Platforms",
});

export default function LoyaltyPage() {
  return (
    <IndustryPageTemplate
      headline="Loyalty, Gift Cards & Retention Tools"
      badges={[
        { value: "0-2 mo", label: "post-opening" },
        { value: "2-4+ yrs", label: "customer lifetime" },
        { value: "$1.5-12K+", label: "LTV" },
      ]}
      strikeZone={{
        timing: "1-6 months post-opening",
        phase: "Growth & Retention",
        uxHook:
          "Find recently-opened restaurants ready for loyalty and gift cards",
        valueProposition:
          "Restaurants don't think about loyalty programs or gift cards until after they open and stabilize. We track new openings so you can reach them when retention and revenue tools actually make sense.",
        image: "/images/loyalty.jpg",
      }}
      timelineSteps={[
        { event: "Permits Filed", timing: "5 mo" },
        { event: "Buildout", timing: "3 mo" },
        { event: "Soft Launch", timing: "2 wks" },
        { event: "Opening" },
        { event: "Retention Phase", timing: "2 mo" },
        { event: "Growth Phase", timing: "3 mo" },
      ]}
      engageAt={4}
      insight={{
        text: "Two months after opening, the initial buzz fades and owners notice their regulars. That's when they start asking how to keep them coming back. Reach out then and you're solving a problem they just discovered.",
      }}
      painPoints={[
        {
          icon: "calendar",
          headline: "Post-opening, owners are focused on operations",
        },
        {
          icon: "users",
          headline: "Competing with integrated POS marketing tools",
        },
        {
          icon: "clock",
          headline: "Hard to find restaurants at the right stage",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Permits",
        "Building Permits",
        "Instagram",
        "Food Blogs",
        "Google Maps",
      ]}
      useCases={[
        { icon: "target", title: "New Opening Outreach" },
        { icon: "chart", title: "Gift Card Pitches" },
        { icon: "network", title: "Territory Coverage" },
      ]}
      roiBreakeven={{ deals: 1, label: "customer to break even" }}
      roiItems={[
        { label: "Monthly fee", value: "$50-$300" },
        { label: "Annual value", value: "$600-$3,600" },
        { label: "Lifetime value", value: "$1.5K-$12K+" },
      ]}
      faqs={[
        {
          question: "When do restaurants add loyalty or gift cards?",
          answer:
            "Usually 2-6 months after opening, once operations stabilize. That's when owners start thinking about growth tools.",
        },
        {
          question: "Can I filter by concept type?",
          answer:
            "Yes—full-service and fast-casual tend to be better fits for loyalty. You can filter by concept indicators.",
        },
      ]}
      finalHeadline="Find newly-opened restaurants ready for your tools"
    />
  );
}
