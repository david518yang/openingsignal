/**
 * One icon for any link we show: a bundled mark for platforms a rep should
 * recognize at a glance, else the site's own favicon from Google's public
 * favicon service (free, no key). Every link row in the panel reads this, so a
 * Toast or Square link looks the same wherever it appears.
 *
 * Bundled marks live in /public/icons and never depend on a third party
 * loading. The backend stores no favicon; the icon comes from the URL's host.
 */

export interface SiteBrand {
  /** Host suffixes this mark covers ("toasttab.com" also matches order.toasttab.com). */
  hosts: string[];
  label: string;
  src: string;
}

export const SITE_BRANDS: SiteBrand[] = [
  // Ordering, POS and reservations: the platform tells a rep the stack.
  { hosts: ["toasttab.com", "toast.app", "toa.st"], label: "Toast", src: "/icons/sites/toast.png" },
  { hosts: ["squareup.com", "square.site", "square.online"], label: "Square", src: "/icons/sites/square.png" },
  { hosts: ["clover.com"], label: "Clover", src: "/icons/sites/clover.png" },
  { hosts: ["chownow.com"], label: "ChowNow", src: "/icons/sites/chownow.png" },
  { hosts: ["slicelife.com"], label: "Slice", src: "/icons/sites/slice.png" },
  { hosts: ["ezcater.com"], label: "ezCater", src: "/icons/sites/ezcater.png" },
  { hosts: ["opentable.com"], label: "OpenTable", src: "/icons/sites/opentable.png" },
  { hosts: ["resy.com"], label: "Resy", src: "/icons/sites/resy.png" },
  { hosts: ["exploretock.com"], label: "Tock", src: "/icons/sites/tock.png" },
  { hosts: ["cash.app"], label: "Cash App", src: "/icons/sites/cashapp.png" },
  // Delivery. order.online is DoorDash's storefront for a restaurant.
  { hosts: ["doordash.com", "order.online"], label: "DoorDash", src: "/icons/doordash.png" },
  { hosts: ["ubereats.com"], label: "Uber Eats", src: "/icons/ubereats.png" },
  { hosts: ["grubhub.com"], label: "Grubhub", src: "/icons/grubhub.png" },
  { hosts: ["postmates.com"], label: "Postmates", src: "/icons/postmates.png" },
  { hosts: ["seamless.com"], label: "Seamless", src: "/icons/seamless.png" },
  { hosts: ["trycaviar.com"], label: "Caviar", src: "/icons/caviar.png" },
  // Social, reviews and maps.
  { hosts: ["instagram.com"], label: "Instagram", src: "/icons/Instagram_icon.webp" },
  { hosts: ["facebook.com", "fb.com"], label: "Facebook", src: "/icons/facebook.png" },
  { hosts: ["tiktok.com"], label: "TikTok", src: "/icons/tiktok.svg" },
  { hosts: ["linkedin.com"], label: "LinkedIn", src: "/icons/sites/linkedin.png" },
  { hosts: ["reddit.com"], label: "Reddit", src: "/icons/sites/reddit.png" },
  { hosts: ["nextdoor.com"], label: "Nextdoor", src: "/icons/sites/nextdoor.png" },
  { hosts: ["yelp.com"], label: "Yelp", src: "/icons/yelp_icon.svg" },
  { hosts: ["tripadvisor.com"], label: "Tripadvisor", src: "/icons/tripadvisor.png" },
  { hosts: ["maps.google.com"], label: "Google Maps", src: "/icons/google-maps.png" },
  { hosts: ["google.com"], label: "Google", src: "/icons/google.webp" },
  { hosts: ["maps.apple.com"], label: "Apple Maps", src: "/icons/sites/apple-maps.png" },
  { hosts: ["mapquest.com"], label: "MapQuest", src: "/icons/sites/mapquest.png" },
  // Press and listings we already ship marks for.
  { hosts: ["whatnow.com"], label: "WhatNow", src: "/icons/whatnow.png" },
  { hosts: ["eater.com"], label: "Eater", src: "/icons/eater.svg" },
  { hosts: ["theinfatuation.com"], label: "The Infatuation", src: "/icons/infatuation.png" },
  { hosts: ["loopnet.com"], label: "LoopNet", src: "/logos/loopnet.png" },
  { hosts: ["cbre.com"], label: "CBRE", src: "/logos/cbre.png" },
  { hosts: ["costar.com", "showcase.com"], label: "CoStar", src: "/logos/costar.webp" },
];

function cleanHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
}

function matchesHost(host: string, suffix: string): boolean {
  return host === suffix || host.endsWith(`.${suffix}`);
}

/** The bundled mark for a host, or null. The first listed brand wins. */
export function bundledSiteBrand(host: string): SiteBrand | null {
  const clean = cleanHost(host);

  if (!clean) return null;

  return SITE_BRANDS.find((brand) => brand.hosts.some((suffix) => matchesHost(clean, suffix))) ?? null;
}

export function bundledSiteIcon(host: string): string | null {
  return bundledSiteBrand(host)?.src ?? null;
}

/** Google's public favicon service. No paid API. */
export function googleFaviconUrl(host: string): string | null {
  const clean = cleanHost(host);

  if (!clean || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(clean)) return null;

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(clean)}&sz=32`;
}

/** Bundled mark first, then the site's favicon. Null only for a bad host. */
export function siteIconForHost(host: string): string | null {
  return bundledSiteIcon(host) ?? googleFaviconUrl(host);
}
