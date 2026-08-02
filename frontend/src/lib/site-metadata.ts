import type { Metadata } from "next";

export const SITE_URL = "https://www.openingsignal.com";
export const SITE_NAME = "OpeningSignal";
export const DEFAULT_SITE_DESCRIPTION =
  "OpeningSignal surfaces pre open restaurant leads for restaurant vendor sales teams.";
export const DEFAULT_OG_IMAGE = "/favicon-192.png";

// Landable, indexable marketing pages. /pricing is intentionally absent: it
// still resolves for checkout returns, Stripe cancel URLs and in-app upgrade
// links, but is not a public entry point — demo booking is the front door.
export const PUBLIC_STATIC_PATHS = [
  "/",
  "/privacy-policy",
  "/industry/point-of-sale",
  "/industry/food-distributors",
  "/industry/equipment",
  "/industry/online-ordering",
  "/industry/alcohol-distribution",
  "/industry/payroll",
  "/industry/loyalty",
] as const;

export function absoluteUrl(path: string): string {
  return new URL(path || "/", SITE_URL).toString();
}

type PageMetadataInput = {
  title: string;
  description: string;
  path: string;
  openGraphTitle?: string;
};

export function createPageMetadata({
  title,
  description,
  path,
  openGraphTitle,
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
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 192,
          height: 192,
          alt: SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary",
      title: ogTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}
