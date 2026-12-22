import type { MetadataRoute } from "next";
import { coveragePagePaths } from "@/app/coverage/coverage-states";
import { COMPETITORS, comparePath } from "@/lib/competitors";
import { GUIDES, guidePath } from "@/lib/guides";
import { INDUSTRIES, industryPath } from "@/lib/industries";
import { absoluteUrl } from "@/lib/site-metadata";

const PUBLIC_STATIC_PATHS: readonly string[] = [
  "/",
  "/coverage",
  "/pricing",
  "/mcp",
  "/privacy-policy",
  "/terms",
  "/industry",
  ...INDUSTRIES.map((industry) => industryPath(industry.slug)),
  "/faq",
  "/guides",
  ...GUIDES.map((guide) => guidePath(guide.slug)),
  "/compare",
  ...COMPETITORS.map((competitor) => comparePath(competitor.slug)),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();

  return [...PUBLIC_STATIC_PATHS, ...coveragePagePaths()].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
