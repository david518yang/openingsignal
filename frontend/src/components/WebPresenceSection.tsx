"use client";

import { ExternalLink } from "lucide-react";
import { 
  SiInstagram, 
  SiFacebook, 
  SiYelp,
  SiTiktok,
  SiX,
  SiDoordash,
  SiUbereats,
  SiGrubhub 
} from "react-icons/si";
import { Globe, Newspaper, Cpu } from "lucide-react";

interface SocialMediaLink {
  url?: string | null;
  handle?: string;
  score?: number;
}

interface VendorLocationMatch {
  status: "own" | "other_location" | "ambiguous";
  reason?: string;
  other_slugs?: string[];
}

interface VendorTechnology {
  provider: string;
  display_name?: string;
  service_categories?: string[];
  confidence?: "high" | "medium" | "low" | string;
  evidence?: Array<{ kind?: string; snippet?: string; source_url?: string }>;
  detected_urls?: string[];
  location_match?: VendorLocationMatch;
}

interface WebPresenceEvidence {
  social_media?: {
    instagram?: SocialMediaLink | null;
    facebook?: SocialMediaLink | null;
    tiktok?: SocialMediaLink | null;
    twitter?: SocialMediaLink | null;
    yelp?: SocialMediaLink | null;
  };
  official_website?: {
    url?: string | null;
    title?: string;
  } | null;
  news_articles?: Array<{
    url: string;
    title: string;
    outlet: string;
    snippet?: string;
  }>;
  delivery_apps?: Array<{
    platform: string;
    url: string;
  }>;
  technologies?: VendorTechnology[];
}

type WebPresenceContainer = WebPresenceEvidence & {
  web_presence?: WebPresenceEvidence | null;
};

interface WebPresenceSectionProps {
  evidence?: WebPresenceEvidence | WebPresenceContainer | null;
}

type DeliveryApp = NonNullable<WebPresenceEvidence["delivery_apps"]>[number];
type NewsArticle = NonNullable<WebPresenceEvidence["news_articles"]>[number];

type VerifiedSourceInput = {
  url?: unknown;
  title?: unknown;
  description?: unknown;
};

function toStringValue(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

function normalizeWebsiteCandidate(payload: Record<string, unknown>): string | null {
  const officialWebsite = payload.official_website;
  const officialWebsiteUrl =
    typeof officialWebsite === "object" && officialWebsite !== null
      ? toStringValue((officialWebsite as Record<string, unknown>).url)
      : null;

  const candidates = [
    payload.website_url,
    payload.website,
    payload.url,
    officialWebsiteUrl,
  ];

  for (const candidate of candidates) {
    const trimmed = toStringValue(candidate);
    if (!trimmed) continue;
    return trimmed;
  }

  return null;
}

function toHandleFromUrl(url: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (!parts.length) return undefined;
    const handle = parts[parts.length - 1].replace(/[^a-zA-Z0-9._-]/g, "");
    return handle ? `@${handle}` : undefined;
  } catch {
    return undefined;
  }
}

