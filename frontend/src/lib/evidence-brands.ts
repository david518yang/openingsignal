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
  layout?: "square" | "wordmark";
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
  sd_city_dev_permit: {
    iconSrc: "/icons/agencies/san-diego-city-seal.png",
    label: "City of San Diego",
  },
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
  ["loopnet.com", { iconSrc: "/logos/loopnet.png", label: "LoopNet", layout: "wordmark" }],
  ["costar.com", { iconSrc: "/logos/costar.webp", label: "CoStar", layout: "wordmark" }],
  ["showcase.com", { iconSrc: "/logos/costar.webp", label: "CoStar", layout: "wordmark" }],
  ["cbre.com", { iconSrc: "/logos/cbre.png", label: "CBRE", layout: "wordmark" }],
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
  ["myfloridalicense.com", { iconSrc: "/icons/agencies/fl-seal.png", label: "Florida DBPR" }],
  ["comptroller.texas.gov", { iconSrc: "/icons/agencies/tx-seal.png", label: "Texas Comptroller" }],
  ["tabc.texas.gov", { iconSrc: "/icons/agencies/tabc.png", label: "TABC" }],
  ["sfgov.org", { iconSrc: "/icons/agencies/sf-seal.png", label: "City & County of San Francisco" }],
  ["sf.gov", { iconSrc: "/icons/agencies/sf-seal.png", label: "City & County of San Francisco" }],
  ["cityofchicago.org", { iconSrc: "/icons/agencies/chicago-seal.png", label: "City of Chicago" }],
  ["nyc.gov", { iconSrc: "/icons/agencies/nyc-seal.png", label: "City of New York" }],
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
  return Boolean(brand) && brand!.layout !== "wordmark";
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

const AGENCY = (file: string, label: string): EvidenceBrand => ({
  iconSrc: `/icons/agencies/${file}.png`,
  label,
});

/**
 * Matched as a prefix against the record's portal tokens (`source_portal`,
 * `catalog_key`, `portal`, `source_tag`) and the evidence source key. Generic
 * keys (`business_license`, `health_plan_check`, `abc_licenses`) only name the
 * department through these tokens. Longest prefix wins.
 */
