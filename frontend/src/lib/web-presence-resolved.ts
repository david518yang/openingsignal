/**
 * Resolved links the web_presence pipeline already picked.
 *
 * The search lane writes its scored picks to `best_website_url` /
 * `best_instagram_url` and keeps its ranked `website_candidates` /
 * `instagram_candidates` / `social_urls_found`. The card historically read
 * only the older recon spellings (`official_website.url`, `has_website`,
 * keyed `social_media`), so a lead could hold a fully resolved URL while its
 * card rendered nothing. These helpers are the card's backstop for the
 * newer fields.
 */

import {
  extractSocialHandle,
  normalizeHandle,
  profileUrlFromHandle,
} from "@/lib/social-links";
import {
  firstPartyWebsiteFromMapsRecord,
  isFirstPartyWebsiteUrl,
} from "@/lib/lead-links";
import { savedEvidenceRecords } from "@/lib/saved-evidence";

export interface ResolvedInstagramProfile {
  /** Canonical profile URL (always instagram.com, never a post/reel). */
  url: string;
  /** Display handle with the leading `@`. */
  handle: string;
}

const stringOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length > 0 ? value.trim() : null;

/**
 * Best website URL from the search-lane fields, best pick first.
 * Returns null when neither `best_website_url` nor any
 * `website_candidates[].url` holds a plausible URL.
 */
export function resolvedWebsiteUrl(
  webPresence: Record<string, unknown>
): string | null {
  const best = stringOrNull(webPresence.best_website_url);
  if (best && best.includes(".")) return best;
  const candidates = webPresence.website_candidates;
  if (Array.isArray(candidates)) {
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== "object") continue;
      const url = stringOrNull((candidate as Record<string, unknown>).url);
      if (url && url.includes(".")) return url;
    }
  }
  return null;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/**
 * A resolved URL alone is not enough to label a contact as coming from the
 * business website. The underlying evidence must also affirm this lead's
 * location and remain accepted. This deliberately excludes the older bare
 * `official_website` / `has_website` spellings, which are useful display
 * hints but do not carry enough identity proof for contact provenance.
 */
function urlDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function rejectedOrForeign(record: Record<string, unknown>): boolean {
  return record.found === false || record.accepted === false ||
    record.same_location === false || record.is_same_location === false ||
    Boolean(record.rejected_at || record.rejected_reason);
}

function candidateSupportsSelectedWebsite(
  candidate: Record<string, unknown>,
  selectedDomain: string,
): "supported" | "rejected" | "unrelated" {
  const candidateDomain = urlDomain(candidate.url ?? candidate.website ?? candidate.website_url);
  if (candidateDomain !== selectedDomain) return "unrelated";
  if (rejectedOrForeign(candidate)) return "rejected";
  const adjudication = asRecord(candidate.adjudication);
  if (adjudication?.disposition !== "public_evidence" || adjudication?.may_supply_contacts === false) {
    return "rejected";
  }
  return candidate.same_location === true ? "supported" : "rejected";
}

function supportsLeadLocation(record: Record<string, unknown>, selectedUrl: string): boolean {
  if (
    rejectedOrForeign(record) ||
    record.revoked_at
  ) {
    return false;
  }

  const verdict = asRecord(record.verdict);
  if (verdict?.same_location === false || verdict?.customer_ready === false) {
    return false;
  }
  const selectedDomain = urlDomain(selectedUrl);
  if (!selectedDomain) return false;

  const recon = asRecord(record.recon);
  const reconDomain = urlDomain(recon?.has_website);
  let matchedCandidate = false;
  if (reconDomain === selectedDomain) {
    if (recon?.is_same_location !== true || recon?.address_confirmed !== true) return false;
    matchedCandidate = true;
  }

  // Scan every observation for the selected domain even when recon is
  // positive: a later explicit rejection or contact veto is authoritative.
  for (const result of Array.isArray(record.results) ? record.results : []) {
    const candidate = asRecord(result);
    if (!candidate) continue;
    const status = candidateSupportsSelectedWebsite(candidate, selectedDomain);
    if (status === "rejected") return false;
    if (status === "supported") matchedCandidate = true;
  }
  for (const candidateValue of Array.isArray(record.website_candidates) ? record.website_candidates : []) {
    const candidate = asRecord(candidateValue);
    if (!candidate) continue;
    const status = candidateSupportsSelectedWebsite(candidate, selectedDomain);
    if (status === "rejected") return false;
    if (status === "supported") matchedCandidate = true;
  }
  // A record/verdict-wide true is deliberately insufficient: the URL itself
  // must be the accepted same-location candidate, not a sibling article.
  return matchedCandidate;
}

export type WebsitePresentationKind = "official" | "press" | "directory" | "source";
export type WebsitePresentation = {
  url: string;
  kind: WebsitePresentationKind;
  label: string;
  maySupplyContacts: boolean;
};

function matchingWebsiteCandidates(record: Record<string, unknown>, selectedDomain: string) {
  return [record.results, record.website_candidates, record.links, record.sources]
    .flatMap((value) => Array.isArray(value) ? value : [])
    .map(asRecord)
    .filter((candidate): candidate is Record<string, unknown> => Boolean(candidate))
    .filter((candidate) => urlDomain(candidate.url ?? candidate.website ?? candidate.website_url) === selectedDomain);
}

