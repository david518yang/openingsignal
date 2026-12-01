import type { Metadata } from "next";
import Link from "next/link";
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
import { coverageStatusCopy } from "../../coverage-groups";
import {
  coverageMetroPath,
  coverageMetros,
  coverageStatePath,
  getCoverageMetro,
  metroCountLine,
  metroFaqs,
  metroH1,
  metroIntro,
  metroMetaDescription,
  metroMetaTitle,
  metroPlace,
  metroZipRows,
  metrosForState,
  withLiveCounts,
} from "../../coverage-states";
import { liveLeadCounts } from "../../live-lead-counts";
import { absoluteUrl, createPageMetadata } from "@/lib/site-metadata";

export const dynamicParams = false;

// Lead counts come from prod once a day; areas stay static.
export const revalidate = 86400;

type Params = { params: { state: string; metro: string } };

export function generateStaticParams() {
  return coverageMetros().map((metro) => ({ state: metro.state.slug, metro: metro.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const metro = getCoverageMetro(params.state, params.metro);

  if (!metro) return {};

  return createPageMetadata({
    title: metroMetaTitle(metro),
    description: metroMetaDescription(metro),
    path: coverageMetroPath(metro.state.slug, metro.slug),
    openGraphTitle: metroH1(metro),
  });
}

export default async function CoverageMetroPage({ params }: Params) {
  const baseMetro = getCoverageMetro(params.state, params.metro);

  if (!baseMetro) notFound();

  const [area] = withLiveCounts([baseMetro.area], await liveLeadCounts());
  const metro = { ...baseMetro, area };
  const place = metroPlace(area);
  const faqs = metroFaqs(metro);
  const statePath = coverageStatePath(metro.state.slug);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Coverage", item: absoluteUrl("/coverage") },
          { "@type": "ListItem", position: 2, name: metro.state.label, item: absoluteUrl(statePath) },
          {
            "@type": "ListItem",
            position: 3,
            name: area.name,
            item: absoluteUrl(coverageMetroPath(metro.state.slug, metro.slug)),
          },
        ],
      },
      faqStructuredData(faqs),
    ],
  };

  const related = [
    { href: statePath, label: `New restaurants in ${metro.state.label}` },
    ...metrosForState(metro.state).flatMap((other) =>
      other.slug === metro.slug
        ? []
        : [{ href: coverageMetroPath(metro.state.slug, other.slug), label: `New restaurants in ${other.area.name}` }],
    ),
    { href: "/coverage", label: "Coverage map" },
  ];

  return (
    <ContentShell structuredData={structuredData}>
      <PageIntro h1={metroH1(metro)} answer={metroIntro(metro)} meta={metroCountLine(area) ?? undefined} />

      <section className="mt-12 flow-root">
        <h2 className="text-[1.375rem] font-semibold tracking-tight">Cities and ZIP codes we cover in {place}</h2>
        <SimpleTable rows={metroZipRows(area)} />
        <p className="mt-3 leading-relaxed text-slate-700">
          {coverageStatusCopy[area.status]}. Records refresh: {area.refresh.toLowerCase()}. See these ZIP codes on the{" "}
          <Link className="font-medium text-[#157a45] underline underline-offset-2" href="/coverage">
            coverage map
          </Link>
          .
        </p>
      </section>

      <section className="mt-12 flow-root">
        <h2 className="text-[1.375rem] font-semibold tracking-tight">How OpeningSignal finds new restaurants in {place}</h2>
        <p className="mt-3 leading-relaxed text-slate-700">
          A restaurant files permits and license applications months before it opens. We check those records for{" "}
          {place} every day, match them to a business, and list it as a pre-opening lead with the record that shows it.
          You pick the ZIP codes you sell into, and new openings in them reach you as we find them.
        </p>
      </section>

      <FaqList faqs={faqs} />
      <EndCta />
      <RelatedLinks links={related} />
    </ContentShell>
  );
}