const PORTAL_BRANDS: Array<[string, EvidenceBrand]> = [
  // Texas
  ["tx_sales_tax", AGENCY("tx-seal", "Texas Comptroller")],
  ["tx_franchise_tax", AGENCY("tx-seal", "Texas Comptroller")],
  ["tx_comptroller", AGENCY("tx-seal", "Texas Comptroller")],
  ["tx_tabc", AGENCY("tabc", "TABC")],
  ["tx_tdlr", AGENCY("tdlr", "TDLR")],
  ["texas_sos", AGENCY("tx-sos", "Texas Secretary of State")],
  ["tx_fw_", AGENCY("fort-worth-seal", "City of Fort Worth")],
  // New York
  ["ny_sla", AGENCY("ny-seal", "NY State Liquor Authority")],
  ["ny_dos", AGENCY("ny-seal", "NY Department of State")],
  ["ny_ocm", AGENCY("ny-seal", "NY Office of Cannabis Management")],
  ["ny office of cannabis management", AGENCY("ny-seal", "NY Office of Cannabis Management")],
  ["ny_state_sla", AGENCY("ny-seal", "NY State Liquor Authority")],
  ["nyc_cb_sla", AGENCY("nyc-seal", "NYC Community Board")],
  ["nyc_dohmh", AGENCY("nyc-seal", "NYC Health")],
  ["nyc_dob", AGENCY("nyc-seal", "NYC Buildings")],
  // Florida
  ["fl_state_dbpr", AGENCY("fl-seal", "Florida DBPR")],
  ["fl_abt", AGENCY("fl-seal", "Florida DBPR")],
  ["fl_sunbiz", AGENCY("fl-seal", "Florida Division of Corporations")],
  ["orlando_", AGENCY("orlando-seal", "City of Orlando")],
  ["boca_raton", AGENCY("boca-raton-seal", "City of Boca Raton")],
  // California: state boards (the state seal; no agency marks bundled)
  ["ca_dcc", { iconSrc: "/icons/california-sos-seal.png", label: "CA Dept. of Cannabis Control" }],
  ["ca_bbc", { iconSrc: "/icons/california-sos-seal.png", label: "CA Board of Barbering & Cosmetology" }],
  // California: cities and counties
  ["sf_", AGENCY("sf-seal", "City & County of San Francisco")],
  ["la_city_naics", { iconSrc: "/icons/city-of-los-angeles-seal.webp", label: "City of Los Angeles" }],
  ["ladbs", { iconSrc: "/icons/city-of-los-angeles-seal.webp", label: "LA Building & Safety" }],
  ["lacounty_ttc", { iconSrc: "/icons/la-county-seal.svg", label: "LA County" }],
  ["la_county_drp", { iconSrc: "/icons/la-county-seal.svg", label: "LA County Planning" }],
  ["epicla", { iconSrc: "/icons/la-county-seal.svg", label: "LA County Planning" }],
  ["scc_", AGENCY("santa-clara-county", "Santa Clara County")],
  ["sd_city_", AGENCY("san-diego-city-seal", "City of San Diego")],
  ["long_beach", AGENCY("long-beach-seal", "City of Long Beach")],
  ["glendale_", AGENCY("glendale-ca-seal", "City of Glendale")],
  ["anaheim_", AGENCY("anaheim-seal", "City of Anaheim")],
  ["irvine_", AGENCY("irvine-seal", "City of Irvine")],
  ["san_jose_", AGENCY("san-jose-seal", "City of San José")],
  ["san_mateo_county", AGENCY("san-mateo-county", "San Mateo County")],
  ["sacramento_eh", AGENCY("sacramento-county", "Sacramento County")],
  ["orange_county_hca", AGENCY("orange-county-ca", "Orange County Health")],
  ["ventura_county", AGENCY("ventura-county", "Ventura County")],
  ["santa_barbara_county", AGENCY("santa-barbara-county", "Santa Barbara County")],
  ["kern_county", AGENCY("kern-county", "Kern County")],
  // Illinois
  ["chicago_", AGENCY("chicago-seal", "City of Chicago")],
  ["illinois_", AGENCY("il-seal", "State of Illinois")],
  // Georgia
  ["atlanta_", AGENCY("atlanta-seal", "City of Atlanta")],
  ["ga_dph", AGENCY("ga-seal", "Georgia Public Health")],
  // Tennessee
  ["nashville_", AGENCY("nashville-seal", "Metro Nashville")],
  ["tn_abc", AGENCY("tn-seal", "Tennessee ABC")],
  ["tabc_accela", AGENCY("tn-seal", "Tennessee ABC")],
  // Washington
  ["seattle_", AGENCY("seattle-seal", "City of Seattle")],
  ["wa_lcb", AGENCY("wa-seal", "Washington LCB")],
  // Nevada
  ["snhd", AGENCY("snhd", "Southern Nevada Health District")],
  ["clark_county", AGENCY("clark-county-nv", "Clark County")],
  ["las_vegas_", AGENCY("las-vegas-seal", "City of Las Vegas")],
  ["onenv_", AGENCY("nv-seal", "State of Nevada")],
  // Colorado
  ["co_dor", AGENCY("co-seal", "Colorado Liquor Enforcement")],
  ["co_sos", AGENCY("co-sos", "Colorado Secretary of State")],
  ["denver_", AGENCY("denver-seal", "City of Denver")],
  // Arizona
  ["az_dllc", AGENCY("az-seal", "Arizona DLLC")],
  ["pima_county", AGENCY("pima-county", "Pima County")],
  // Ohio
  ["ohio_opal", AGENCY("oh-commerce", "Ohio Liquor Control")],
  ["ohio_liquor", AGENCY("oh-commerce", "Ohio Liquor Control")],
  ["cincinnati_", AGENCY("cincinnati-seal", "City of Cincinnati")],
  // North Carolina
  ["nc_abc", AGENCY("nc-abc", "NC ABC Commission")],
  // Indiana
  ["marion_county", AGENCY("marion-county-health", "Marion County Public Health")],
  ["indiana_atc", AGENCY("in-seal", "Indiana ATC")],
  ["mylicense.in.gov", AGENCY("in-seal", "Indiana ATC")],
  // Massachusetts
  ["boston_", AGENCY("boston-seal", "City of Boston")],
  // District of Columbia
  ["dc_abca", AGENCY("dc-seal", "DC ABCA")],
  ["dc_", AGENCY("dc-seal", "District of Columbia")],
];