function normalizeLegacyWebPresenceEvidence(
  evidence?: WebPresenceEvidence | WebPresenceContainer | null
): WebPresenceEvidence | null {
  const raw = (evidence as Record<string, unknown> | null | undefined)?.web_presence ?? evidence;
  if (!raw || typeof raw !== "object") return null;

  const payload = raw as Record<string, unknown>;

  const hasCanonicalShape =
    Object.prototype.hasOwnProperty.call(payload, "social_media") ||
    Object.prototype.hasOwnProperty.call(payload, "official_website") ||
    Object.prototype.hasOwnProperty.call(payload, "news_articles") ||
    Object.prototype.hasOwnProperty.call(payload, "delivery_apps");

  if (hasCanonicalShape) {
    return payload as WebPresenceEvidence;
  }

  const socialPlatforms = Array.isArray(payload.social_platforms)
    ? (payload.social_platforms as unknown[])
        .map((platform) =>
          typeof platform === "string" ? platform.trim().toLowerCase() : ""
        )
        .filter(Boolean)
    : [];

  const verifiedSources: VerifiedSourceInput[] = Array.isArray(payload.verified_sources)
    ? (payload.verified_sources as unknown[]).map((entry): VerifiedSourceInput => {
        if (!entry || typeof entry !== "object") return {};
        return {
          url: (entry as { url?: unknown }).url,
          title: (entry as { title?: unknown }).title,
          description: (entry as { description?: unknown }).description,
        };
      })
    : [];

  const socialMedia: NonNullable<WebPresenceEvidence["social_media"]> = {};
  const officialWebsiteUrl = normalizeWebsiteCandidate(payload);
  let finalWebsite = officialWebsiteUrl;

  for (const source of verifiedSources) {
    const rawUrl = toStringValue(source.url);
    const title = toStringValue(source.title)?.toLowerCase() ?? "";
    const description = toStringValue(source.description)?.toLowerCase() ?? "";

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
        handle: toHandleFromUrl(normalizedUrl) ?? toStringValue(source.title) ?? undefined,
      };
      continue;
    }

    if (socialPlatforms.includes("facebook") && looksLike("facebook") && normalizedUrl) {
      socialMedia.facebook = {
        url: normalizedUrl,
        handle: toStringValue(source.title) ?? undefined,
      };
      continue;
    }

    if (socialPlatforms.includes("yelp") && looksLike("yelp") && normalizedUrl) {
      socialMedia.yelp = {
        url: normalizedUrl,
        handle: toStringValue(source.title) ?? undefined,
      };
      continue;
    }

    if (socialPlatforms.includes("tiktok") && looksLike("tiktok") && normalizedUrl) {
      socialMedia.tiktok = {
        url: normalizedUrl,
        handle: toStringValue(source.title) ?? undefined,
      };
      continue;
    }

    if (socialPlatforms.includes("twitter") &&
      (looksLike("twitter") || looksLike("x")) &&
      normalizedUrl) {
      socialMedia.twitter = {
        url: normalizedUrl,
        handle: toStringValue(source.title) ?? undefined,
      };
      continue;
    }

    if (socialPlatforms.includes("website") && !finalWebsite && normalizedUrl) {
      finalWebsite = rawUrl;
    }
  }

  const officialWebsite =
    finalWebsite
      ? {
          url: finalWebsite.startsWith("http")
            ? finalWebsite
            : `https://${finalWebsite}`,
          title: "Official Website",
        }
      : undefined;

  return {
    social_media: Object.keys(socialMedia).length ? socialMedia : undefined,
    official_website: officialWebsite,
    news_articles: [],
    delivery_apps: [],
  };
}

/**
 * Normalize URLs (accepts scheme-less URLs and prepends https://).
 */
