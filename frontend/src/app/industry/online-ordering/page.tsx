import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "Restaurant Leads for Online Ordering Platforms | OpeningSignal",
  description:
    "Get to new restaurants before they commit to your competitors. Find restaurants during their launch phase.",
};

export default function OnlineOrderingPage() {
  return (
    <IndustryPageTemplate
      headline="Sign Up Restaurants Before They Launch"
      badges={[
        { value: "4-8 weeks", label: "before tech decisions" },
        { value: "3-6", label: "sign-ups to break even" },
        { value: "Daily", label: "new filings" },
      ]}
      timelineSteps={[
        "Permits",
        "Buildout",
        "Tech Stack Selection",
        "Soft Launch",
        "Grand Opening",
      ]}
      engageAt={2}
      keyMetric={{ value: 4, suffix: " weeks", label: "lead time on average" }}
      painPoints={[
        {
          icon: "calendar",
          headline: "Miss the launch window, lose the account",
          tooltip: "The first platform gets the default — switching is rare.",
        },
        {
          icon: "users",
          headline: "Competing for attention after opening is brutal",
          tooltip: "Overwhelmed owners don't have time for sales calls.",
        },
        {
          icon: "clock",
          headline: "No systematic way to find pre-opening restaurants",
          tooltip: "You're reactive instead of proactive.",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Department Permits",
        "Building Permits",
        "ABC Licenses",
      ]}
      useCases={[
        { icon: "target", title: "Launch Partner Outreach" },
        { icon: "network", title: "Territory Coverage" },
        { icon: "chart", title: "Concept Matching" },
      ]}
      roiBreakeven={{ deals: 4, label: "sign-ups to break even" }}
      roiItems={[
        { label: "Commission per sign-up", value: "$200-$500" },
        { label: "Monthly revenue", value: "$500-$2K" },
        { label: "Annual cost", value: "$1,188" },
      ]}
      faqs={[
        {
          question: "How do I know if they'll do delivery?",
          answer:
            "Concept indicators help filter. Most new restaurants plan for delivery from day one — it's expected now.",
        },
        {
          question: "What's the lead time?",
          answer:
            "Typically 4-12 weeks from permit to opening. Health permits are closest to opening, building permits are earliest.",
        },
      ]}
      finalHeadline="Be their first delivery partner"
    />
  );
}