/** The state's alcohol regulator, for licence rows that name no portal. */
const STATE_ALCOHOL_BRANDS: Record<string, EvidenceBrand> = {
  CA: { iconSrc: "/icons/caabc.png", label: "CA ABC" },
  TX: AGENCY("tabc", "TABC"),
  NY: AGENCY("ny-seal", "NY State Liquor Authority"),
  FL: AGENCY("fl-seal", "Florida DBPR"),
  CO: AGENCY("co-seal", "Colorado Liquor Enforcement"),
  AZ: AGENCY("az-seal", "Arizona DLLC"),
  IN: AGENCY("in-seal", "Indiana ATC"),
  OH: AGENCY("oh-commerce", "Ohio Liquor Control"),
  NC: AGENCY("nc-abc", "NC ABC Commission"),
  TN: AGENCY("tn-seal", "Tennessee ABC"),
  WA: AGENCY("wa-seal", "Washington LCB"),
  DC: AGENCY("dc-seal", "DC ABCA"),
};

// `registry` names the roll on NY OCM cannabis rows, which carry no portal.
const PORTAL_FIELDS = ["source_portal", "catalog_key", "portal", "source_tag", "registry"] as const;

function portalTokens(record: Record<string, unknown> | null | undefined): string[] {
  if (!record) return [];

  return PORTAL_FIELDS.flatMap((field) => {
    const value = record[field];

    return typeof value === "string" && value.trim() !== ""
      ? [value.trim().toLowerCase().replace(/^(cpra|apra)_/, "")]
      : [];
  });
}

function portalBrand(tokens: string[]): EvidenceBrand | null {
  let best: [string, EvidenceBrand] | null = null;

  for (const token of tokens) {
    for (const entry of PORTAL_BRANDS) {
      if (token.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
    }
  }

  return best ? best[1] : null;
}

/**
 * Brand for an evidence source key, refined by the record's portal and URL.
 * `leadState` stands in for a record that does not name its state — most CA
 * ABC rows do not.
 */
export function brandForSource(
  source: string | null | undefined,
  url?: string | null,
  record?: Record<string, unknown> | null,
  leadState?: string | null
): EvidenceBrand | null {
  const base = source ? source.split(":")[0].toLowerCase() : "";
  const fromPortal = portalBrand(portalTokens(record));

  if (fromPortal) return fromPortal;

  if (url && isInGovHost(url)) return brandForUrl(url) ?? STATE_ALCOHOL_BRANDS.IN;

  if (record && isIndianaAtcRecord(record, url)) return STATE_ALCOHOL_BRANDS.IN;

  if (base === "abc_licenses") {
    const state = evidenceState(record ?? {}) ?? leadState?.trim().toUpperCase() ?? null;

    return state ? STATE_ALCOHOL_BRANDS[state] ?? null : null;
  }

  const fromUrl = brandForUrl(url);

  if (fromUrl) return fromUrl;

  if (!base) return null;
  const fromSourceKey = portalBrand([base]);

  if (fromSourceKey) return fromSourceKey;

  const keys = Object.keys(SOURCE_BRANDS)
    .filter((key) => base === key || base.startsWith(key))
    .sort((a, b) => b.length - a.length);

  return keys.length > 0 ? SOURCE_BRANDS[keys[0]] : null;
}

/** Every icon path the tables above point at. Used by tests and the icon sheet. */
export function allAgencyIconPaths(): string[] {
  const brands = [
    ...Object.values(SOURCE_BRANDS),
    ...DOMAIN_BRANDS.map(([, brand]) => brand),
    ...PORTAL_BRANDS.map(([, brand]) => brand),
    ...Object.values(STATE_ALCOHOL_BRANDS),
  ];

  return Array.from(new Set(brands.map((brand) => brand.iconSrc)));
}
