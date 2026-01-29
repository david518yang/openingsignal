import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "Restaurant Leads for Payroll Providers | OpeningSignal",
  description:
    "Reach restaurant owners during their hiring phase. Get leads before they commit to a payroll provider.",
};

export default function PayrollPage() {
  return (
    <IndustryPageTemplate
      headline="Reach Owners During Their First Hiring Wave"
      badges={[
        { value: "4-6 weeks", label: "before payroll setup" },
        { value: "3-5+ years", label: "customer lifetime" },
        { value: "$2K-10K+", label: "LTV per customer" },
      ]}
      timelineSteps={[
        "Permits",
        "Construction",
        "Hiring",
        "Payroll Setup",
        "Training",
        "Opening",
      ]}
      engageAt={2}
      keyMetric={{ value: 5, suffix: "+", label: "year customer lifetime" }}
      painPoints={[
        {
          icon: "clock",
          headline: "By opening day, they've already chosen",
          tooltip: "Payroll is set up in advance — you need to be there during hiring.",
        },
        {
          icon: "users",
          headline: "Competing with bundled POS solutions",
          tooltip: "Need to get there before they commit to integrated payroll.",
        },
        {
          icon: "calendar",
          headline: "No way to find restaurants that are actively hiring",
          tooltip: "Reactive prospecting means missing the window.",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Department Permits",
        "Building Permits",
        "ABC Licenses",
      ]}
      useCases={[
        { icon: "target", title: "Hiring Phase Targeting" },
        { icon: "chart", title: "Bundle Pitching" },
        { icon: "network", title: "Hospitality Specialization" },
      ]}
      roiBreakeven={{ deals: 1, label: "customer to break even" }}
      roiItems={[
        { label: "Monthly fee", value: "$50-$200" },
        { label: "Annual value", value: "$600-$2,400" },
        { label: "LTV", value: "$2K-$10K+" },
      ]}
      faqs={[
        {
          question: "How early can I reach them?",
          answer:
            "4-12 weeks before opening, during the construction and hiring phase. Building permits give you the earliest signal.",
        },
        {
          question: "Do you have employee count estimates?",
          answer:
            "Concept type helps estimate staffing needs — QSR runs leaner than full-service with a full bar program.",
        },
      ]}
      finalHeadline="Be set up before their first payroll run"
    />
  );
}
