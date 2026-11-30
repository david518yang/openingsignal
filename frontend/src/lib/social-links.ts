/**
 * Social URL classification and handle extraction.
 *
 * Single source of truth for turning stored social URLs/handles into
 * display strings. The pipeline saves Instagram evidence as a mix of
 * profile URLs, post/reel URLs (`/p/<shortcode>`, `/reel/<shortcode>`)
 * and separate handle fields — a shortcode is NOT a handle, so deriving
 * a handle from a URL must be guarded by path-kind classification.
 * (Mirrors scripts/utils/instagram_url.py in the backend.)
 */

export type SocialPlatform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "twitter"
  | "yelp";

export type SocialUrlKind = "profile" | "post" | "story" | "system" | "invalid";

/** First-path-segment values that are platform features, not usernames. */
const INSTAGRAM_POST_SEGMENTS = new Set(["p", "reel", "reels", "tv"]);

const INSTAGRAM_SYSTEM_SEGMENTS = new Set([
  "explore",
  "popular",
  "accounts",
  "direct",
  "share",
  "about",
  "developer",
  "legal",
  "invites",
  "web",
]);

const FACEBOOK_POST_SEGMENTS = new Set([
  "story.php",
  "photo",
  "photo.php",
  "watch",
  "reel",
  "share",
]);

const FACEBOOK_SYSTEM_SEGMENTS = new Set([
  "profile.php",
  "pages",
  "groups",
  "events",
  "marketplace",
  "people",
  "public",
  "login",
  "help",
]);

const TWITTER_SYSTEM_SEGMENTS = new Set([
  "i",
  "home",
  "search",
  "hashtag",
  "intent",
  "share",
  "explore",
  "settings",
]);

const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,58})$/;

const PLATFORM_HOSTS: Record<SocialPlatform, string[]> = {
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.com"],
  tiktok: ["tiktok.com"],
  twitter: ["twitter.com", "x.com"],
  yelp: ["yelp.com"],
};

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  twitter: "X",
  yelp: "Yelp",
};

function parseUrl(url: string | null | undefined): URL | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();

  if (!trimmed) return null;

  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

