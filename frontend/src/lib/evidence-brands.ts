import { evidenceState } from "@/lib/evidence-jurisdiction";
/**
 * Brand marks for evidence cards.
 *
 * An evidence card's job is to say "this came from somewhere real" before it
 * says anything else, and a recognizable mark does that faster than a generic
 * lucide glyph. Every asset here already ships in `public/` — nothing is
 * fetched at runtime, so a missing brand degrades to the card's default icon
 * rather than a broken image.
 */

import { isInGovHost, isIndianaAtcRecord } from "@/components/detail-panel/indianaAtc";

export interface EvidenceBrand {
  /** Path under /public. */
  iconSrc: string;
  /** Display name for the card header and the image alt text. */
  label: string;
  /**
   * `wordmark` assets are wide lockups (LoopNet, CBRE, CoStar). Scaled into a
   * 20px icon tile they render as an illegible smudge, so callers with a small
   * tile skip them and keep their glyph; callers with a header row can show
   * them at their natural aspect.
   */
  shape?: "square" | "wordmark";
}

/**
 * Matched against the evidence source key (`abc_licenses`,
 * `la_county_dph_food_plan_check`, …). Longest key wins so a jurisdiction
 * override beats the generic family.
 */
const SOURCE_BRANDS: Record<string, EvidenceBrand> = {
  abc_licenses: { iconSrc: "/icons/caabc.png", label: "CA ABC" },
  ca_sos: { iconSrc: "/icons/california-sos-seal.png", label: "CA Secretary of State" },
  fbn_filing: { iconSrc: "/icons/california-sos-seal.png", label: "County Clerk" },
  la_county_fbn: { iconSrc: "/icons/la-county-seal.svg", label: "LA County Clerk" },
  google_maps: { iconSrc: "/icons/google-maps.png", label: "Google Maps" },
  google_maps_reviews_tenure: { iconSrc: "/icons/google-maps.png", label: "Google Maps" },
  instagram: { iconSrc: "/icons/Instagram_icon.webp", label: "Instagram" },
  instagram_analysis: { iconSrc: "/icons/Instagram_icon.webp", label: "Instagram" },
  instagram_community_feed: { iconSrc: "/icons/Instagram_icon.webp", label: "Instagram" },
  yelp_listing: { iconSrc: "/icons/yelp_icon.svg", label: "Yelp" },
  la_county_dph_food_plan_check: {
    iconSrc: "/icons/la-county-public-health.png",
    label: "LA County Public Health",
  },
  la_city_planning_case: {
    iconSrc: "/icons/city-of-los-angeles-seal.webp",
    label: "LA City Planning",
  },
  la_city_planning_hearing: {
    iconSrc: "/icons/city-of-los-angeles-seal.webp",
    label: "LA City Planning",
  },
  san_bernardino_dph: { iconSrc: "/icons/san-bernardino-dph.svg", label: "SB County Health" },
  sd_city_dev_permit: { iconSrc: "/icons/san-diego-pds.png", label: "San Diego PDS" },
  sd_county_deh_aca: { iconSrc: "/icons/san-diego-pds.png", label: "SD County DEH" },
  sd_deh_permit: { iconSrc: "/icons/san-diego-pds.png", label: "SD County DEH" },
  san_diego_county_dehq_food_plan_check: {
    iconSrc: "/icons/san-diego-pds.png",
    label: "SD County DEH",
  },
};

/**
 * Matched against a URL's hostname, for sources whose brand is only knowable
 * from the link they carry — commercial listings, press, delivery menus.
 */
