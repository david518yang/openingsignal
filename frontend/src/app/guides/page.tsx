import type { Metadata } from "next";
import Link from "next/link";
import { ContentShell, PageIntro } from "@/components/content/ContentPage";
import { GUIDES, guidePath } from "@/lib/guides";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Guides for Reps Who Sell to New Restaurants | OpeningSignal",
  description:
    "How to find restaurants before they open, what pre-opening leads are, and how to sell to new restaurants. Written for POS, distribution and equipment sales reps.",
  path: "/guides",
  openGraphTitle: "Guides for reps who sell to new restaurants",
});

export default function GuidesHubPage() {
  return (
    <ContentShell>
      <PageIntro
        h1="Guides for reps who sell to new restaurants"
        answer="Which public records find restaurants before they open, when each vendor gets picked, and how real Toast and Square deals from OpeningSignal leads moved from first record to won."
      />
      <ul className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
        {GUIDES.map((guide) => (
          <li key={guide.slug} className="py-5">
            <Link href={guidePath(guide.slug)} className="font-semibold hover:underline">{guide.h1}</Link>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{guide.metaDescription}</p>
          </li>
        ))}
      </ul>
    </ContentShell>
  );
}
