import type { Metadata } from "next";
import IndustryPageTemplate from "@/components/landing/IndustryPageTemplate";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Restaurant Leads for Online Ordering Platforms | OpeningSignal",
  description:
    "Get to new restaurants before they commit to your competitors. Find restaurants during their launch phase.",
  path: "/industry/online-ordering",
  openGraphTitle: "Restaurant Leads for Online Ordering Platforms",
});

export default function OnlineOrderingPage() {
  return (
    <IndustryPageTemplate
      headline="Sign Up Restaurants Before They Launch"
      badges={[
        { value: "4-8 wks", label: "before tech decisions" },
        { value: "3-6", label: "sign-ups to ROI" },
        { value: "Daily", label: "new filings" },
      ]}
      strikeZone={{
        timing: "Pre-opening to 3 months post",
        phase: "Launch & Early Operations",
        uxHook: "Find restaurants before and after they open",
        valueProposition:
          "Many restaurants add online ordering after opening once they've stabilized operations. We track both pre opening permits and recently opened locations, so you can reach them at either stage.",
        image: "/images/online-ordering.jpg",
      }}
      timelineSteps={[
        { event: "Permits Filed", timing: "5 mo" },
        { event: "Buildout", timing: "3 mo" },
        { event: "Opening" },
        { event: "Stabilizing", timing: "2 mo" },
        { event: "Adding Delivery" },
      ]}
      engageAt={4}
      insight={{
        text: "Most restaurants open without delivery. Around month two, when the initial buzz fades, owners start asking how to reach more customers. That's your window, and most platforms miss it.",
      }}
      painPoints={[
        {
          icon: "calendar",
          headline: "Hard to know when a restaurant just opened",
        },
        {
          icon: "users",
          headline: "Competing for attention with other platforms",
        },
        {
          icon: "clock",
          headline: "No systematic way to find new restaurants",
        },
      ]}
      dataSources={[
        "Business Filings",
        "Health Permits",
        "Building Permits",
        "ABC Licenses",
        "Instagram",
        "Food Blogs",
      ]}
      useCases={[
        { icon: "target", title: "Launch Partner Outreach" },
        { icon: "network", title: "Territory Coverage" },
        { icon: "chart", title: "Concept Filtering" },
      ]}
      roiBreakeven={{ deals: 4, label: "sign-ups to break even" }}
      roiItems={[
        { label: "Commission per sign-up", value: "$200-$500" },
        { label: "Monthly recurring", value: "$500-$2K" },
      ]}
      faqs={[
        {
          question: "How do I know if they'll do delivery?",
          answer:
            "Most new restaurants plan for delivery from day one. You can filter by concept type to focus on best-fit accounts.",
        },
        {
          question: "What's the typical lead time?",
          answer:
            "4-12 weeks from permit to opening. Health permits are closest to opening; building permits are earliest.",
        },
      ]}
      finalHeadline="Find new restaurants ready to add online ordering"
    />
  );
}
