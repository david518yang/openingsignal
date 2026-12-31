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
  normalizeInstagramHandle,
  profileUrlFromHandle,
} from "@/lib/social-links";
import { firstPartyWebsiteFromMapsRecord, isFirstPartyWebsiteUrl } from "@/lib/website-source";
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

function normalizedUrl(value: unknown): URL | null {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);

    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function selectedUrlMatchesCandidate(candidate: Record<string, unknown>, selected: string): boolean {
  const selectedUrl = normalizedUrl(selected);
  const candidateUrl = normalizedUrl(candidate.url ?? candidate.website ?? candidate.website_url);

  if (!selectedUrl || !candidateUrl) return false;

  if (urlDomain(selectedUrl.toString()) !== urlDomain(candidateUrl.toString())) return false;

  // Only a bare homepage is a canonical site identity. Once a homepage URL
  // carries a location query or hash route, it is as location-specific as a
  // path and must retain its meaningful identity.
  const meaningfulParams = (url: URL) => Array.from(url.searchParams.entries())
    .filter(([key]) => !/^utm_/i.test(key) && !/^(fbclid|gclid)$/i.test(key))
    .sort(([a], [b]) => a.localeCompare(b));

  const selectedParams = meaningfulParams(selectedUrl);

  if (selectedUrl.pathname === "/" && selectedParams.length === 0 && !selectedUrl.hash) return true;

  return selectedUrl.pathname === candidateUrl.pathname &&
    JSON.stringify(selectedParams) === JSON.stringify(meaningfulParams(candidateUrl)) &&
    selectedUrl.hash === candidateUrl.hash;
}

function rejectedOrForeign(record: Record<string, unknown>): boolean {
  const verdict = asRecord(record.verdict);
  const adjudication = asRecord(record.adjudication);
  const disposition = String(adjudication?.disposition ?? "").toLowerCase();

  return record.found === false || record.accepted === false ||
    record.same_location === false || record.is_same_location === false ||
    verdict?.same_location === false || verdict?.customer_ready === false ||
    /reject|hold|quarantine|private/.test(disposition) ||
    Boolean(record.rejected_at || record.rejected_reason);
}

function candidateIsAcceptedLocation(candidate: Record<string, unknown>): boolean {
  const adjudication = asRecord(candidate.adjudication);

  return candidate.same_location === true && adjudication?.disposition === "public_evidence";
}

function presentationKind(candidate: Record<string, unknown>): WebsitePresentationKind {
  const kind = String(candidate.kind ?? candidate.source_type ?? candidate.from_query ?? candidate.verification ?? "").toLowerCase();

  if (/press|article|news|media/.test(kind)) return "press";

  if (/directory|listing|tourism|visitor|chamber/.test(kind)) return "directory";

  if (/operator_site|operator_website|first_party_website|official_website/.test(kind)) return "official";

  return "source";
}

function allWebsiteCandidates(record: Record<string, unknown>): Record<string, unknown>[] {
  return [record.results, record.website_candidates, record.links, record.sources]
    .flatMap((value) => Array.isArray(value) ? value : [])
    .flatMap((value) => {
      const candidate = asRecord(value);

      return candidate ? [candidate] : [];
    });
}

/** Explicit rejection of the selected URL takes precedence over Maps fallback. */
export function websitePresentationVetoed(record: Record<string, unknown>): boolean {
  if (rejectedOrForeign(record) || record.revoked_at) return true;
  const selected = resolvedWebsiteUrl(record);

  if (!selected) return false;

  return allWebsiteCandidates(record).some(
    (candidate) => selectedUrlMatchesCandidate(candidate, selected) && rejectedOrForeign(candidate)
  );
}

export type WebsitePresentationKind = "official" | "press" | "directory" | "source";

export type WebsitePresentation = {
  url: string;
  kind: WebsitePresentationKind;
  label: string;
  maySupplyContacts: boolean;
};

/**
 * `website_candidates` as the browser may have it: only the entries for a site
 * we already present, which prove or veto that site. Every other entry is an
 * unverified search guess and stays on the server. If the site we would pick is
 * itself a rejected guess, only the rejection goes out: it stops the card from
 * calling the Maps website official.
 */
