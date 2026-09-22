/**
 * The handful of links a rep would actually click, lifted out of evidence and
 * rendered next to the analysis brief instead of at the bottom of the feed.
 *
 * Three sources feed this: `web_research.results[]` (ranked pages the research
 * pass kept), `web_presence.best_website_url` (the official site the
 * attribution gate resolved), and a verified `google_maps.website` when that
 * URL is first-party. Everything is deduped by domain, and anything the
 * panel already renders elsewhere — the Instagram account in its own module,
 * the Google Maps link in the header — is dropped so the row never repeats a
 * link that is already on screen.
 */

import { asArray, asRecord, toCleanString } from "@/lib/lead-summary";
import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
import { isPrivatePressUrl } from "@/lib/private-press";
import { isWhatsOpeningUrl } from "@/lib/whatsopening-source";
import { resolveWebsitePresentation } from "@/lib/web-presence-resolved";

export interface LeadLink {
  url: string;
  /** Short label: page title when it is meaningful, else the bare domain. */
  label: string;
  domain: string;
  /** Path under /public for a recognizable brand, else null. */
  icon: string | null;
  /** Longer text for the title attribute. */
  detail?: string;
}

/** Brands with a bundled mark. Keyed by the domain fragment to match. */
const BRAND_ICONS: Array<[string, string]> = [
  ["instagram.com", "/icons/Instagram_icon.webp"],
  ["facebook.com", "/icons/facebook.png"],
  ["yelp.com", "/icons/yelp_icon.svg"],
  ["whatnow.com", "/icons/whatnow.png"],
  ["eater.com", "/icons/eater.svg"],
  ["theinfatuation.com", "/icons/infatuation.png"],
  ["doordash.com", "/icons/doordash.png"],
  ["ubereats.com", "/icons/ubereats.png"],
  ["grubhub.com", "/icons/grubhub.png"],
  ["tripadvisor.com", "/icons/tripadvisor.png"],
  ["loopnet.com", "/logos/loopnet.png"],
  ["cbre.com", "/logos/cbre.png"],
  ["costar.com", "/logos/costar.webp"],
  ["showcase.com", "/logos/costar.webp"],
];

/** Titles the research pass writes when it had nothing better to say. */
const GENERIC_TITLES = new Set([
  "web page",
  "website",
  "brand website",
  "official website",
  "home",
  "homepage",
  "untitled",
]);

/** Rendered by their own components, so never repeated in the links row. */
const HANDLED_ELSEWHERE = [
  "instagram.com",
  "google.com/maps",
  "maps.google.com",
  "goo.gl/maps",
];

