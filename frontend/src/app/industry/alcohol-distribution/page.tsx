import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "New Restaurant Leads for Alcohol Distributors | OpeningSignal",
  description:
    "Reach restaurants when they're building their bar program. Get leads during the liquor license phase.",
};

export default function AlcoholDistributionPage() {
  return (
    <IndustryPageTemplate
      headline="Reach Them While Building the Bar Program"
      badges={[
        { value: "2-3 months", label: "before beverage lock-in" },
        { value: "$20K-100K", label: "first-year purchases" },
        { value: "10+ years", label: "account lifetime" },
      ]}
      timelineSteps={[
        "Lease",
        "ABC Application",
        "Menu Planning",
        "Bar Design",
        "Inventory",
        "Opening",
      ]}
      engageAt={1}
      keyMetric={{ value: 10, suffix: "+", label: "year relationships" }}
      painPoints={[
        {
          icon: "lock",
          headline: "Once they have a distributor, you're the backup",
          tooltip: "First relationship wins. Second place gets calls when there's a problem.",
        },
        {
          icon: "network",
          headline: "Word of mouth is slow and incomplete",
          tooltip: "You're missing accounts daily that your network doesn't know about.",
        },
        {
          icon: "clock",
          headline: "Liquor licenses are public but hard to track",
          tooltip: "Manual searches don't scale — you need automation.",
        },
      ]}
      dataSources={[
        "ABC License Applications",
        "Health Dept Plan Reviews",
        "Business Filings",
        "Building Permits",
      ]}
      useCases={[
        { icon: "calendar", title: "New License Alerts" },
        { icon: "target", title: "Concept Targeting" },
        { icon: "chart", title: "Portfolio Matching" },
      ]}
      roiBreakeven={{ deals: 1, label: "account covers years of cost" }}
      roiItems={[
        { label: "First-year purchases", value: "$20K-$100K" },
        { label: "Your margin", value: "15-25%" },
        { label: "First-year profit", value: "$3K-$25K" },
      ]}
      faqs={[
        {
          question: "Do you track all license types?",
          answer:
            "Yes, we track Type 41, 47, 48, and other common restaurant liquor license types in California.",
        },
        {
          question: "Can I filter by concept?",
          answer:
            "Yes, you can filter for bar-forward concepts vs. restaurants-with-bar to match your portfolio focus.",
        },
      ]}
      finalHeadline="Their first distributor usually becomes their only distributor"
    />
  );
}
