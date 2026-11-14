import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ContentShell,
  EndCta,
  FaqList,
  PageIntro,
  RelatedLinks,
  faqStructuredData,
} from "@/components/content/ContentPage";
import { COMPETITORS, comparePath, getCompetitor } from "@/lib/competitors";
import { GUIDES, guidePath } from "@/lib/guides";
import { createPageMetadata } from "@/lib/site-metadata";

export const dynamicParams = false;

type Params = { params: { slug: string } };

export function generateStaticParams() {
  return COMPETITORS.map((competitor) => ({ slug: competitor.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const competitor = getCompetitor(params.slug);
  if (!competitor) return {};
  return createPageMetadata({
    title: competitor.metaTitle,
    description: competitor.metaDescription,
    path: comparePath(competitor.slug),
    openGraphTitle: competitor.h1,
  });
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function ComparePage({ params }: Params) {
  const competitor = getCompetitor(params.slug);
  if (!competitor) notFound();

  const themLabel = capitalize(competitor.name);
  const checked = dateFormat.format(new Date(competitor.checked));
  const structuredData = { "@context": "https://schema.org", ...faqStructuredData(competitor.faqs) };
  const related = [
    ...COMPETITORS.filter((other) => other.slug !== competitor.slug).map((other) => ({
      href: comparePath(other.slug),
      label: other.h1,
    })),
    { href: guidePath(GUIDES[0].slug), label: GUIDES[0].label },
  ];

  return (
    <ContentShell structuredData={structuredData}>
      <PageIntro h1={competitor.h1} answer={competitor.answer} />

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Side by side</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.08em] text-slate-500">
              <tr>
                <th scope="col" className="w-32 px-4 py-3 font-medium"><span className="sr-only">Topic</span></th>
                <th scope="col" className="px-4 py-3 font-medium text-slate-900">OpeningSignal</th>
                <th scope="col" className="px-4 py-3 font-medium">{themLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {competitor.rows.map((row) => (
                <tr key={row.topic}>
                  <th scope="row" className="px-4 py-3 font-medium text-slate-900">{row.topic}</th>
                  <td className="px-4 py-3 leading-relaxed text-slate-800">{row.us}</td>
                  <td className="px-4 py-3 leading-relaxed text-slate-600">{row.them}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {competitor.domain ? (
          <p className="mt-2 text-xs text-slate-500">
            {competitor.name} details are from {competitor.domain}, checked {checked}. Something out of date? Email support@openingsignal.com.
          </p>
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Why reps choose OpeningSignal</h2>
        <ul className="mt-4 space-y-4">
          {competitor.reasons.map((reason) => (
            <li key={reason.title}>
              <p className="font-medium text-slate-900">{reason.title}</p>
              <p className="mt-1 leading-relaxed text-slate-600">{reason.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">When {competitor.name} may fit better</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
          {competitor.theyFit.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <FaqList faqs={competitor.faqs} />
      <EndCta />
      <RelatedLinks links={related} />
    </ContentShell>
  );
}
