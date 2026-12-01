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
import { absoluteUrl, createPageMetadata } from "@/lib/site-metadata";
import {
  coverageMetroPath,
  coverageStatePath,
  coverageStates,
  getCoverageState,
  metrosForState,
  stateAreaRows,
  stateCountLine,
  stateFaqs,
  stateH1,
  stateIntro,
  stateLeadTotals,
  stateMetaDescription,
  stateMetaTitle,
  stateStatusLines,
  withLiveCounts,
} from "../coverage-states";
import { visibleLeadRows } from "../live-lead-counts";
import { coverageAreas } from "@/components/landing/coverage-data";
import { countLeadsByArea } from "@/lib/coverage-live-counts";

export const dynamicParams = false;

// Lead counts come from prod once a day; areas stay static.
export const revalidate = 86400;

type Params = { params: { state: string } };

export function generateStaticParams() {
  return coverageStates().map((state) => ({ state: state.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const state = getCoverageState(params.state);

  if (!state) return {};

  return createPageMetadata({
    title: stateMetaTitle(state),
    description: stateMetaDescription(state),
    path: coverageStatePath(state.slug),
    openGraphTitle: stateH1(state),
  });
}

export default async function CoverageStatePage({ params }: Params) {
  const baseState = getCoverageState(params.state);

  if (!baseState) notFound();

  const rows = await visibleLeadRows();
  const now = new Date();
  const liveCounts = rows ? countLeadsByArea(coverageAreas, rows, now) : undefined;
  const state = { ...baseState, areas: withLiveCounts(baseState.areas, liveCounts) };
  const totals = stateLeadTotals(state.areas, rows, now);
  const faqs = stateFaqs(state, totals);
  const statusLines = stateStatusLines(state);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Coverage", item: absoluteUrl("/coverage") },
          { "@type": "ListItem", position: 2, name: state.label, item: absoluteUrl(coverageStatePath(state.slug)) },
        ],
      },
      faqStructuredData(faqs),
    ],
  };

  const metroLinks = metrosForState(state).map((metro) => ({
    href: coverageMetroPath(state.slug, metro.slug),
    label: `New restaurants opening in ${metro.area.name}`,
  }));

  const related = [
    { href: "/coverage", label: "Coverage map" },
    ...coverageStates().flatMap((other) =>
      other.slug === state.slug ? [] : [{ href: coverageStatePath(other.slug), label: `New restaurants in ${other.label}` }],
    ),
  ];

  return (
    <ContentShell structuredData={structuredData}>
      <PageIntro h1={stateH1(state)} answer={stateIntro(state)} meta={stateCountLine(totals) ?? undefined} />

      <section className="mt-12 flow-root">
        <h2 className="text-[1.375rem] font-semibold tracking-tight">{state.label} coverage by area</h2>
        <SimpleTable rows={stateAreaRows(state)} />
        {metroLinks.length > 0 ? (
          <ul className="mt-4 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
            {metroLinks.map((link) => (
              <li key={link.href}>
                <Link className="font-medium text-[#157a45] underline underline-offset-2" href={link.href}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-3 leading-relaxed text-slate-700">
          See every ZIP code on the{" "}
          <Link className="font-medium text-[#157a45] underline underline-offset-2" href="/coverage">
            coverage map
          </Link>
          .
        </p>
      </section>

      <section className="mt-12 flow-root">
        <h2 className="text-[1.375rem] font-semibold tracking-tight">
          How OpeningSignal finds new restaurants in {state.label}
        </h2>
        <p className="mt-3 leading-relaxed text-slate-700">
          A restaurant files permits and license applications months before it opens. We check those records in{" "}
          {state.label} every day, match them to a business, and list it as a pre-opening lead with the record that
          shows it.
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
          {statusLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <FaqList faqs={faqs} />
      <EndCta />
      <RelatedLinks links={related} />
    </ContentShell>
  );
}
