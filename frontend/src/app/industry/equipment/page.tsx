import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "Restaurant Leads for Equipment & Supply Sales | OpeningSignal",
  description:
    "Find restaurants during construction when they're making $50k-200k in equipment decisions. Get leads from building permits.",
};

export default function EquipmentPage() {
  return (
    <IndustryPageTemplate
      headline="Sell During the Buildout — Not After"
      badges={[
        { value: "$50K-200K", label: "equipment decisions" },
        { value: "3-6 months", label: "before opening" },
        { value: "5-15%", label: "commission rate" },
      ]}
      timelineSteps={[
        "Building Permit",
        "Design",
        "Equipment Spec",
        "Purchase",
        "Install",
        "Opening",
      ]}
      engageAt={2}
      keyMetric={{ value: 1, suffix: " deal", label: "pays for years of access" }}
      painPoints={[
        {
          icon: "target",
          headline: "Equipment is a one-time purchase",
          tooltip: "Miss the opening window, wait years for replacement cycle.",
        },
        {
          icon: "clock",
          headline: "Big-ticket sales take time",
          tooltip: "You need 3-4 months runway to close equipment deals.",
        },
        {
          icon: "network",
          headline: "Waiting for contractor referrals isn't a strategy",
          tooltip: "Referrals are inconsistent — you're leaving money on the table.",
        },
      ]}
      dataSources={[
        "Commercial Kitchen Permits",
        "Tenant Improvement Permits",
        "Health Dept Plan Reviews",
        "Building Permits",
      ]}
      useCases={[
        { icon: "chart", title: "Early Pipeline Building" },
        { icon: "target", title: "Permit Research" },
        { icon: "network", title: "Competitive Intelligence" },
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
            "We surface permits 3-6 months before opening, typically within 24-48 hours of filing.",
        },
        {
          question: "Do you have contractor information?",
          answer:
            "When contractor info is in the permit record, yes. We capture GC and architect details when available.",
        },
      ]}
      finalHeadline="The permit was filed yesterday. Do you know about it?"
    />
  );
}