const normalizeUrl = (url: string | null | undefined): string | null => {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

/**
 * Validates if a URL is valid and not empty/null/undefined
 */
const isValidUrl = (url: string | null | undefined): boolean => {
  const normalized = normalizeUrl(url);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const getBaseUrl = (url: string | null | undefined): string | null => {
  const normalized = normalizeUrl(url);
  if (!normalized) return null;
  try {
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * Checks if a social media link has a valid URL
 */
const normalizeSocialLink = (
  link: SocialMediaLink | null | undefined,
  platform?: string
): (SocialMediaLink & { url: string }) | null => {
  if (!link) return null;
  const normalized = normalizeUrl(link.url);
  if (!normalized) return null;
  // For Instagram, hard-validate the URL is actually instagram.com
  if (platform === "instagram") {
    try {
      const parsed = new URL(normalized);
      if (parsed.hostname.replace(/^www\./, "") !== "instagram.com") return null;
      // Also reject system/non-profile paths
      const INSTAGRAM_SYSTEM_PATHS = new Set(["p", "reel", "reels", "stories", "explore", "accounts", "tv", "direct", "share"]);
      const firstSegment = parsed.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
      if (firstSegment && INSTAGRAM_SYSTEM_PATHS.has(firstSegment)) return null;
    } catch { return null; }
  }
  return { ...link, url: normalized };
};

const DeliveryIcon = ({ platform }: { platform: string }) => {
  switch (platform.toLowerCase()) {
    case 'doordash':
      return <SiDoordash className="w-4 h-4 text-red-500" />;
    case 'ubereats':
      return <SiUbereats className="w-4 h-4 text-green-600" />;
    case 'grubhub':
      return <SiGrubhub className="w-4 h-4 text-orange-500" />;
    default:
      return <Globe className="w-4 h-4 text-gray-500" />;
  }
};

const SocialIcon = ({ platform }: { platform: string }) => {
  switch (platform.toLowerCase()) {
    case 'instagram':
      return <SiInstagram className="w-4 h-4" />;
    case 'facebook':
      return <SiFacebook className="w-4 h-4" />;
    case 'yelp':
      return <SiYelp className="w-4 h-4" />;
    case 'tiktok':
      return <SiTiktok className="w-4 h-4" />;
    case 'twitter':
      return <SiX className="w-4 h-4" />;
    default:
      return <Globe className="w-4 h-4" />;
  }
};

type TechGroupKey = "ordering" | "reservations" | "delivery" | "marketing" | "payments" | "website";

type TechGroup = {
  key: TechGroupKey;
  label: string;
  categories: string[];
  dotClass: string;
};

const TECH_GROUPS: TechGroup[] = [
  { key: "ordering", label: "POS & Ordering", categories: ["pos", "online_ordering"], dotClass: "bg-emerald-500" },
  { key: "reservations", label: "Reservations", categories: ["reservations"], dotClass: "bg-indigo-500" },
  { key: "delivery", label: "Delivery", categories: ["delivery"], dotClass: "bg-orange-500" },
  { key: "marketing", label: "Marketing", categories: ["marketing_automation", "email_marketing", "social_media_marketing"], dotClass: "bg-violet-500" },
  { key: "payments", label: "Payments", categories: ["gift_cards", "payments"], dotClass: "bg-amber-500" },
  { key: "website", label: "Website", categories: ["website_creation", "cms"], dotClass: "bg-slate-400" },
];

function groupTechnologies(techs: VendorTechnology[]): Map<TechGroupKey, VendorTechnology[]> {
  const bucketed = new Map<TechGroupKey, VendorTechnology[]>();
  const placed = new Set<string>();
  for (const group of TECH_GROUPS) {
    const inGroup = techs.filter(
      (t) =>
        !placed.has(t.provider) &&
        (t.service_categories ?? []).some((c) => group.categories.includes(c))
    );
    if (inGroup.length > 0) {
      inGroup.forEach((t) => placed.add(t.provider));
      bucketed.set(group.key, inGroup);
    }
  }
  return bucketed;
}

export function WebPresenceSection({ evidence }: WebPresenceSectionProps) {
  const webPresence = normalizeLegacyWebPresenceEvidence(evidence);
  // `normalizeLegacyWebPresenceEvidence` may drop unknown fields — pull technologies
  // directly from the raw payload.
  const rawContainer = (evidence as Record<string, unknown> | null | undefined);
  const rawPayload = (rawContainer?.web_presence ?? evidence) as Record<string, unknown> | undefined;
  const technologies: VendorTechnology[] = Array.isArray(rawPayload?.technologies)
    ? (rawPayload!.technologies as VendorTechnology[])
    : [];
  const social = webPresence?.social_media;
  const website = webPresence?.official_website;
  const news = (webPresence?.news_articles ?? []) as NewsArticle[];
  const delivery = (webPresence?.delivery_apps ?? []) as DeliveryApp[];
  
  // Validate each social link individually
  const instagram = normalizeSocialLink(social?.instagram, "instagram");
  const facebook = normalizeSocialLink(social?.facebook);
  const yelp = normalizeSocialLink(social?.yelp);
  const tiktok = normalizeSocialLink(social?.tiktok);
  const twitter = normalizeSocialLink(social?.twitter);
  const websiteUrl = normalizeUrl(website?.url);
  const websiteBase = getBaseUrl(website?.url);

  const validInstagram = !!instagram;
  const validFacebook = !!facebook;
  const validYelp = !!yelp;
  const validTiktok = !!tiktok;
  const validTwitter = !!twitter;
  const validWebsite = !!websiteUrl;
  
  // Filter delivery apps to only include valid URLs
  const validDeliveryApps = delivery
    .map((app: DeliveryApp) => ({
      ...app,
      url: normalizeUrl(app.url) ?? "",
    }))
    .filter((app) => isValidUrl(app.url));
  
  // Check if we have ANY valid data to display
  const hasValidSocialMedia = validInstagram || validFacebook || validYelp || validTiktok || validTwitter;
  const hasTechnologies = technologies.length > 0;
  const hasAnyValidData =
    hasValidSocialMedia ||
    validWebsite ||
    news.length > 0 ||
    validDeliveryApps.length > 0 ||
    hasTechnologies;

  // Don't render section at all if no valid data
  if (!hasAnyValidData) {
    return null;
  }

  return (
    <div className="space-y-3 pl-2">
      {/* Social Media Links - only render section if at least one valid link */}
      {hasValidSocialMedia && (
        <div className="flex flex-wrap gap-2">
          {validInstagram && instagram && (
            <a
              href={instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="instagram" />
              {instagram.handle || "Instagram"}
            </a>
          )}
          
          {validFacebook && facebook && (
            <a
              href={facebook.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="facebook" />
              {facebook.handle || "Facebook"}
            </a>
          )}

          {validYelp && yelp && (
            <a
              href={yelp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="yelp" />
              Yelp
            </a>
          )}

          {validTiktok && tiktok && (
            <a
              href={tiktok.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="tiktok" />
              {tiktok.handle || "TikTok"}
            </a>
          )}

          {validTwitter && twitter && (
            <a
              href={twitter.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-400 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="twitter" />
              {twitter.handle || "Twitter"}
            </a>
          )}
        </div>
      )}

      {/* Official Website - only render if URL is valid */}
      {validWebsite && websiteUrl && (
        <div className="pt-1">
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full max-w-full min-w-0 items-center px-2.5 py-1.5 bg-gray-700 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <span className="truncate max-w-full">
              {websiteBase || "Website"}
            </span>
          </a>
        </div>
      )}

      {/* Delivery Apps - only render valid URLs */}
      {validDeliveryApps.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5">Available on:</p>
          <div className="flex flex-wrap gap-2">
            {validDeliveryApps.map((app, idx) => (
              <a
                key={idx}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-md text-xs text-gray-700 transition-colors"
              >
                <DeliveryIcon platform={app.platform} />
                <span className="capitalize">{app.platform}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Technology Stack */}
      {hasTechnologies && (() => {
        const grouped = groupTechnologies(technologies);
        return (
          <div className="pt-1">
            <p className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
              <Cpu className="w-3 h-3" />
              Technology Stack
            </p>
            <div className="space-y-1">
              {TECH_GROUPS.map((group) => {
                const vendors = grouped.get(group.key);
                if (!vendors?.length) return null;
                return (
                  <div
                    key={group.key}
                    className="flex items-baseline gap-2 text-[11px] leading-tight"
                  >
                    <span className="flex items-center gap-1.5 text-gray-500 w-[92px] flex-shrink-0">
                      <span className={`w-1.5 h-1.5 rounded-full ${group.dotClass}`} />
                      {group.label}
                    </span>
                    <span>
                      {vendors.map((v, i) => {
                        const otherLoc = v.location_match?.status === "other_location";
                        const name = v.display_name || v.provider;
                        const tooltip = otherLoc && v.location_match?.other_slugs?.length
                          ? `Links reference: ${v.location_match.other_slugs.join(", ")}`
                          : undefined;
                        return (
                          <span key={v.provider}>
                            {i > 0 && <span className="text-gray-300"> · </span>}
                            <span
                              title={tooltip}
                              className={otherLoc ? "text-gray-600 font-medium" : "text-gray-900 font-medium"}
                            >
                              {name}
                            </span>
                            {otherLoc && (
                              <span className="text-gray-400 italic ml-1">(other location)</span>
                            )}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* News Articles */}
      {news.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
            <Newspaper className="w-3 h-3" />
            Press Coverage
          </p>
          <div className="space-y-1.5">
            {news.slice(0, 3).map((article, idx) => (
              <a
                key={idx}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2 bg-amber-50 border border-amber-100 rounded-lg hover:bg-amber-100 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-900 line-clamp-2">
                      {article.title}
                    </p>
                    {article.snippet && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                        {article.snippet}
                      </p>
                    )}
                  </div>
                  <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5" />
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  {article.outlet}
                </p>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
