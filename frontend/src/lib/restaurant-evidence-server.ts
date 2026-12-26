import "server-only";
import { reviewedWebEvidenceSource } from "@/lib/reviewed-web-evidence";

import type { SupabaseClient } from "@supabase/supabase-js";
import { RESTAURANT_DETAIL_SELECT } from "@/lib/restaurant-db";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { filterPublicTags } from "@/lib/restaurant-tags";
import {
  formatDisplayAddress,
  hasStreetAddress,
  hasVerifiedGoogleMapsPlace,
} from "@/lib/location-quality";
import {
  formatRestaurantSignalLabel,
  hasAlcoholLicenseSignal,
} from "@/lib/restaurant-signals";
import { collectHeldPersonContacts, collectNormalizedPersonContacts } from "@/lib/person-contacts";
import { unwrapEvidenceEnvelopes } from "@/lib/evidence-envelope";
import { flattenObjectArrayField } from "@/lib/evidence-flatten";
import { attachEvidenceRecord, EVIDENCE_DETAIL_SELECT, RETAIL_EVIDENCE_DETAIL_SELECT, type EvidenceRecordMetadata } from "@/lib/evidence-record";
import { dropPrivatePressPayload, isPrivatePressUrl } from "@/lib/private-press";
import { customerEvidenceNote } from "@/lib/internal-evidence-note";
import { extractSocialHandle, type SocialPlatform } from "@/lib/social-links";
import { applyMapsWebsiteToWebPresence } from "@/lib/lead-links";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { withoutGoogleDetours } from "@/lib/google-detour";
import { visibleWebResearchRows } from "@/lib/web-research-rows";
import {
  isRevokedEvidencePayload,
  stripRevokedEvidence,
} from "@/lib/evidence-revocation";
import { MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";
import { tagLeadSource, type LeadKind } from "@/lib/lead-kind";
import { retailPhotoDisplayUrl } from "@/lib/retail-photo-proxy";

export interface RestaurantEvidenceRow extends EvidenceRecordMetadata {
  id: string;
  restaurant_id: string;
  source: string | null;
  raw_data: unknown;
  collected_at: string | null;
}

interface LeadPhotoRow {
  id?: string;
  restaurant_id?: string;
  source?: string | null;
  storage_path?: string | null;
  public_url?: string | null;
  source_url?: string | null;
  photo_type?: string | null;
  is_primary?: boolean | null;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
  taken_at?: string | null;
  source_url_expires_at?: string | null;
  collected_at?: string | null;
}

function canonicalEvidenceSource(source: string): string {
  let normalized = reviewedWebEvidenceSource(source.trim().toLowerCase().replace(/\s+/g, "_"));
  // Strip overlay suffixes added by manual rescues / lead resolver. Pattern:
  // `<base>:user_overlay_<DATE>`, `<base>:resolver_overlay_<DATE>`,
  // `<base>:vN_overlay`, etc. The overlay carries the same shape as the base
  // source — we want it to render through the same evidence handler.
  const colonIdx = normalized.indexOf(":");

  if (colonIdx > 0) {
    const suffix = normalized.slice(colonIdx + 1);

    if (
      suffix.startsWith("user_overlay") ||
      suffix.startsWith("resolver_overlay") ||
      suffix.startsWith("v") && suffix.endsWith("_overlay") ||
      suffix.endsWith("_overlay")
    ) {
      normalized = normalized.slice(0, colonIdx);
    }
  }

  if (normalized === "health_inspections") return "health_inspection";

  if (normalized === "building_permit") return "building_permits";

  if (normalized === "bakersfield_pdf" || normalized === "burbank_pdf") {
    return "business_license";
  }

  if (normalized === "ca_sos_filing") return "ca_sos";

  if (normalized === "google_maps_manual") return "google_maps";

  if (normalized === "instagram_manual") return "instagram";

  if (normalized.startsWith("matt_overlay_v13_")) return "web_presence";

  if (normalized === "social_media" || normalized === "website_contacts") {
    return "web_presence";
  }

  if (normalized === "web_search") return "web_research";

  // Deep-enrich overlay written beside thin web_research government hits.
  if (normalized === "web_research:enrich") return "web_research";

  // Jurisdiction-specific decision letters / gov PDFs share one card shape.
  if (
    normalized === "gov_record" ||
    normalized.endsWith("_gov_record") ||
    normalized.endsWith("_decision_letter")
  ) {
    return "gov_decision_letter";
  }

  return normalized;
}

const SINGLETON_EVIDENCE_SOURCES = new Set([
  "business_license",
  "cub_entitlement",
  "plan_check",
  "ca_sos",
  "google_maps",
  "health_inspection",
  "web_presence",
  "fbn_filing",
  "opening_analysis",
  "planning_entitlement",
  "gov_decision_letter",
  // yelp_listing enforces UNIQUE (restaurant_id, source) at the DB level —
  // treating it as a singleton guarantees evidence.yelp_listing is always an
  // object (never an array) so EvidenceFeed.tsx can safely read .verdict /
  // .url / .slug without type-guarding for array form.
  "yelp_listing",
  "instagram",
  // instagram_community_feed has UNIQUE (restaurant_id, source) too —
  // one row per restaurant with the latest @<aggregator> post that
  // mentions it.
  "instagram_community_feed",
]);

const MULTI_EVIDENCE_SOURCES = new Set([
  "abc_key_people",
  "media_feed",
]);

const HIDDEN_EVIDENCE_SOURCES = new Set([
  "manual_audit",
  "manual_context",
  "google_maps_reverify_attempt",
]);

/** Live ABC `status` — do not invent Active just because a row exists. */
function firstAbcLicenseStatus(licenses: unknown[]): string | null {
  for (const license of licenses) {
    if (!license || typeof license !== "object" || Array.isArray(license)) continue;
    const row = license as Record<string, unknown>;

    for (const key of ["status", "license_status"] as const) {
      const value = row[key];

      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }

  return null;
}

/**
 * Internal triage probes that are stored under a customer-facing source name.
 *
 * `thin_web_enrich_v2` writes its raw Serper response under `web_research`,
 * alongside a `classification` block holding a keep/kill verdict — 423 prod
 * rows, 117 of them kills. The searches it runs are name-only, so the hits are
 * routinely about something else entirely: the probe on Lovestory (743 5th Ave,
 * San Diego) returned a concert listing for the musician Isabella Lovestory and
 * killed the lead on the AC Hotel that occupies the address.
 *
 * That is an internal negative probe. It is legitimate triage input and it is
 * not customer evidence, so it is dropped here rather than rendered — the panel
 * shows what a rep can check, not what the pipeline thought while deciding.
 */
function isInternalProbePayload(payload: unknown): boolean {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }

  const record = payload as Record<string, unknown>;
  const method = typeof record._method === "string" ? record._method : "";

  if (method.startsWith("thin_web_enrich")) return true;
  // A bare keep/kill verdict with no researched fact attached is a decision
  // about the lead, not evidence for it.
  const classification = record.classification;

  const decision =
    classification && typeof classification === "object"
      ? (classification as Record<string, unknown>).decision
      : null;

  return decision === "kill" || decision === "keep";
}

/** Drop operator working labels from `note`, and the operator's own `internal_note`, before any card reads it. */
function withCustomerNote(payload: unknown): unknown {
  const record = asRecord(payload);

  if (!record) return payload;

  if ("internal_note" in record) {
    const clean = { ...record };
    delete clean.internal_note;

    return withCustomerNote(clean);
  }

  if (typeof record.note !== "string") return payload;
  const { note, ...rest } = record;
  const kept = customerEvidenceNote(note);

  return kept ? { ...rest, note: kept } : rest;
}

function isHiddenEvidenceSource(source: string): boolean {
  if (HIDDEN_EVIDENCE_SOURCES.has(source)) return true;

  // Internal triage / audit noise — keep official filings customer-visible.
  if (
    source.startsWith("manual_triage") ||
    source.startsWith("manual_") ||
    source.startsWith("round") ||
    source.startsWith("audit_") ||
    source.includes("_audit")
  ) {
    return true;
  }

  return false;
}

interface VerifiedSourceInput {
  url?: unknown;
  title?: unknown;
  description?: unknown;
}

function toStringValue(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

function detectWebsiteUrl(payload: Record<string, unknown>): string | null {
  const officialWebsite = payload.official_website;

  const officialWebsiteUrl =
    typeof officialWebsite === "object" && officialWebsite !== null
      ? toStringValue((officialWebsite as Record<string, unknown>).url)
      : null;

  const candidates = [
    payload?.has_website,
    payload?.website_url,
    payload?.website,
    payload?.url,
    officialWebsiteUrl,
  ];

  for (const candidate of candidates) {
    const trimmed = toStringValue(candidate);

    if (!trimmed) continue;

    if (trimmed) return trimmed;
  }

  return null;
}

const HANDLE_PLATFORM_ALIASES: Record<string, SocialPlatform> = {
  instagram: "instagram",
  facebook: "facebook",
  tiktok: "tiktok",
  twitter: "twitter",
  x: "twitter",
  yelp: "yelp",
};

// Post/reel/story URLs carry a content id in their path, not a username —
// extractSocialHandle returns undefined for those instead of a bogus
// "@<shortcode>" handle.
function toHandleFromUrl(platform: string, url: string): string | undefined {
  const socialPlatform = HANDLE_PLATFORM_ALIASES[platform.toLowerCase()];

  if (!socialPlatform) return undefined;
  const handle = extractSocialHandle(socialPlatform, url);

  return handle ? `@${handle}` : undefined;
}

function normalizeWebPresencePayload(rawPayload: unknown): unknown {
  if (!rawPayload || typeof rawPayload !== "object") {
    return rawPayload;
  }

  const payload = rawPayload as Record<string, unknown>;

  const hasCanonicalWebPresenceKeys =
    Object.prototype.hasOwnProperty.call(payload, "social_media") ||
    Object.prototype.hasOwnProperty.call(payload, "official_website") ||
    Object.prototype.hasOwnProperty.call(payload, "news_articles") ||
    Object.prototype.hasOwnProperty.call(payload, "delivery_apps");

  const socialMediaRaw = payload.social_media;

  const socialMediaIsCanonicalObject =
    socialMediaRaw &&
    typeof socialMediaRaw === "object" &&
    !Array.isArray(socialMediaRaw);

  const directUrlArray = (value: unknown): string[] =>
    Array.isArray(value)
      ? (value as unknown[])
          .map(toStringValue)
          .filter((url): url is string => Boolean(url))
      : [];

  const directWebsiteUrls = [
    ...directUrlArray(payload.websites),
    ...directUrlArray(payload.website_urls),
  ];

  const directSocialMedia: Record<string, { url: string; handle?: string }> = {};

  for (const [platform, value] of [
    ["instagram", payload.instagram_urls],
    ["facebook", payload.facebook_urls],
    ["yelp", payload.yelp_urls],
    ["tiktok", payload.tiktok_urls],
    ["twitter", payload.twitter_urls ?? payload.x_urls],
  ] as const) {
    const firstUrl = directUrlArray(value)[0];

    if (!firstUrl) continue;
    const normalizedUrl = firstUrl.startsWith("http") ? firstUrl : `https://${firstUrl}`;
    directSocialMedia[platform] = {
      url: normalizedUrl,
      handle: toHandleFromUrl(platform, normalizedUrl),
    };
  }

  if (
    !hasCanonicalWebPresenceKeys &&
    (directWebsiteUrls.length > 0 || Object.keys(directSocialMedia).length > 0)
  ) {
    const websiteUrl = directWebsiteUrls[0];

    return {
      ...payload,
      social_media: directSocialMedia,
      official_website: websiteUrl
        ? {
            url: websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`,
            title: "Official Website",
          }
        : undefined,
    };
  }

  if (hasCanonicalWebPresenceKeys && socialMediaIsCanonicalObject) {
    const officialWebsiteUrl = detectWebsiteUrl(payload);

    if (
      officialWebsiteUrl &&
      !Object.prototype.hasOwnProperty.call(payload, "official_website")
    ) {
      return {
        ...payload,
        official_website: {
          url: officialWebsiteUrl.startsWith("http")
            ? officialWebsiteUrl
            : `https://${officialWebsiteUrl}`,
          title: "Official Website",
        },
      };
    }
  }

  if (hasCanonicalWebPresenceKeys) {
    const socialMedia: Record<string, { url: string; handle?: string }> = {};

    if (Array.isArray(socialMediaRaw)) {
      for (const item of socialMediaRaw) {
        const rawUrl = toStringValue(item);

        if (!rawUrl) continue;

        const normalizedUrl = rawUrl.startsWith("http")
          ? rawUrl
          : `https://${rawUrl}`;

        let platform = "website";

        try {
          const host = new URL(normalizedUrl).hostname
            .replace(/^www\./, "")
            .toLowerCase();

          platform = host.split(".")[0] || "website";

          if (host === "x.com") platform = "x";
        } catch {
          // Keep the generic key; malformed URLs are filtered below.
        }

        socialMedia[platform] = {
          url: normalizedUrl,
          handle: toHandleFromUrl(platform, normalizedUrl),
        };
      }
    }

    const officialWebsiteUrl = detectWebsiteUrl(payload);

    if (Object.keys(socialMedia).length === 0 && !officialWebsiteUrl) {
      return payload;
    }

    return {
      ...payload,
      social_media: socialMediaIsCanonicalObject
        ? socialMediaRaw
        : socialMedia,
      official_website:
        officialWebsiteUrl
          ? {
              url: officialWebsiteUrl.startsWith("http")
                ? officialWebsiteUrl
                : `https://${officialWebsiteUrl}`,
              title: "Official Website",
            }
          : payload.official_website,
    };
  }

  const socialPlatforms = Array.isArray(payload.social_platforms)
    ? (payload.social_platforms as unknown[])
      .map((p: unknown) =>
        typeof p === "string" ? p.trim().toLowerCase() : ""
      )
      .filter(Boolean)
    : [];

  const verifiedSources = Array.isArray(payload.verified_sources)
    ? (payload.verified_sources as unknown[]).map((entry): VerifiedSourceInput => {
        if (!entry || typeof entry !== "object") {
          return {};
        }

        return {
          url: (entry as { url?: unknown }).url,
          title: (entry as { title?: unknown }).title,
          description: (entry as { description?: unknown }).description,
        };
      })
    : [];

  const socialMedia: Record<string, { url: string; handle?: string }> = {};
  let officialWebsiteUrl = detectWebsiteUrl(payload);

  for (const source of verifiedSources) {
    const rawUrl = typeof source?.url === "string" ? source.url.trim() : "";
    const title = typeof source?.title === "string" ? source.title.toLowerCase() : "";

    const description =
      typeof source?.description === "string"
        ? source.description.toLowerCase()
        : "";

    if (!rawUrl && !title && !description) continue;

    const normalizedUrl = rawUrl
      ? rawUrl.startsWith("http")
        ? rawUrl
        : `https://${rawUrl}`
      : null;

    const looksLike = (platform: string): boolean => {
      const platformLabel = platform.toLowerCase();

      if (title.includes(platformLabel) || description.includes(platformLabel)) {
        return true;
      }

      if (!normalizedUrl) return false;

      return normalizedUrl.toLowerCase().includes(`${platformLabel}.`);
    };

    if (socialPlatforms.includes("instagram") && looksLike("instagram") && normalizedUrl) {
      socialMedia.instagram = {
        url: normalizedUrl,
        // Titles are arbitrary text ("Opening") — only trust one as a
        // handle when it is literally written as @handle.
        handle:
          toHandleFromUrl("instagram", normalizedUrl) ??
          (typeof source.title === "string" && source.title.trim().startsWith("@")
            ? source.title.trim()
            : undefined),
      };
      continue;
    }

    if (socialPlatforms.includes("facebook") && looksLike("facebook") && normalizedUrl) {
      socialMedia.facebook = {
        url: normalizedUrl,
        handle: source.title?.toString(),
      };
      continue;
    }

    if (socialPlatforms.includes("yelp") && looksLike("yelp") && normalizedUrl) {
      socialMedia.yelp = {
        url: normalizedUrl,
        handle: source.title?.toString(),
      };
      continue;
    }

    if (socialPlatforms.includes("tiktok") && looksLike("tiktok") && normalizedUrl) {
      socialMedia.tiktok = {
        url: normalizedUrl,
        handle: source.title?.toString(),
      };
      continue;
    }

    if (socialPlatforms.includes("twitter") &&
        (looksLike("twitter") || looksLike("x")) &&
        normalizedUrl) {
      socialMedia.twitter = {
        url: normalizedUrl,
        handle: source.title?.toString(),
      };
      continue;
    }

    if (
      socialPlatforms.includes("website") &&
      !officialWebsiteUrl &&
      normalizedUrl
    ) {
      officialWebsiteUrl = rawUrl;
    }
  }

  const officialWebsite = officialWebsiteUrl
    ? {
        url: officialWebsiteUrl.startsWith("http")
          ? officialWebsiteUrl
          : `https://${officialWebsiteUrl}`,
        title: "Official Website",
      }
    : undefined;

  if (Object.keys(socialMedia).length === 0 && !officialWebsite) {
    return payload;
  }

  return {
    ...payload,
    social_media: socialMedia,
    official_website:
      officialWebsite ?? (payload.official_website as Record<"url", string> | undefined),
  };
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;

  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  if (typeof value === "string") {
    const n = Number(value);

    return Number.isFinite(n) ? n : null;
  }

  return null;
}

function safeArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;

  if (value === null || value === undefined) return [];

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);

      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function parseJsonSafe(value: unknown) {
  if (value === null || value === undefined) return null;

  if (typeof value === "object") return value;

  if (typeof value !== "string") return null;
  const s = value.trim();

  if (!s) return null;

  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

interface InstagramPhotoSourceCandidate {
  postUrl: string;
  imageUrls: string[];
}

const INSTAGRAM_DIRECT_POST_URL_KEYS = [
  "post_url",
  "url",
  "permalink",
  "instagram_url",
  "source_url",
] as const;

const INSTAGRAM_IMAGE_URL_KEYS = [
  "stored_image_url",
  "storage_image_url",
  "supabase_image_url",
  "public_image_url",
  "image_public_url",
  "image_url",
  "thumbnail_url",
  "media_url",
  "display_url",
  "cdn_url",
  "photo_url",
  "public_url",
  "source_url",
] as const;

const INSTAGRAM_IMAGE_ARRAY_KEYS = [
  "stored_image_urls",
  "storage_image_urls",
  "supabase_image_urls",
  "public_image_urls",
  "image_urls",
  "images",
  "media",
  "photos",
  "image_gallery",
] as const;

function normalizeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    return trimmed;
  } catch {
    return null;
  }
}

