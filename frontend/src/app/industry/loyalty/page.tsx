import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "Restaurant Leads for Loyalty & Marketing Platforms | OpeningSignal",
  description:
    "Get in before competitors during soft launch planning. Find restaurants building their marketing strategy.",
};

export default function LoyaltyPage() {
  return (
    <IndustryPageTemplate
      headline="Help Restaurants Launch with a Marketing Strategy"
      badges={[
        { value: "4-8 weeks", label: "before soft launch" },
        { value: "2-4+ years", label: "customer lifetime" },
        { value: "$1.5K-12K+", label: "LTV per customer" },
      ]}
      timelineSteps={[
        "Permits",
        "Buildout",
        "Brand Development",
        "Soft Launch",
        "Marketing Push",
        "Growth",
      ]}
      engageAt={2}
      keyMetric={{ value: 4, suffix: "+", label: "year customer lifetime" }}
      painPoints={[
        {
          icon: "calendar",
          headline: "After opening, they're focused on operations",
          tooltip: "Hard to get attention when they're putting out fires daily.",
        },
        {
          icon: "users",
          headline: "Competing with integrated POS marketing",
          tooltip: "Need to get there before they default to their POS provider.",
        },
        {
          icon: "clock",
          headline: "No way to find restaurants planning their launch",
          tooltip: "You miss the window when marketing decisions are being made.",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Department Permits",
        "Building Permits",
        "Social Media Signals",
      ]}
      useCases={[
        { icon: "target", title: "Soft Launch Partnerships" },
        { icon: "chart", title: "Opening Campaign" },
        { icon: "network", title: "Integration Selling" },
      ]}
      roiBreakeven={{ deals: 1, label: "customer to break even" }}
      roiItems={[
        { label: "Monthly fee", value: "$50-$300" },
        { label: "Annual value", value: "$600-$3,600" },
        { label: "LTV", value: "$1.5K-$12K+" },
      ]}
      faqs={[
        {
          question: "When do restaurants start thinking about marketing?",
          answer:
            "Usually 4-8 weeks before soft launch, when they're finalizing their brand and planning their opening strategy.",
        },
        {
          question: "Can I filter for concepts that need loyalty?",
          answer:
            "Yes, full-service and fast-casual concepts are ideal for loyalty programs. QSR typically uses simpler solutions.",
        },
      ]}
      finalHeadline="Be part of their launch story"
    />
  );
}
