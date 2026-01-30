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
        { value: "2 mo", label: "before opening" },
        { value: "3-5+ yrs", label: "customer lifetime" },
        { value: "$2-10K+", label: "LTV" },
      ]}
      strikeZone={{
        timing: "2 months pre-opening",
        phase: "Hiring Phase",
        uxHook: "Find restaurants as they start hiring staff",
        valueProposition: "Payroll decisions happen during the hiring phase. We track permits so you can identify restaurants in buildout—before they default to their accountant's suggestion or bundle with POS.",
        image: "/images/payroll.jpg",
      }}
      timelineSteps={[
        { event: "Permits", timing: "4-6 mo" },
        { event: "Construction", timing: "2-4 mo" },
        { event: "Hiring", timing: "4-8 wks" },
        { event: "Payroll Setup", timing: "2-4 wks" },
        { event: "Training", timing: "1-2 wks" },
        { event: "Opening" },
      ]}
      engageAt={2}
      insight={{
        text: "Restaurant owners dread payroll setup. Whoever makes it painless during the hiring scramble earns loyalty—because they'll never want to migrate again.",
      }}
      painPoints={[
        {
          icon: "clock",
          headline: "By opening day, they've usually chosen",
        },
        {
          icon: "users",
          headline: "Competing with bundled POS solutions",
        },
        {
          icon: "calendar",
          headline: "No easy way to find restaurants that are hiring",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Permits",
        "Building Permits",
        "ABC Licenses",
        "Instagram",
        "Job Postings",
      ]}
      useCases={[
        { icon: "target", title: "Hiring Phase Outreach" },
        { icon: "chart", title: "Bundle Positioning" },
        { icon: "network", title: "Territory Coverage" },
      ]}
      roiBreakeven={{ deals: 1, label: "customer to break even" }}
      roiItems={[
        { label: "Monthly fee", value: "$50-$200" },
        { label: "Annual value", value: "$600-$2,400" },
        { label: "Lifetime value", value: "$2K-$10K+" },
      ]}
      faqs={[
        {
          question: "How early can I reach them?",
          answer:
            "Typically 4-12 weeks before opening, during construction. Building permits give you the earliest signal.",
        },
        {
          question: "Do you have employee count estimates?",
          answer:
            "Not directly, but concept type helps estimate—QSR runs leaner than full-service with a bar.",
        },
      ]}
      finalHeadline="Reach restaurants before their first payroll"
    />
  );
}
