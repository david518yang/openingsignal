import type { Metadata } from "next";
import { COMPETITORS, comparePath } from "./competitors";
import { GUIDES, guidePath } from "./guides";
import { INDUSTRIES, industryPath } from "./industries";

export const SITE_URL = "https://www.openingsignal.com";
export const SITE_NAME = "OpeningSignal";

export const DEFAULT_SITE_DESCRIPTION =
  "OpeningSignal finds restaurants before they open, from permits, filings and liquor licenses, so vendor sales teams reach owners first.";

export const DEFAULT_OG_IMAGE = "/favicon-192.png";

// Landable, indexable marketing pages.
export const PUBLIC_STATIC_PATHS: readonly string[] = [
  "/",
  "/coverage",
  "/pricing",
  "/privacy-policy",
  "/industry",
  ...INDUSTRIES.map((industry) => industryPath(industry.slug)),
  "/faq",
  "/guides",
  ...GUIDES.map((guide) => guidePath(guide.slug)),
  "/compare",
  ...COMPETITORS.map((competitor) => comparePath(competitor.slug)),
];

export function absoluteUrl(path: string): string {
  return new URL(path || "/", SITE_URL).toString();
}

type PageMetadataInput = {
  title: string;
  description: string;
  path: string;
  openGraphTitle?: string;
  /** The route has its own opengraph-image file; skip the default square icon. */
  hasLargeImage?: boolean;
};

export function createPageMetadata({
  title,
  description,
  path,
  openGraphTitle,
  hasLargeImage = false,
}: PageMetadataInput): Metadata {
  const ogTitle = openGraphTitle ?? title.replace(/\s+\|\s+OpeningSignal$/, "");

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      title: ogTitle,
      description,
      url: absoluteUrl(path),
      siteName: SITE_NAME,
      type: "website",
      ...(hasLargeImage
        ? {}
        : { images: [{ url: DEFAULT_OG_IMAGE, width: 192, height: 192, alt: SITE_NAME }] }),
    },
    twitter: {
      card: hasLargeImage ? "summary_large_image" : "summary",
      title: ogTitle,
      description,
      ...(hasLargeImage ? {} : { images: [DEFAULT_OG_IMAGE] }),
    },
  };
}