function normalizeUrl(value: unknown): string | null {
  const text = toCleanString(value);
  if (!text) return null;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function iconForDomain(domain: string): string | null {
  const match = BRAND_ICONS.find(([fragment]) => domain.includes(fragment));
  return match ? match[1] : null;
}

function labelFor(url: string, title: string | null): string {
  const domain = domainOf(url);
  if (!title) return domain;
  const normalized = title.trim().toLowerCase();
  if (GENERIC_TITLES.has(normalized)) return domain;
  // A title that is just the domain adds nothing over showing the domain.
  if (normalized.replace(/\s+/g, "") === domain.replace(/\./g, "")) return domain;
  return title.trim();
}

function isHandledElsewhere(url: string): boolean {
  const lower = url.toLowerCase();
  return HANDLED_ELSEWHERE.some((fragment) => lower.includes(fragment));
}

/** Listing / directory hosts that must never be promoted as a first-party site. */
const NON_FIRST_PARTY_HOSTS = [
  "wanderlog.com",
  "loopnet.com",
  "crexi.com",
  "cityfeet.com",
  "costar.com",
  "showcase.com",
  "yelp.com",
  "tripadvisor.com",
  "redfin.com",
  "zillow.com",
  "realtor.com",
  "trulia.com",
  "homes.com",
  "google.com",
  "maps.google.com",
];

export function isFirstPartyWebsiteUrl(url: string): boolean {
  const domain = domainOf(url);
  if (!domain) return false;
  return !NON_FIRST_PARTY_HOSTS.some(
    (host) => domain === host || domain.endsWith(`.${host}`)
  );
}

/** String URL, or a nested `{ url }` / `{ website }` object. */
export function websiteUrlFromValue(value: unknown): string | null {
  const direct = normalizeUrl(value);
  if (direct) return direct;
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return (
    normalizeUrl(record.url) ??
    normalizeUrl(record.website) ??
    normalizeUrl(record.website_url) ??
    normalizeUrl(record.href)
  );
}

/** Official site on a verified Maps place, when it is first-party. */
export function firstPartyWebsiteFromMapsRecord(
  record: Record<string, unknown>
): string | null {
  if (!hasVerifiedGoogleMapsPlace(record)) return null;
  const website =
    websiteUrlFromValue(record.website) ?? websiteUrlFromValue(record.website_url);
  if (!website || !isFirstPartyWebsiteUrl(website)) return null;
  return website;
}

/**
 * Top links for a lead, best first, capped so the row stays one or two lines.
 */
export function getLeadTopLinks(
  restaurant: { evidence?: unknown },
  limit = 4
): LeadLink[] {
  const evidence = asRecord(restaurant.evidence);
  const candidates: Array<{ url: string; title: string | null; score: number; detail?: string }> = [];

  for (const [source, payload] of Object.entries(evidence)) {
    const base = source.split(":")[0];
    const record = asRecord(payload);

    if (base === "web_research") {
      for (const entry of asArray(record.results)) {
        const item = asRecord(entry);
        const url = normalizeUrl(item.url);
        if (!url) continue;
        const relevance = Number(item.relevance_score);
        candidates.push({
          url,
          title: toCleanString(item.title),
          score: Number.isFinite(relevance) ? relevance : 0.5,
          detail: toCleanString(item.snippet) ?? undefined,
        });
      }
    }

    if (base === "web_presence") {
      // The stored `official_website` field is a legacy hint. Its selected URL
      // must have its own accepted operator-site observation before the top
      // row calls it official; a same-domain article or another branch cannot
      // supply that authority.
      const presentation = resolveWebsitePresentation(record);
      if (presentation) {
        candidates.push({
          url: presentation.url,
          title: presentation.kind === "official" ? "Official website" : presentation.label,
          score: presentation.kind === "official" ? 1 : 0.72,
          detail: presentation.label,
        });
      }
    }

    if (base === "google_maps") {
      const mapsWebsite = firstPartyWebsiteFromMapsRecord(record);
      if (mapsWebsite) {
        candidates.push({ url: mapsWebsite, title: null, score: 0.95 });
      }
    }
  }

  const seen = new Set<string>();
  const links: LeadLink[] = [];
  for (const candidate of candidates.sort((a, b) => b.score - a.score)) {
    if (isHandledElsewhere(candidate.url)) continue;
    if (isPrivatePressUrl(candidate.url)) continue;
    if (isWhatsOpeningUrl(candidate.url)) continue;
    const domain = domainOf(candidate.url);
    if (seen.has(domain)) continue;
    seen.add(domain);
    links.push({
      url: candidate.url,
      label: labelFor(candidate.url, candidate.title),
      domain,
      icon: iconForDomain(domain),
      detail: candidate.detail,
    });
    if (links.length >= limit) break;
  }

  return links;
}

/**
 * When a verified Maps place has a first-party website and web_presence has
 * none, copy it onto `official_website` so the web-presence card and top
 * links read the same field.
 */
export function applyMapsWebsiteToWebPresence(
  evidence: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!evidence) return evidence ?? null;
  const mapsWebsite = firstPartyWebsiteFromMapsRecord(asRecord(evidence.google_maps));
  if (!mapsWebsite) return evidence;

  const existing = asRecord(evidence.web_presence);
  const already =
    websiteUrlFromValue(existing.best_website_url) ??
    websiteUrlFromValue(existing.official_website) ??
    websiteUrlFromValue(existing.website_url) ??
    websiteUrlFromValue(existing.website) ??
    (typeof existing.has_website === "string"
      ? normalizeUrl(existing.has_website)
      : null);
  if (already) return evidence;

  return {
    ...evidence,
    web_presence: {
      ...existing,
      official_website: { url: mapsWebsite, title: "Official Website" },
      best_website_url: mapsWebsite,
    },
  };
}
