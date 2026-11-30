import type { Metadata } from "next";
import { notFound } from "next/navigation";
import IndustryPage from "@/components/industry/IndustryPage";
import { getIndustry, INDUSTRIES, industryPath } from "@/lib/industries";
import { createPageMetadata } from "@/lib/site-metadata";

export const revalidate = 3600;
export const dynamicParams = false;

type Params = { params: { slug: string } };

export function generateStaticParams() {
  return INDUSTRIES.map((industry) => ({ slug: industry.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const industry = getIndustry(params.slug);

  if (!industry) return {};

  return createPageMetadata({
    title: industry.metaTitle,
    description: industry.metaDescription,
    path: industryPath(industry.slug),
    openGraphTitle: industry.h1,
    hasLargeImage: true,
  });
}

export default async function IndustrySlugPage({ params }: Params) {
  const industry = getIndustry(params.slug);

  if (!industry) notFound();

  return <IndustryPage industry={industry} />;
}