function presentationKind(candidate: Record<string, unknown>): WebsitePresentationKind {
  const kind = String(candidate.kind ?? candidate.source_type ?? candidate.from_query ?? candidate.verification ?? "").toLowerCase();
  if (/press|article|news|media/.test(kind)) return "press";
  if (/directory|listing|tourism|visitor|chamber/.test(kind)) return "directory";
  if (/operator_site|first_party_website|official_website/.test(kind)) return "official";
  return "source";
}

/**
 * A same-location source can be useful press or directory evidence without
 * being the business site. Only an explicitly verified operator-site candidate
 * receives the official label or contact authority.
 */
export function resolveWebsitePresentation(record: Record<string, unknown>): WebsitePresentation | null {
  if (rejectedOrForeign(record) || record.revoked_at) return null;
  const selected = resolvedWebsiteUrl(record);
  const selectedDomain = urlDomain(selected);
  if (!selected || !selectedDomain) return null;
  const candidates = matchingWebsiteCandidates(record, selectedDomain);
  if (candidates.some(rejectedOrForeign)) return null;
  const accepted = candidates.filter((candidate) => {
    const adjudication = asRecord(candidate.adjudication);
    return candidate.same_location === true && adjudication?.disposition === "public_evidence";
  });
  if (!accepted.length) return null;
  const kind = accepted.some((candidate) => presentationKind(candidate) === "official") && isFirstPartyWebsiteUrl(selected)
    ? "official"
    : accepted.some((candidate) => presentationKind(candidate) === "press")
      ? "press"
      : accepted.some((candidate) => presentationKind(candidate) === "directory")
        ? "directory"
        : "source";
  const maySupplyContacts = kind === "official" && accepted.some((candidate) => asRecord(candidate.adjudication)?.may_supply_contacts !== false);
  const label = kind === "official" ? "Official website" : kind === "press" ? "Press article" : kind === "directory" ? "Directory or tourism listing" : "Source page";
  return { url: selected, kind, label, maySupplyContacts };
}

/**
 * Canonical first-party website suitable for a contact-origin label.
 *
 * Only accepted, same-location web evidence may yield a URL. A verified Maps
 * place remains a valid first choice. Hosts are intentionally compared by the
 * contact presenter, so a canonical homepage and a location-page source match.
 */
export function resolveVerifiedLeadWebsite(restaurant: {
  evidence?: unknown;
}): string | null {
  const evidence = asRecord(restaurant.evidence);
  if (!evidence) return null;

  for (const maps of savedEvidenceRecords(evidence.google_maps)) {
    const url = firstPartyWebsiteFromMapsRecord(maps);
    if (url) return url;
  }

  for (const source of ["web_research", "web_presence"] as const) {
    for (const record of savedEvidenceRecords(evidence[source])) {
      const url = resolvedWebsiteUrl(record);
      if (!url) continue;
      const presentation = resolveWebsitePresentation(record);
      if (presentation?.kind === "official" && presentation.maySupplyContacts) return presentation.url;
    }
  }
  return null;
}

/**
 * Best Instagram profile from the search-lane fields, best pick first:
 * `best_instagram_url` (+ `best_instagram_handle`), then
 * `instagram_candidates[]`, then `social_urls_found[]`. Every candidate is
 * canonicalized through the shared social-links validators, so a post/reel
 * URL or a non-instagram.com host never becomes the profile link.
 */
export function resolvedInstagramProfile(
  webPresence: Record<string, unknown>
): ResolvedInstagramProfile | null {
  const candidates: Array<{ url?: unknown; handle?: unknown }> = [];
  if (stringOrNull(webPresence.best_instagram_url)) {
    candidates.push({
      url: webPresence.best_instagram_url,
      handle: webPresence.best_instagram_handle,
    });
  }
  const igCandidates = webPresence.instagram_candidates;
  if (Array.isArray(igCandidates)) {
    for (const candidate of igCandidates) {
      if (candidate && typeof candidate === "object") {
        candidates.push(candidate as { url?: unknown; handle?: unknown });
      }
    }
  }
  const socialUrls = webPresence.social_urls_found;
  if (Array.isArray(socialUrls)) {
    for (const url of socialUrls) {
      if (typeof url === "string") candidates.push({ url });
    }
  }
  for (const candidate of candidates) {
    const url = stringOrNull(candidate.url) ?? undefined;
    const handle =
      extractSocialHandle("instagram", url) ?? normalizeHandle(candidate.handle);
    if (!handle) continue;
    const profileUrl = profileUrlFromHandle("instagram", handle);
    if (profileUrl) return { url: profileUrl, handle: `@${handle}` };
  }
  return null;
}

/** Official Instagram for the public card: lead columns first, then web_presence. */
export function resolveLeadInstagram(restaurant: {
  instagram_handle?: string | null;
  instagram_url?: string | null;
  evidence?: unknown;
}): ResolvedInstagramProfile | null {
  const handle = restaurant.instagram_handle?.trim().replace(/^@/, "");
  if (handle) {
    const storedUrl =
      typeof restaurant.instagram_url === "string" &&
      /^https?:\/\//i.test(restaurant.instagram_url)
        ? restaurant.instagram_url
        : null;
    return {
      url: storedUrl ?? `https://instagram.com/${handle}`,
      handle: `@${handle}`,
    };
  }

  const evidence =
    restaurant.evidence && typeof restaurant.evidence === "object"
      ? (restaurant.evidence as Record<string, unknown>)
      : null;
  const webPresence =
    evidence?.web_presence && typeof evidence.web_presence === "object"
      ? (evidence.web_presence as Record<string, unknown>)
      : null;
  return webPresence ? resolvedInstagramProfile(webPresence) : null;
}
