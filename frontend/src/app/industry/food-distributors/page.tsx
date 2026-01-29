import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "New Restaurant Leads for Food & Beverage Distributors | OpeningSignal",
  description:
    "Reach new restaurants before they've locked in their suppliers. Get leads during the permit and licensing phase.",
};

export default function FoodDistributorsPage() {
  return (
    <IndustryPageTemplate
      headline="Land New Accounts Before They Open"
      badges={[
        { value: "2-4 months", label: "before supplier lock-in" },
        { value: "$30K-80K", label: "first-year purchases" },
        { value: "15-25%", label: "margin opportunity" },
      ]}
      timelineSteps={[
        "Lease Signed",
        "Menu Planning",
        "Supplier Selection",
        "Buildout",
        "Soft Open",
      ]}
      engageAt={1}
      keyMetric={{ value: 25, suffix: "K+", label: "lifetime value per account" }}
      painPoints={[
        {
          icon: "lock",
          headline: "Once they have a supplier, switching is painful",
          tooltip: "The best time to win an account is before habits form.",
        },
        {
          icon: "network",
          headline: "Your referral network only goes so far",
          tooltip: "Every gap in your network is a deal going to Sysco.",
        },
        {
          icon: "chart",
          headline: "You need more at-bats to hit your number",
          tooltip: "Distribution is a volume game — more leads, more wins.",
        },
      ]}
      dataSources={[
        "Health Dept Plan Reviews",
        "ABC License Applications",
        "Business Filings",
        "Building Permits",
      ]}
      useCases={[
        { icon: "target", title: "New Account Prospecting" },
        { icon: "network", title: "Route Planning" },
        { icon: "chart", title: "Concept Targeting" },
      ]}
      roiBreakeven={{ deals: 1, label: "account pays for years" }}
      roiItems={[
        { label: "First-year purchases", value: "$30K-$80K" },
        { label: "Your margin", value: "15-25%" },
        { label: "Lifetime value", value: "$25K-$100K+" },
      ]}
      faqs={[
        {
          question: "How do I know what kind of restaurant it is?",
          answer:
            "We use concept indicators from business names and AI classification to help you understand what type of restaurant is opening.",
        },
        {
          question: "We focus on a specific segment — can I filter?",
          answer:
            "Yes, you can filter by concept type, geography, permit type, and more to find restaurants that match your specialty.",
        },
      ]}
      finalHeadline="Your competitors are driving past new restaurants they don't know exist"
    />
  );
}
