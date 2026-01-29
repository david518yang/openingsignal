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
        { value: "4-6 weeks", label: "earlier than competitors" },
        { value: "Daily", label: "permit updates" },
        { value: "1 deal", label: "to break even" },
      ]}
      timelineSteps={[
        "Business Filing",
        "Permits",
        "Buildout",
        "POS Selection",
        "Training",
        "Opening",
      ]}
      engageAt={3}
      keyMetric={{ value: 5, suffix: "-10 hrs", label: "saved weekly on prospecting" }}
      painPoints={[
        {
          icon: "clock",
          headline: "5-10 hours/week on manual prospecting",
          tooltip: "Googling, checking Yelp, driving around looking for construction signs.",
        },
        {
          icon: "calendar",
          headline: "By the time you find them, it's too late",
          tooltip: "Grand opening = deal lost. They've already signed with someone else.",
        },
        {
          icon: "users",
          headline: "Someone else always gets there first",
          tooltip: "3-5 reps competing for every new restaurant in your territory.",
        },
      ]}
      dataSources={[
        "Secretary of State Filings",
        "Building Permits",
        "Health Department Permits",
        "ABC Liquor Licenses",
      ]}
      useCases={[
        { icon: "chart", title: "Morning Check-In" },
        { icon: "target", title: "Outreach Prep" },
        { icon: "network", title: "Territory Planning" },
      ]}
      roiBreakeven={{ deals: 1, label: "deal to break even" }}
      roiItems={[
        { label: "Commission per deal", value: "$400-$1,500" },
        { label: "Annual cost", value: "$1,188" },
        { label: "Time saved", value: "5-10 hrs/week" },
      ]}
      faqs={[
        {
          question: "How is this different from lead lists?",
          answer:
            "Lead lists are stale the day you buy them. OpeningSignal updates daily from public records, so you see restaurants as soon as they file.",
        },
        {
          question: "What if the owner isn't listed?",
          answer:
            "We pull from multiple enrichment sources including business filings, permit applications, and liquor license records to find owner and contact information.",
        },
      ]}
      finalHeadline="Your competitor is already looking for this tool"
    />
  );
}