export function withPublicWebsiteCandidates(record: Record<string, unknown>): Record<string, unknown> {
  const { website_candidates: candidates, ...rest } = record;

  if (!Array.isArray(candidates)) return record;
  const firstGuess = resolvedWebsiteUrl(record);

  if (firstGuess && !stringOrNull(record.best_website_url) && websitePresentationVetoed(record)) {
    return { ...rest, website_candidates: [{ url: firstGuess, same_location: false }] };
  }

  const presented = [stringOrNull(record.best_website_url), stringOrNull(asRecord(record.official_website)?.url)];

  if (firstGuess && resolveWebsitePresentation(record)) presented.push(firstGuess);

  const kept = candidates.filter((value) => {
    const candidate = asRecord(value);

    return candidate !== null && presented.some((url) => url !== null && selectedUrlMatchesCandidate(candidate, url));
  });

  return kept.length > 0 ? { ...rest, website_candidates: kept } : rest;
}

/**
 * A same-location source can be useful press or directory evidence without
 * being the business site. Only an explicitly verified operator-site candidate
 * receives the official label or contact authority.
 */
export function resolveWebsitePresentation(record: Record<string, unknown>, selectedOverride?: string): WebsitePresentation | null {
  if (websitePresentationVetoed(record)) return null;
  const selected = selectedOverride ?? resolvedWebsiteUrl(record);

  if (!selected) return null;

  const selectedCandidates = allWebsiteCandidates(record).filter(
    (candidate) => selectedUrlMatchesCandidate(candidate, selected)
  );

  const accepted = selectedCandidates.filter(candidateIsAcceptedLocation);

  if (!accepted.length) return null;

  // A selected URL's own result is authoritative. A same-domain record for a
  // different location cannot make a location-page URL official.
  const explicitOfficial = stringOrNull(asRecord(record.official_website)?.url);

  const official = accepted.filter((candidate) => isFirstPartyWebsiteUrl(selected) && (
    presentationKind(candidate) === "official" || Boolean(explicitOfficial
      && selectedUrlMatchesCandidate(candidate, explicitOfficial)
      && selectedUrlMatchesCandidate({ url: explicitOfficial }, selected))
  ));

  const kind = official.length ? "official"
    : accepted.some((candidate) => presentationKind(candidate) === "press") ? "press"
    : accepted.some((candidate) => presentationKind(candidate) === "directory") ? "directory"
    : "source";

  // Missing contact permission is not permission. Press and directories stay
  // useful visible sources regardless of whether they may supply contacts.
  const maySupplyContacts = official.length > 0 &&
    !official.some((candidate) => asRecord(candidate.adjudication)?.may_supply_contacts === false) &&
    official.some((candidate) => asRecord(candidate.adjudication)?.may_supply_contacts === true);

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
export function resolveVerifiedLeadWebsites(restaurant: { evidence?: unknown }): string[] {
  const evidence = asRecord(restaurant.evidence);

  if (!evidence) return [];
  const urls: string[] = [];
  const add = (url: string | null) => { if (url && !urls.includes(url)) urls.push(url); };

  for (const maps of savedEvidenceRecords(evidence.google_maps)) add(firstPartyWebsiteFromMapsRecord(maps));

  for (const source of ["web_research", "web_presence"] as const) for (const record of savedEvidenceRecords(evidence[source])) {
    const explicit = stringOrNull(asRecord(record.official_website)?.url);

    for (const selected of [explicit, resolvedWebsiteUrl(record)].filter((url): url is string => Boolean(url))) {
      const presentation = resolveWebsitePresentation(record, selected);

      if (presentation?.kind === "official" && presentation.maySupplyContacts) add(presentation.url);
    }
  }

  return urls;
}

export function resolveVerifiedLeadWebsite(restaurant: { evidence?: unknown }): string | null {
  return resolveVerifiedLeadWebsites(restaurant)[0] ?? null;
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
      extractSocialHandle("instagram", url) ?? normalizeInstagramHandle(candidate.handle);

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
  const handle = normalizeInstagramHandle(restaurant.instagram_handle);

  if (handle) {
    const storedUrl =
      typeof restaurant.instagram_url === "string" &&
      extractSocialHandle("instagram", restaurant.instagram_url) === handle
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
