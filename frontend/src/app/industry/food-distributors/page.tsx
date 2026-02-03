import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title:
    "New Restaurant Leads for Food & Beverage Distributors | OpeningSignal",
  description:
    "Reach new restaurants before they've locked in their suppliers. Get leads during the permit and licensing phase.",
};

export default function FoodDistributorsPage() {
  return (
    <IndustryPageTemplate
      headline="Land New Accounts Before They Open"
      badges={[
        { value: "3-4 mo", label: "before opening" },
        { value: "$30-80K", label: "first-year value" },
        { value: "15-25%", label: "margin" },
      ]}
      strikeZone={{
        timing: "3-4 months pre-opening",
        phase: "Menu Development",
        uxHook: "Reach restaurants while they're choosing suppliers",
        valueProposition:
          "Chefs finalize menus and supplier relationships months before opening. We aggregate permits and filings into a single feed so you can find new restaurants during menu development—when supplier decisions are still being made.",
        image: "/images/food-distributors.jpg",
      }}
      timelineSteps={[
        { event: "Lease Signed", timing: "6-8 mo" },
        { event: "Menu Planning", timing: "4-5 mo" },
        { event: "Supplier Selection", timing: "3-4 mo" },
        { event: "Buildout", timing: "1-3 mo" },
        { event: "Soft Open" },
      ]}
      engageAt={2}
      insight={{
        text: "Chefs build recipes around their suppliers. Once a menu is locked in with specific ingredients and portion specs, switching distributors means rewriting the playbook.",
      }}
      painPoints={[
        {
          icon: "lock",
          headline: "Switching suppliers is painful once habits form",
        },
        {
          icon: "network",
          headline: "Referral networks miss new concepts",
        },
        {
          icon: "chart",
          headline: "Need more at-bats to hit quota",
        },
      ]}
      dataSources={[
        "Health Permits",
        "ABC Licenses",
        "Business Filings",
        "Building Permits",
        "Instagram",
        "Food Blogs",
      ]}
      useCases={[
        { icon: "target", title: "New Account Prospecting" },
        { icon: "network", title: "Route Planning" },
        { icon: "chart", title: "Concept Filtering" },
      ]}
      roiBreakeven={{ deals: 1, label: "account to break even" }}
      roiItems={[
        { label: "First-year purchases", value: "$30K-$80K+" },
        { label: "Typical margin", value: "15-25%" },
        { label: "Lifetime value", value: "$25K-$100K+" },
      ]}
      faqs={[
        {
          question: "How do I know what kind of restaurant it is?",
          answer:
            "We classify concepts using business names and permit data. You can filter by likely restaurant type.",
        },
        {
          question: "Can I filter by segment?",
          answer:
            "Yes—filter by geography, permit stage, and concept indicators to focus on your target accounts.",
        },
      ]}
      finalHeadline="Find new accounts earlier in the process"
    />
  );
}
