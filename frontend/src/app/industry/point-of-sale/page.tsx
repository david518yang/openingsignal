import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";

export const metadata = {
  title: "Restaurant Leads for POS Sales Teams | OpeningSignal",
  description:
    "Know about new restaurant openings in your territory before any other rep. Get early access to restaurant leads for POS sales.",
};

export default function PointOfSalePage() {
  return (
    <IndustryPageTemplate
      headline="Close More Deals by Getting There First"
      badges={[
        { value: "4-6 wks", label: "earlier access" },
        { value: "Daily", label: "permit updates" },
        { value: "1 deal", label: "to break even" },
      ]}
      strikeZone={{
        timing: "3 months pre-opening",
        phase: "Operations Planning",
        uxHook: "Find restaurants before they've chosen a POS",
        valueProposition:
          "POS decisions typically happen during buildout. We aggregate permit data so you can identify restaurants in your territory earlier, while they're still evaluating options.",
        image: "/images/point-of-sale.jpg",
      }}
      timelineSteps={[
        { event: "Business Filing", timing: "5-6 mo" },
        { event: "Permits", timing: "4-5 mo" },
        { event: "Buildout", timing: "2-4 mo" },
        { event: "POS Selection", timing: "1-2 mo" },
        { event: "Training", timing: "2-4 wks" },
        { event: "Opening" },
      ]}
      engageAt={3}
      insight={{
        text: "Owners research POS systems while waiting for permits, not during the chaos of opening week. The rep who demos during buildout is the one they remember.",
      }}
      painPoints={[
        {
          icon: "clock",
          headline: "Manual prospecting takes hours each week",
        },
        {
          icon: "calendar",
          headline: "By grand opening, many have already signed",
        },
        {
          icon: "users",
          headline: "Multiple reps competing for every new restaurant",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Building Permits",
        "Health Permits",
        "ABC Licenses",
        "Instagram",
        "Google Maps",
      ]}
      useCases={[
        { icon: "chart", title: "Daily Territory Check" },
        { icon: "target", title: "Outreach Planning" },
        { icon: "network", title: "Territory Coverage" },
      ]}
      roiBreakeven={{ deals: 1, label: "deal to break even" }}
      roiItems={[
        { label: "Commission per deal", value: "$400-$1,500+" },
        { label: "Time saved", value: "5-10 hrs/week" },
      ]}
      faqs={[
        {
          question: "How is this different from lead lists?",
          answer:
            "Lead lists are typically stale. We update daily from public records as permits are filed.",
        },
        {
          question: "What if the owner isn't listed?",
          answer:
            "We pull from multiple public sources. Contact availability varies by permit type and jurisdiction.",
        },
      ]}
      finalHeadline="Spend less time finding leads, more time closing"
    />
  );
}
