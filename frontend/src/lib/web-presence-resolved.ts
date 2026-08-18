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
