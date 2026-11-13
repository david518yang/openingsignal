import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/landing/Footer";
import IndustryHeader from "@/components/industry/IndustryHeader";
import JsonLd from "@/components/industry/JsonLd";
import { INDUSTRIES, industryPath } from "@/lib/industries";
import { absoluteUrl, createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "New Restaurant Leads by Industry | OpeningSignal",
  description:
    "Pre-opening restaurant leads for POS, food distribution, equipment, alcohol, payroll, online ordering and loyalty sales teams. See when each vendor should reach out.",
  path: "/industry",
  openGraphTitle: "New restaurant leads by industry",
});

const structuredData = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Restaurant leads by industry",
  itemListElement: INDUSTRIES.map((industry, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: industry.h1,
    url: absoluteUrl(industryPath(industry.slug)),
  })),
};

export default function IndustryHubPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <JsonLd data={structuredData} />
      <IndustryHeader />
      <main className="flex-1 px-4 pb-16 pt-28 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
            New restaurant leads by industry
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            Every vendor has a different window. POS and payroll decisions happen weeks before opening.
            Food and equipment decisions happen months before. Loyalty tools sell after launch.
            OpeningSignal tracks each restaurant from first filing through opening, so each team can reach out at the right stage.
          </p>

          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.08em] text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Industry</th>
                  <th scope="col" className="hidden px-5 py-3 font-medium sm:table-cell">Best time to reach out</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Link</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {INDUSTRIES.map((industry) => (
                  <tr key={industry.slug} className="hover:bg-slate-50">
                    <th scope="row" className="px-5 py-4 font-semibold">
                      <Link href={industryPath(industry.slug)} className="hover:underline">{industry.label}</Link>
                      <span className="mt-0.5 block text-xs font-normal text-slate-500 sm:hidden">{industry.window.timing}</span>
                    </th>
                    <td className="hidden px-5 py-4 text-slate-600 sm:table-cell">{industry.window.timing}</td>
                    <td className="px-5 py-4 text-right">
                      <Link href={industryPath(industry.slug)} aria-label={industry.h1} className="inline-flex text-slate-700 hover:text-slate-900">
                        <ArrowRight size={16} aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