function hostMatches(parsed: URL, platform: SocialPlatform): boolean {
  const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();

  return PLATFORM_HOSTS[platform].some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

/**
 * Strip a leading `@`, validate the result looks like a username.
 * Returns a bare handle (no `@`) or undefined.
 */
export function normalizeHandle(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const bare = value.trim().replace(/^@+/, "");

  if (!bare || !HANDLE_RE.test(bare)) return undefined;

  return bare;
}

/** Long numeric scraper IDs are not usable Instagram usernames. Instagram
 *  names may start with an underscore, like `_porcellinos`; `_u` is the app
 *  link path, not a name. */
export function normalizeInstagramHandle(value: unknown): string | undefined {
  const bare = typeof value === "string" ? value.trim().replace(/^@+/, "") : "";
  const underscored = /^_[A-Za-z0-9._]{0,29}$/.test(bare) && /[A-Za-z0-9]/.test(bare) && bare.toLowerCase() !== "_u";
  const handle = normalizeHandle(value) ?? (underscored ? bare : undefined);

  return handle && !/^\d{12,}$/.test(handle)
    && !INSTAGRAM_SYSTEM_SEGMENTS.has(handle.toLowerCase())
    && !INSTAGRAM_POST_SEGMENTS.has(handle.toLowerCase()) ? handle : undefined;
}

/** Path segments that name the target. Instagram's `/_u/name` app link names `name`. */
function targetSegments(platform: SocialPlatform, parsed: URL): string[] {
  const segments = parsed.pathname.split("/").filter(Boolean);

  return platform === "instagram" && segments[0]?.toLowerCase() === "_u" ? segments.slice(1) : segments;
}

/**
 * Classify a social URL by what it points at. Post/reel/story URLs must
 * never be treated as profiles — their path segment is a content id.
 */
export function socialUrlKind(
  platform: SocialPlatform,
  url: string | null | undefined
): SocialUrlKind {
  const parsed = parseUrl(url);

  if (!parsed || !hostMatches(parsed, platform)) return "invalid";
  const segments = targetSegments(platform, parsed);
  const first = segments[0]?.toLowerCase();

  if (!first) return "system";

  switch (platform) {
    case "instagram":
      if (INSTAGRAM_POST_SEGMENTS.has(first)) return "post";

      if (first === "stories") return "story";

      if (INSTAGRAM_SYSTEM_SEGMENTS.has(first)) return "system";

      return "profile";
    case "facebook":
      if (FACEBOOK_POST_SEGMENTS.has(first)) return "post";

      if (segments.some((s) => s.toLowerCase() === "posts")) return "post";

      if (FACEBOOK_SYSTEM_SEGMENTS.has(first)) return "system";

      return "profile";
    case "tiktok":
      if (segments.some((s) => s.toLowerCase() === "video")) return "post";

      if (first.startsWith("@")) return "profile";

      return "system";
    case "twitter":
      if (segments.some((s) => s.toLowerCase() === "status")) return "post";

      if (TWITTER_SYSTEM_SEGMENTS.has(first)) return "system";

      return "profile";
    case "yelp":
      return first === "biz" ? "profile" : "system";
  }
}

/**
 * Extract a bare username from a social URL — only when the URL actually
 * points at a profile. Post/reel/story/system URLs return undefined
 * (an Instagram shortcode like `p/Cxyz123` is not a handle).
 */
export function extractSocialHandle(
  platform: SocialPlatform,
  url: string | null | undefined
): string | undefined {
  if (socialUrlKind(platform, url) !== "profile") return undefined;
  const parsed = parseUrl(url);

  if (!parsed) return undefined;
  const first = targetSegments(platform, parsed)[0];

  if (!first) return undefined;

  if (platform === "yelp") return undefined;

  try {
    return platform === "instagram"
      ? normalizeInstagramHandle(decodeURIComponent(first))
      : normalizeHandle(decodeURIComponent(first));
  } catch {
    // Malformed percent-escapes in scraped URLs must not throw.
    return platform === "instagram" ? normalizeInstagramHandle(first) : normalizeHandle(first);
  }
}

/**
 * Human label for a social evidence link.
 * - profile with handle → "@handle"
 * - post/reel/story → "Instagram post" / "Post by @handle"
 * - anything else → platform name
 */
export function socialDisplayLabel(
  platform: SocialPlatform,
  url: string | null | undefined,
  explicitHandle?: unknown
): string {
  const platformLabel = PLATFORM_LABELS[platform];

  const handle =
    (platform === "instagram" ? normalizeInstagramHandle(explicitHandle) : normalizeHandle(explicitHandle)) ??
    extractSocialHandle(platform, url);

  const kind = socialUrlKind(platform, url);

  if (kind === "post" || kind === "story") {
    return handle ? `Post by @${handle}` : `${platformLabel} post`;
  }

  if (handle) {
    return platform === "instagram" || platform === "tiktok" || platform === "twitter"
      ? `@${handle}`
      : handle;
  }

  return platformLabel;
}

/**
 * Which social platform a URL belongs to, if any. Used to keep social
 * links out of press/news surfaces — a facebook.com or instagram.com URL
 * is a social post regardless of which pipeline lane saved it.
 */
export function socialPlatformForUrl(
  url: string | null | undefined
): SocialPlatform | undefined {
  const parsed = parseUrl(url);

  if (!parsed) return undefined;

  return (Object.keys(PLATFORM_HOSTS) as SocialPlatform[]).find((platform) =>
    hostMatches(parsed, platform)
  );
}

/** Canonical profile URL from a bare handle. */
export function profileUrlFromHandle(
  platform: SocialPlatform,
  handle: string
): string | undefined {
  const bare = platform === "instagram" ? normalizeInstagramHandle(handle) : normalizeHandle(handle);

  if (!bare) return undefined;

  switch (platform) {
    case "instagram":
      return `https://www.instagram.com/${encodeURIComponent(bare)}/`;
    case "facebook":
      return `https://www.facebook.com/${encodeURIComponent(bare)}/`;
    case "tiktok":
      return `https://www.tiktok.com/@${encodeURIComponent(bare)}`;
    case "twitter":
      return `https://x.com/${encodeURIComponent(bare)}`;
    case "yelp":
      return undefined;
  }
}
