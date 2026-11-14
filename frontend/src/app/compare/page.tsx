import type { Metadata } from "next";
import Link from "next/link";
import { ContentShell, PageIntro } from "@/components/content/ContentPage";
import { COMPETITORS, comparePath } from "@/lib/competitors";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Pre-Opening Restaurant Lead Sources Compared | OpeningSignal",
  description:
    "OpeningSignal compared with DineTracer, RestoSignals, Restaurant Pipeline, PourWire and purchased restaurant lead lists: sources, pricing, coverage and contacts.",
  path: "/compare",
  openGraphTitle: "Pre-opening restaurant lead sources compared",
});

export default function CompareHubPage() {
  return (
    <ContentShell>
      <PageIntro
        h1="Pre-opening restaurant lead sources compared"
        answer="Pre-opening lead tools differ in what a lead is, which records they read, and how they charge. These pages compare OpeningSignal with each option, using each company's public site."
      />
      <ul className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
        {COMPETITORS.map((competitor) => (
          <li key={competitor.slug} className="py-4">
            <Link href={comparePath(competitor.slug)} className="font-semibold hover:underline">{competitor.h1}</Link>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{competitor.answer}</p>
          </li>
        ))}
      </ul>
    </ContentShell>
  );
}
