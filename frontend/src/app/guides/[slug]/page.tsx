import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ContentShell,
  EndCta,
  FaqList,
  PageIntro,
  RelatedLinks,
  SimpleTable,
  faqStructuredData,
} from "@/components/content/ContentPage";
import { BuyingWindow, FieldPhoto, LeadAnatomy } from "@/components/content/GuideParts";
import { COMPETITORS, comparePath } from "@/lib/competitors";
import { GUIDE_PHOTOS } from "@/lib/guide-photos";
import { getGuide, GUIDES, guidePath } from "@/lib/guides";
import { absoluteUrl, createPageMetadata, SITE_NAME } from "@/lib/site-metadata";

export const dynamicParams = false;

type Params = { params: { slug: string } };

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const guide = getGuide(params.slug);
  if (!guide) return {};
  return createPageMetadata({
    title: guide.metaTitle,
    description: guide.metaDescription,
    path: guidePath(guide.slug),
    openGraphTitle: guide.h1,
  });
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function GuidePage({ params }: Params) {
  const guide = getGuide(params.slug);
  if (!guide) notFound();

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guide.h1,
        description: guide.metaDescription,
        dateModified: guide.updated,
        mainEntityOfPage: absoluteUrl(guidePath(guide.slug)),
        author: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
        publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
      },
      faqStructuredData(guide.faqs),
    ],
  };

  const related = [
    ...GUIDES.filter((other) => other.slug !== guide.slug).map((other) => ({ href: guidePath(other.slug), label: other.label })),
    { href: comparePath(COMPETITORS[0].slug), label: `OpeningSignal vs ${COMPETITORS[0].name}` },
    { href: "/faq", label: "FAQ" },
  ];

  return (
    <ContentShell structuredData={structuredData}>
      <PageIntro h1={guide.h1} answer={guide.answer} meta={`Updated ${dateFormat.format(new Date(guide.updated))}`} />
      {guide.hero ? <FieldPhoto id={guide.hero.id} caption={guide.hero.caption} priority /> : null}
      {guide.sections.map((section) => (
        <section key={section.heading} className="mt-12 flow-root">
          <h2 className="text-[1.375rem] font-semibold tracking-tight">{section.heading}</h2>
          {section.photo && GUIDE_PHOTOS[section.photo.id].height > GUIDE_PHOTOS[section.photo.id].width ? (
            <FieldPhoto id={section.photo.id} caption={section.photo.caption} />
          ) : null}
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-3 leading-relaxed text-slate-700">{paragraph}</p>
          ))}
          {section.photo && GUIDE_PHOTOS[section.photo.id].height <= GUIDE_PHOTOS[section.photo.id].width ? (
            <FieldPhoto id={section.photo.id} caption={section.photo.caption} />
          ) : null}
          {section.bullets ? (
            <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          ) : null}
          {section.table ? <SimpleTable rows={section.table} caption={section.heading} /> : null}
          {section.buyingWindow ? <BuyingWindow highlight={section.buyingWindow} /> : null}
          {section.leadExample ? <LeadAnatomy industrySlug={section.leadExample} /> : null}
        </section>
      ))}
      <FaqList faqs={guide.faqs} />
      <EndCta />
      <RelatedLinks links={related} />
    </ContentShell>
  );
}