function isInstagramPostUrl(value: unknown): value is string {
  const url = normalizeHttpUrl(value);

  if (!url) return false;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    return (
      host === "instagram.com" &&
      /^\/(?:p|reel|tv)\//i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function isInstagramPhotoSource(source: unknown): boolean {
  return (
    typeof source === "string" &&
    /\b(?:instagram|ig)\b/i.test(source.replace(/[_:.-]+/g, " "))
  );
}

function isLikelyExpiringInstagramMediaUrl(value: unknown): boolean {
  const url = normalizeHttpUrl(value);

  if (!url) return false;

  try {
    const host = new URL(url).hostname.toLowerCase();

    return (
      host.includes("cdninstagram") ||
      host.includes("fbcdn.net") ||
      host.startsWith("scontent") ||
      host.includes(".scontent")
    );
  } catch {
    return false;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function asUnknownArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;

  if (value === null || value === undefined) return [];

  return [value];
}

function collectInstagramPostUrls(record: Record<string, unknown>): string[] {
  const urls = new Set<string>();

  for (const key of INSTAGRAM_DIRECT_POST_URL_KEYS) {
    const value = record[key];

    if (isInstagramPostUrl(value)) {
      urls.add(value.trim());
    }
  }

  return Array.from(urls);
}

function collectInstagramImageUrls(value: unknown, depth = 0): string[] {
  const record = asRecord(value);

  if (!record || depth > 2) return [];

  const urls = new Set<string>();

  for (const key of INSTAGRAM_IMAGE_URL_KEYS) {
    const url = normalizeHttpUrl(record[key]);

    if (url) urls.add(url);
  }

  for (const key of INSTAGRAM_IMAGE_ARRAY_KEYS) {
    const entry = record[key];

    if (!entry) continue;

    for (const item of asUnknownArray(entry)) {
      const itemUrl = normalizeHttpUrl(item);

      if (itemUrl) {
        urls.add(itemUrl);
        continue;
      }

      for (const nested of collectInstagramImageUrls(item, depth + 1)) {
        urls.add(nested);
      }
    }
  }

  return Array.from(urls);
}

function appendInstagramCandidate(
  candidates: InstagramPhotoSourceCandidate[],
  postUrl: string,
  imageUrls: string[]
) {
  const existing = candidates.find((candidate) => candidate.postUrl === postUrl);

  if (existing) {
    existing.imageUrls = Array.from(new Set(existing.imageUrls.concat(imageUrls)));

    return;
  }

  candidates.push({ postUrl, imageUrls: Array.from(new Set(imageUrls)) });
}

function collectInstagramCandidatesFromPayload(
  payload: unknown,
  candidates: InstagramPhotoSourceCandidate[]
) {
  const record = asRecord(payload);

  if (!record) return;

  const postUrls = collectInstagramPostUrls(record);
  const imageUrls = collectInstagramImageUrls(record);

  for (const postUrl of postUrls) {
    appendInstagramCandidate(candidates, postUrl, imageUrls);
  }

  for (const nested of asUnknownArray(record.source_posts)) {
    collectInstagramCandidatesFromPayload(nested, candidates);
  }

  const coverage = asRecord(record.coverage);

  if (coverage) {
    for (const nested of asUnknownArray(coverage.source_posts)) {
      collectInstagramCandidatesFromPayload(nested, candidates);
    }
  }

  const summary = asRecord(record.summary);

  if (summary) {
    collectInstagramCandidatesFromPayload(summary.grand_opening_post, candidates);
  }

  collectInstagramCandidatesFromPayload(record.grand_opening_post, candidates);
  collectInstagramCandidatesFromPayload(record.latest_post, candidates);
  collectInstagramCandidatesFromPayload(record.post, candidates);
}

function collectInstagramPhotoSourceCandidates(
  evidence: unknown,
  source: unknown
): InstagramPhotoSourceCandidate[] {
  const record = asRecord(evidence);

  if (!record) return [];

  const normalizedSource = typeof source === "string" ? source.toLowerCase() : "";

  const evidenceKeys =
    normalizedSource.includes("instagram_community_feed")
      ? ["instagram_community_feed"]
      : normalizedSource.includes("instagram_analysis")
        ? ["instagram_analysis"]
        : ["instagram_community_feed", "instagram_analysis"];

  const candidates: InstagramPhotoSourceCandidate[] = [];

  for (const key of evidenceKeys) {
    for (const payload of asUnknownArray(record[key])) {
      collectInstagramCandidatesFromPayload(payload, candidates);
    }
  }

  return candidates;
}

function comparableUrl(value: unknown): string | null {
  const url = normalizeHttpUrl(value);

  if (!url) return null;

  try {
    const parsed = new URL(url);

    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

function resolveInstagramPostUrlForPhoto(
  photo: LeadPhotoRow,
  evidence: unknown
): string | null {
  if (isInstagramPostUrl(photo.source_url)) {
    return photo.source_url.trim();
  }

  const candidates = collectInstagramPhotoSourceCandidates(evidence, photo.source);

  if (!candidates.length) return null;

  const photoUrlKeys = [
    comparableUrl(photo.source_url),
    comparableUrl(photo.public_url),
  ].filter(Boolean);

  const matched = candidates.find((candidate) =>
    candidate.imageUrls.some((imageUrl) =>
      photoUrlKeys.includes(comparableUrl(imageUrl))
    )
  );

  if (matched) return matched.postUrl;

  const hasExpiringMediaUrl =
    Boolean(photo.source_url_expires_at) ||
    isLikelyExpiringInstagramMediaUrl(photo.source_url);

  if (hasExpiringMediaUrl && candidates.length === 1) {
    return candidates[0].postUrl;
  }

  return null;
}

function enrichLeadPhotoSourceUrls(
  photos: LeadPhotoRow[],
  evidence: unknown
): LeadPhotoRow[] {
  if (!photos.length || !evidence) return photos;

  return photos.map((photo) => {
    if (!isInstagramPhotoSource(photo.source)) return photo;
    const postUrl = resolveInstagramPostUrlForPhoto(photo, evidence);

    if (!postUrl) return photo;

    return {
      ...photo,
      source_url: postUrl,
      source_url_expires_at: null,
    };
  });
}

export async function loadLeadPhotos(
  supabaseServer: SupabaseClient,
  restaurantId: string
): Promise<LeadPhotoRow[]> {
  const photosByRestaurant = await loadLeadPhotosByRestaurantIds(
    supabaseServer,
    [restaurantId]
  );

  return photosByRestaurant.get(restaurantId) ?? [];
}

type PhotoTable = "lead_photos_prod" | "retail_photos_prod";

/** One bounded read per table. Both tables share the same columns and order. */
async function loadLeadPhotosByRestaurantIds(
  supabaseServer: SupabaseClient,
  restaurantIds: string[],
  table: PhotoTable = "lead_photos_prod"
): Promise<Map<string, LeadPhotoRow[]>> {
  const photosByRestaurant = new Map<string, LeadPhotoRow[]>();

  if (restaurantIds.length === 0) return photosByRestaurant;

  const { data, error } = await supabaseServer
    .from(table)
    .select(
      "id, restaurant_id, source, storage_path, public_url, photo_type, is_primary, width, height, caption, taken_at, source_url, source_url_expires_at, collected_at"
    )
    .in("restaurant_id", restaurantIds)
    .neq("is_useful", false)
    .order("is_primary", { ascending: false })
    .order("collected_at", { ascending: false })
    .range(0, 4999);

  if (error) console.warn(`[hydrateRestaurantsByIds] Failed to load ${table}`, error);

  for (const row of (data as LeadPhotoRow[] | null) ?? []) {
    const restaurantId = String(row.restaurant_id ?? "");

    if (!restaurantId) continue;
    const existing = photosByRestaurant.get(restaurantId) ?? [];
    existing.push(row);
    photosByRestaurant.set(restaurantId, existing);
  }

  return photosByRestaurant;
}

function sortEvidenceRowsByCollectedAtDesc(
  rows: RestaurantEvidenceRow[]
): RestaurantEvidenceRow[] {
  return [...rows].sort((a, b) => {
    const at = a.collected_at ? new Date(a.collected_at).getTime() : -Infinity;
    const bt = b.collected_at ? new Date(b.collected_at).getTime() : -Infinity;

    return bt - at;
  });
}

/**
 * Cards in the order they earn the right to a URL. A press article about the
 * opening is a better home for `eater.com/...` than the web-research probe that
 * also happened to find it.
 */
const URL_CLAIM_PRIORITY = [
  "press_coverage",
  "media_feed",
  "instagram_analysis",
  "google_maps",
  "web_presence",
  "web_research",
];

/** Sources whose bare presence is itself a signal downstream —
 *  opening-estimate and lead-summary read `evidence.google_maps` to build the
 *  status pill and the "Google listing" signal, so even a URL-only payload
 *  must survive. These still claim their URLs; they are never dropped. */
const URL_CLAIM_NEVER_DROP = new Set(["google_maps"]);

/** Payload keys that hold the record's own link rather than a fact about it. */
const EVIDENCE_URL_KEYS = [
  "url", "source_url", "article_url", "profile_url", "detail_url", "link",
  "website", "website_url", "official_website", "best_website_url",
  "loopnet_url", "maps_url",
];

/** Keys that describe the fetch, not the business. A payload carrying only
 *  these plus a URL says nothing the URL did not already say. */
const EVIDENCE_PROVENANCE_KEYS = new Set([
  ...EVIDENCE_URL_KEYS,
  "collected_at", "scraped_at", "fetched_at", "checked_at", "extracted_at",
  "_extracted_at", "extracted_via", "_extracted_via", "source", "found",
  "schema_version", "freshness_state", "query", "result_count",
]);

/** Compare links by what they point at: scheme, `www.`, trailing slash and
 *  query/fragment differ between scrapers for the identical page. */
function normalizeEvidenceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();

  if (!/^https?:\/\//.test(text)) return null;
  const withoutQuery = text.split("#")[0].split("?")[0].replace(/\/+$/, "");
  const bare = withoutQuery.replace(/^https?:\/\//, "").replace(/^www\./, "");

  return bare || null;
}

function evidenceUrlsOf(payload: unknown): string[] {
  const urls: string[] = [];

  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const entry of value) visit(entry);

      return;
    }

    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;

    for (const key of EVIDENCE_URL_KEYS) {
      const url = normalizeEvidenceUrl(record[key]);

      if (url && urls.indexOf(url) === -1) urls.push(url);
    }

    // Links usually live one level down (normalized.cards[], profile blocks),
    // so claiming must walk nested objects too, not just arrays.
    for (const child of Object.values(record)) {
      if (child && typeof child === "object") visit(child);
    }
  };

  visit(payload);

  return urls;
}

/** True when the payload carries a fact of its own — anything beyond the link
 *  and the bookkeeping of having fetched it. */
function hasContentBeyondUrl(payload: unknown): boolean {
  if (Array.isArray(payload)) return payload.some(hasContentBeyondUrl);

  if (!payload || typeof payload !== "object") return Boolean(payload);

  return Object.entries(payload as Record<string, unknown>).some(
    ([key, value]) => {
      if (EVIDENCE_PROVENANCE_KEYS.has(key)) return false;

      if (value === null || value === undefined || value === "") return false;

      if (Array.isArray(value) && value.length === 0) return false;

      return true;
    }
  );
}

/**
 * One URL, one card. 20.3% of leads carry the same link under two or more of
 * these sources, so the lower-priority card is dropped when the link is the
 * only thing it had to say. A card holding any field of its own survives —
 * losing a real fact to tidy a duplicate link is the worse trade.
 */
function dropDuplicateUrlOnlyCards(merged: Record<string, unknown>): void {
  const claimed = new Set<string>();

  for (const source of URL_CLAIM_PRIORITY) {
    if (!(source in merged)) continue;
    const payload = merged[source];
    const urls = evidenceUrlsOf(payload);

    if (urls.length === 0) continue;
    const everyUrlAlreadyClaimed = urls.every((url) => claimed.has(url));

    if (
      everyUrlAlreadyClaimed &&
      !URL_CLAIM_NEVER_DROP.has(source) &&
      !hasContentBeyondUrl(payload)
    ) {
      delete merged[source];
      continue;
    }

    urls.forEach((url) => claimed.add(url));
  }
}

/** New York's register dates a place that it has not inspected yet 1900-01-01. */
const isUninspected = (record: Record<string, unknown>): boolean =>
  [record.inspection_date, record.source_event_date].some((day) => String(day).startsWith("1900-01-01"));

/** Drops the register's "not inspected yet" lines; null when no real inspection is left. */
function dropUninspected(payload: unknown): unknown {
  const record = asRecord(payload);

  if (!record) return payload;

  if (!Array.isArray(record.inspections)) return isUninspected(record) ? null : payload;
  const inspections = record.inspections.filter((line) => !isUninspected(asRecord(line) ?? {}));

  if (inspections.length === record.inspections.length) return payload;

  return inspections.length > 0 ? { ...record, inspections } : null;
}

/** The register's row without its empty visits and days: the place is known and waits for its first visit. */
function withoutEmptyVisits(payload: unknown): unknown {
  const entries = Object.entries(asRecord(payload) ?? {});

  return Object.fromEntries(
    entries.filter(([key, value]) => key !== "inspections" && !String(value).startsWith("1900-01-01"))
  );
}

export function mergeEvidenceRows(
  rows: RestaurantEvidenceRow[]
): Record<string, unknown> | null {
  if (!rows.length) return null;

  const grouped = new Map<string, unknown[]>();
  let uninspected: unknown = null;
  const sortedRows = sortEvidenceRowsByCollectedAtDesc(rows);

  for (const row of sortedRows) {
    const source = canonicalEvidenceSource(String(row.source ?? "").trim());

    if (!source) continue;

    if (isHiddenEvidenceSource(source)) continue;

    const rawPayload = parseJsonSafe(row.raw_data) ?? row.raw_data ?? null;

    // Backstop: never merge a soft-revoked evidence row (raw_data.revoked_at).
    if (isRevokedEvidencePayload(rawPayload)) continue;

    // A triage probe stored under a customer-facing source name is still a
    // triage probe. Judge the payload, not the label on it.
    if (isInternalProbePayload(rawPayload)) continue;
    const parsedRaw = unwrapEvidenceEnvelopes(withCustomerNote(rawPayload));
    const parsed = attachEvidenceRecord(parsedRaw, row);

    if (parsed === null) continue;
    const pressChecked = dropPrivatePressPayload(withoutGoogleDetours(parsed));
    const visible = source === "health_inspection" ? dropUninspected(pressChecked) : pressChecked;

    if (visible == null) {
      if (pressChecked != null) uninspected ??= withoutEmptyVisits(pressChecked);
      continue;
    }

    const existing = grouped.get(source) ?? [];
    existing.push(visible);
    grouped.set(source, existing);
  }

  // The only evidence of a place is still an early signal.
  if (grouped.size === 0 && uninspected !== null) grouped.set("health_inspection", [uninspected]);

  if (grouped.size === 0) return null;

  const merged: Record<string, unknown> = {};

  grouped.forEach((payloads, source) => {
    if (payloads.length === 0) return;

    if (source === "abc_licenses") {
      merged[source] = flattenObjectArrayField(payloads, "licenses", [
        "state", "state_code", "state_name", "jurisdiction", "agency",
        "source_portal", "catalog_key",
        "_evidence_record",
        "collected_at",
        "report_date",
        "abc_export_report_date",
        "discovered_via",
        "_source_of_truth",
        "_restored_at",
        "_date_fields_extracted_at",
      ], ["source_record_url", "source_url"]);

      return;
    }

    if (source === "building_permits") {
      // The parent payload carries the portal attribution
      // (`source_portal`, `source_url`) and the human-readable
      // `opening_signal`; without these keys the flatten dropped them
      // before the card ever saw them.
      merged[source] = flattenObjectArrayField(payloads, "permits", [
        "_evidence_record",
        "collected_at",
        "source_portal",
        "source_url",
        "agency",
        "opening_signal",
      ]);

      return;
    }

    if (source === "instagram_analysis") {
      // Unwrap single payloads so the frontend's `readNormalizedCards` finds
      // `raw_data.normalized.cards[]` at the expected level. Multi-row leads
      // still get the array form (legacy path handles both shapes).
      merged[source] = payloads.length === 1 ? payloads[0] : payloads;

      return;
    }

    if (source === "web_research") {
      merged[source] = visibleWebResearchRows(payloads as Record<string, unknown>[]);

      return;
    }

    if (SINGLETON_EVIDENCE_SOURCES.has(source)) {
      const value = payloads[0];
      merged[source] =
        source === "web_presence"
          ? normalizeWebPresencePayload(value)
          : value;

      return;
    }

    if (MULTI_EVIDENCE_SOURCES.has(source)) {
      merged[source] = payloads;

      return;
    }

    merged[source] = payloads.length === 1 ? payloads[0] : payloads;
  });

  dropDuplicateUrlOnlyCards(merged);

  if (Object.keys(merged).length === 0) return null;

  return applyMapsWebsiteToWebPresence(merged);
}

export function normalizeRestaurantRow(row: any, evidenceOverride?: unknown) {
  const lat = toNumberOrNull(row.lat ?? row.latitude);
  const lon = toNumberOrNull(row.lon ?? row.longitude);

  const rawStreet =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;

  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;
  const computedAddress = formatDisplayAddress(rawStreet, city, state, zip);

  const fallbackEvidence = stripRevokedEvidence(
    parseJsonSafe(row.evidence) ?? row.evidence ?? null
  );

  const evidence =
    evidenceOverride === undefined ? fallbackEvidence : evidenceOverride;

  const emails = safeArray(row.emails);
  const phoneNumbers = normalizePhoneNumbers(row.phone_numbers);

  const people = collectNormalizedPersonContacts({
    people: row.people,
    emails: row.emails,
    phone_numbers: row.phone_numbers,
    evidence,
  });

  // Hide internal system/provenance tags. See src/lib/restaurant-tags.ts.
  const tags = filterPublicTags(row.tags);

  const evidenceAddress =
    evidence && typeof evidence === "object" && "google_maps" in evidence
      ? (() => {
          const googleMaps = (evidence as Record<string, unknown>).google_maps;

          if (!hasVerifiedGoogleMapsPlace(googleMaps)) return null;
          const addressValue = (googleMaps as Record<string, unknown>).address;

          return hasStreetAddress(addressValue, city, state, zip)
            ? formatDisplayAddress(addressValue, city, state, zip)
            : null;
        })()
      : null;

  const openingEstimateJson = parseJsonSafe(row.opening_estimate_json) ?? row.opening_estimate_json ?? null;

  const leadAnalysisJson = parseJsonSafe(row.lead_analysis_json) ?? row.lead_analysis_json ?? null;

  const industryOpportunitiesJson = parseJsonSafe(row.industry_opportunities_json) ?? row.industry_opportunities_json ?? null;
  const legacyEstimate = deriveLegacyOpeningEstimate(row, openingEstimateJson);

  const abcLicenses = Array.isArray((evidence as any)?.abc_licenses)
    ? (evidence as any).abc_licenses
    : [];

  const buildingPermits = Array.isArray((evidence as any)?.building_permits)
    ? (evidence as any).building_permits
    : [];

  const latestPermit =
    buildingPermits
      .map((p: any) => {
        const d = p?.permit_issue_date ?? p?.issue_date ?? p?.date ?? null;
        const ts = d ? new Date(d).getTime() : NaN;

        return { p, ts };
      })
      .filter((x: any) => Number.isFinite(x.ts))
      .sort((a: any, b: any) => b.ts - a.ts)[0]?.p ?? null;

  return {
    ...row,
    llc_name:
      row.llc_name ??
      row.business_entity_name ??
      row.business_name ??
      row.businessName ??
      null,
    dba_name:
      row.dba_name ??
      row.restaurant_name ??
      row.business_name ??
      row.businessName ??
      null,
    concept_type: row.concept_type ?? row.restaurant_type ?? null,
    address: (computedAddress || evidenceAddress || null) as string | null,
    zip_code: (row.zip_code || zip || null) as string | null,
    city: row.city ?? city ?? null,
    state: row.state ?? state ?? null,
    restaurant_name: row.restaurant_name ?? row.dba_name ?? null,
    business_entity_name:
      row.business_entity_name ?? row.llc_name ?? row.business_name ?? null,
    restaurant_type: row.restaurant_type ?? row.concept_type ?? null,
    start_date:
      row.start_date ??
      row.location_start_date ??
      row.locationStartDate ??
      null,
    evidence,
    people,
    // Held people (architect, landlord, agent service, prior tenant) are not
    // outreach contacts, but the panel lists them apart so they do not vanish.
    held_people: collectHeldPersonContacts({ people: row.people }),
    phone_numbers: phoneNumbers,
    tags,
    has_alcohol_license:
      typeof row.has_alcohol_license === "boolean"
        ? row.has_alcohol_license
        : abcLicenses.length > 0 || hasAlcoholLicenseSignal(row.signal_abc_license),
    alcohol_license_details:
      Array.isArray(row.alcohol_license_details) && row.alcohol_license_details.length
        ? row.alcohol_license_details
        : abcLicenses,
    alcohol_license_status:
      row.alcohol_license_status ??
      firstAbcLicenseStatus(abcLicenses) ??
      formatRestaurantSignalLabel(row.signal_abc_license) ??
      (abcLicenses.length > 0 ? "Active" : "None"),
    latest_permit_date:
      row.latest_permit_date ??
      row.permit_issue_date ??
      latestPermit?.permit_issue_date ??
      latestPermit?.issue_date ??
      null,
    latest_permit_type:
      row.latest_permit_type ??
      latestPermit?.permit_type ??
      latestPermit?.permit_category ??
      null,
    latest_permit_desc:
      row.latest_permit_desc ??
      latestPermit?.work_description ??
      latestPermit?.description ??
      null,
    building_permit_number:
      row.building_permit_number ??
      latestPermit?.permit_number ??
      latestPermit?.permit_id ??
      null,
    lat,
    lon,
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
    emails: Array.isArray(emails) ? emails : [],
    opening_estimate_json: openingEstimateJson,
    lead_analysis_json: leadAnalysisJson,
    industry_opportunities_json: industryOpportunitiesJson,
    estimated_opening_start: legacyEstimate.estimated_opening_start,
    estimated_opening_end: legacyEstimate.estimated_opening_end,
    opening_estimate_method: legacyEstimate.opening_estimate_method,
    analysis_pipeline_version: row.analysis_pipeline_version ?? null,
    analysis_generated_at: row.analysis_generated_at ?? null,
    lead_kind: row.lead_kind === "retail" ? "retail" : "food",
    source_table:
      row.source_table === "retail_leads_prod" || row.lead_kind === "retail"
        ? "retail_leads_prod"
        : "restaurants_prod",
  };
}

export type HydratedRestaurant = ReturnType<typeof normalizeRestaurantRow> & {
  photos: LeadPhotoRow[];
  evidence_hydrated: true;
};

export async function hydrateRestaurantsByIds(options: {
  supabase: SupabaseClient;
  ids: Array<string | number>;
  isRetail?: boolean;
  /** Service-role client for opt-in retail, after verifying map access. */
  retailSupabase?: SupabaseClient;
}): Promise<HydratedRestaurant[]> {
  const ids = Array.from(
    new Set(
      options.ids
        .map((id) => String(id ?? "").trim())
        .filter((id) => id.length > 0)
    )
  ).slice(0, MAX_RESTAURANT_HYDRATE_IDS);

  if (ids.length === 0) return [];

  const isRetail = options.isRetail === true;
  const retailClient = options.retailSupabase ?? (isRetail ? options.supabase : null);
  const photoClient = retailClient ?? options.supabase;

  let restaurants: Array<Record<string, unknown> & { id: string | number; lead_kind?: LeadKind }> = [];
  let foodEvidence: { data: unknown; error: unknown } = { data: [], error: null };
  let retailEvidence: { data: unknown; error: unknown } = { data: [], error: null };
  let foodPhotos = new Map<string, LeadPhotoRow[]>();
  let retailPhotos = new Map<string, LeadPhotoRow[]>();

  if (isRetail) {
    // All 3 queries key only on `ids` — run in a single parallel wave instead of 2 sequential RTTs.
    const [restaurantResult, retailEvResult, photos] = await Promise.all([
      options.supabase
        .from("retail_leads_prod")
        .select(RESTAURANT_DETAIL_SELECT)
        .in("id", ids)
        .eq("display_eligible", true),
      retailClient
        ? retailClient
            .from("retail_evidence_prod")
            .select(RETAIL_EVIDENCE_DETAIL_SELECT)
            .in("restaurant_id", ids)
            .is("raw_data->>revoked_at", null)
            .order("collected_at", { ascending: false, nullsFirst: false })
            .range(0, 4999)
        : Promise.resolve({ data: [] as RestaurantEvidenceRow[], error: null }),
      loadLeadPhotosByRestaurantIds(photoClient, ids, "retail_photos_prod"),
    ]);

    if (restaurantResult.error) throw restaurantResult.error;
    restaurants = ((restaurantResult.data ?? []) as unknown as Array<
      Record<string, unknown> & { id: string | number }
    >).map((row) => tagLeadSource(row, "retail"));
    retailEvidence = retailEvResult;
    retailPhotos = photos;
  } else {
    // Overlap food rows, food evidence, and photos in a single parallel wave.
    const [foodResult, foodEvResult, photos] = await Promise.all([
      options.supabase
        .from("restaurants_prod")
        .select(RESTAURANT_DETAIL_SELECT)
        .in("id", ids)
        .eq("display_eligible", true),
      options.supabase
        .from("restaurant_evidence_prod")
        .select(EVIDENCE_DETAIL_SELECT)
        .in("restaurant_id", ids)
        .is("raw_data->>revoked_at", null)
        .order("collected_at", { ascending: false, nullsFirst: false })
        .range(0, 4999),
      loadLeadPhotosByRestaurantIds(photoClient, ids),
    ]);

    if (foodResult.error) throw foodResult.error;

    const food = ((foodResult.data ?? []) as unknown as Array<
      Record<string, unknown> & { id: string | number }
    >).map((row) => tagLeadSource(row, "food"));

    foodEvidence = foodEvResult;
    foodPhotos = photos;

    const foundFood = new Set(food.map((row) => String(row.id)));
    const missing = ids.filter((id) => !foundFood.has(id));

    let retail: typeof food = [];

    if (missing.length && retailClient) {
      const [retailResult, retailEvResult, photos] = await Promise.all([
        retailClient
          .from("retail_leads_prod")
          .select(RESTAURANT_DETAIL_SELECT)
          .in("id", missing)
          .eq("display_eligible", true),
        retailClient
          .from("retail_evidence_prod")
          .select(RETAIL_EVIDENCE_DETAIL_SELECT)
          .in("restaurant_id", missing)
          .is("raw_data->>revoked_at", null)
          .order("collected_at", { ascending: false, nullsFirst: false })
          .range(0, 4999),
        loadLeadPhotosByRestaurantIds(retailClient, missing, "retail_photos_prod"),
      ]);

      if (retailResult.error) throw retailResult.error;
      retail = ((retailResult.data ?? []) as unknown as Array<
        Record<string, unknown> & { id: string | number }
      >).map((row) => tagLeadSource(row, "retail"));
      retailEvidence = retailEvResult;
      retailPhotos = photos;
    }

    restaurants = [...food, ...retail];
  }

  if (!restaurants.length) return [];

  if (foodEvidence.error) {
    console.warn(
      "[hydrateRestaurantsByIds] Failed to load restaurant_evidence",
      foodEvidence.error
    );
  }

  if (retailEvidence.error) {
    console.warn(
      "[hydrateRestaurantsByIds] Failed to load retail_evidence",
      retailEvidence.error
    );
  }

  const evidenceByRestaurant = new Map<string, RestaurantEvidenceRow[]>();

  for (const row of [
    ...(((foodEvidence.data ?? []) as unknown as RestaurantEvidenceRow[])),
    ...(((retailEvidence.data ?? []) as unknown as RestaurantEvidenceRow[])),
  ]) {
    const restaurantId = String(row.restaurant_id ?? "");

    if (!restaurantId) continue;
    const existing = evidenceByRestaurant.get(restaurantId) ?? [];
    existing.push(row);
    evidenceByRestaurant.set(restaurantId, existing);
  }

  const order = new Map(ids.map((id, index) => [id, index]));

  return restaurants
    .slice()
    .sort(
      (a, b) =>
        (order.get(String(a.id)) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(String(b.id)) ?? Number.MAX_SAFE_INTEGER)
    )
    .map((row) => {
      const restaurantId = String(row.id);

      const mergedEvidence = mergeEvidenceRows(
        evidenceByRestaurant.get(restaurantId) ?? []
      );

      const isRetailRow = row.lead_kind === "retail";

      // Rewrite public_url last: source matching above compares the raw URL.
      const photoRows = enrichLeadPhotoSourceUrls(
        (isRetailRow ? retailPhotos : foodPhotos).get(restaurantId) ?? [],
        mergedEvidence
      ).map((photo) => ({
        ...photo,
        source_url: isPrivatePressUrl(photo.source_url) ? null : photo.source_url,
        public_url: isRetailRow ? retailPhotoDisplayUrl(photo) : photo.public_url,
      }));

      return {
        ...normalizeRestaurantRow(row, mergedEvidence ?? undefined),
        photos: photoRows,
        evidence_hydrated: true as const,
      };
    });
}

export async function hydrateRestaurantById(options: {
  supabase: SupabaseClient;
  id: string | number;
  isRetail?: boolean;
  retailSupabase?: SupabaseClient;
}): Promise<HydratedRestaurant | null> {
  const [restaurant] = await hydrateRestaurantsByIds({
    supabase: options.supabase,
    ids: [options.id],
    isRetail: options.isRetail,
    retailSupabase: options.retailSupabase,
  });

  return restaurant ?? null;
}
