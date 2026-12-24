import type { Metadata } from "next";
import Header from "@/components/landing/Header";
import ScheduledCard from "@/components/demo/ScheduledCard";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...createPageMetadata({
    title: "Demo Scheduled | OpeningSignal",
    description: "Your OpeningSignal demo is scheduled.",
    path: "/demo/scheduled",
  }),
  robots: { index: false },
};

export default function DemoScheduledPage() {
  return (
    <div className="min-h-screen bg-[#f6f1e9] text-[#17211c]">
      <Header hasBanner={false} />
      <main className="grid min-h-screen place-items-center px-5 pb-16 pt-28">
        <ScheduledCard />
      </main>
    </div>
  );
}