const DOMAIN_BRANDS: Array<[string, EvidenceBrand]> = [
  ["loopnet.com", { iconSrc: "/logos/loopnet.png", label: "LoopNet", shape: "wordmark" }],
  ["costar.com", { iconSrc: "/logos/costar.webp", label: "CoStar", shape: "wordmark" }],
  ["showcase.com", { iconSrc: "/logos/costar.webp", label: "CoStar", shape: "wordmark" }],
  ["cbre.com", { iconSrc: "/logos/cbre.png", label: "CBRE", shape: "wordmark" }],
  ["whatnow.com", { iconSrc: "/icons/whatnow.png", label: "WhatNow" }],
  ["eater.com", { iconSrc: "/icons/eater.svg", label: "Eater" }],
  ["theinfatuation.com", { iconSrc: "/icons/infatuation.png", label: "The Infatuation" }],
  ["tripadvisor.com", { iconSrc: "/icons/tripadvisor.png", label: "Tripadvisor" }],
  ["yelp.com", { iconSrc: "/icons/yelp_icon.svg", label: "Yelp" }],
  ["instagram.com", { iconSrc: "/icons/Instagram_icon.webp", label: "Instagram" }],
  ["facebook.com", { iconSrc: "/icons/facebook.png", label: "Facebook" }],
  ["tiktok.com", { iconSrc: "/icons/tiktok.svg", label: "TikTok" }],
  ["doordash.com", { iconSrc: "/icons/doordash.png", label: "DoorDash" }],
  ["order.online", { iconSrc: "/icons/doordash.png", label: "DoorDash" }],
  ["ubereats.com", { iconSrc: "/icons/ubereats.png", label: "Uber Eats" }],
  ["grubhub.com", { iconSrc: "/icons/grubhub.png", label: "Grubhub" }],
  ["seamless.com", { iconSrc: "/icons/seamless.png", label: "Seamless" }],
  ["postmates.com", { iconSrc: "/icons/postmates.png", label: "Postmates" }],
  ["trycaviar.com", { iconSrc: "/icons/caviar.png", label: "Caviar" }],
  ["google.com", { iconSrc: "/icons/google-maps.png", label: "Google" }],
  ["lacity.org", { iconSrc: "/icons/city-of-los-angeles-seal.webp", label: "City of Los Angeles" }],
  ["lacounty.gov", { iconSrc: "/icons/la-county-seal.svg", label: "LA County" }],
  ["publichealth.lacounty.gov", {
    iconSrc: "/icons/la-county-public-health.png",
    label: "LA County Public Health",
  }],
  ["abc.ca.gov", { iconSrc: "/icons/caabc.png", label: "CA ABC" }],
  ["sos.ca.gov", { iconSrc: "/icons/california-sos-seal.png", label: "CA Secretary of State" }],
  ["sandiegocounty.gov", { iconSrc: "/icons/san-diego-pds.png", label: "San Diego County" }],
  ["sandiego.gov", { iconSrc: "/icons/san-diego-pds.png", label: "City of San Diego" }],
];

function hostnameOf(url: string): string | null {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** True when the mark reads at icon-tile size. */
export function isSquareBrand(brand: EvidenceBrand | null): boolean {
  return Boolean(brand) && brand!.shape !== "wordmark";
}

/** Brand for a URL, or null when the domain has no bundled mark. */
export function brandForUrl(url: string | null | undefined): EvidenceBrand | null {
  if (!url) return null;
  const host = hostnameOf(url);
  if (!host) return null;
  // Longest domain first so `publichealth.lacounty.gov` beats `lacounty.gov`.
  const matches = DOMAIN_BRANDS.filter(([domain]) => host.endsWith(domain) || host.includes(domain));
  if (matches.length === 0) return null;
  return matches.sort((a, b) => b[0].length - a[0].length)[0][1];
}

/** Brand for an evidence source key, optionally refined by a record's URL. */
export function brandForSource(
  source: string | null | undefined,
  url?: string | null,
  record?: Record<string, unknown> | null
): EvidenceBrand | null {
  if (url && isInGovHost(url)) return brandForUrl(url);
  if (record && isIndianaAtcRecord(record, url)) return null;
  if (source?.split(":")[0] === "abc_licenses" && evidenceState(record ?? {}) !== "CA") return null;
  const fromUrl = brandForUrl(url);
  if (fromUrl) return fromUrl;
  if (!source) return null;
  const base = source.split(":")[0].toLowerCase();
  const keys = Object.keys(SOURCE_BRANDS)
    .filter((key) => base === key || base.startsWith(key))
    .sort((a, b) => b.length - a.length);
  return keys.length > 0 ? SOURCE_BRANDS[keys[0]] : null;
}
