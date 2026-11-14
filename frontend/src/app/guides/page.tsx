import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContentShell, PageIntro } from "@/components/content/ContentPage";
import { GUIDE_PHOTOS } from "@/lib/guide-photos";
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
        answer="How to find restaurants before they open, which public records to watch, and when to reach out for each product."
      />
      <ul className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
        {GUIDES.map((guide) => {
          const photo = guide.hero ? GUIDE_PHOTOS[guide.hero.id] : null;
          return (
            <li key={guide.slug} className="flex gap-4 py-5">
              {photo ? (
                <Image
                  src={photo.src}
                  width={photo.width}
                  height={photo.height}
                  alt=""
                  sizes="112px"
                  className="h-20 w-28 shrink-0 rounded-lg object-cover"
                />
              ) : null}
              <div className="min-w-0">
                <Link href={guidePath(guide.slug)} className="font-semibold hover:underline">{guide.h1}</Link>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{guide.metaDescription}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </ContentShell>
  );
}
