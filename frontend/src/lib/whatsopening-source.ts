/**
 * What’s Opening / WhatsOpening — hide this source on the restaurant
 * detail panel at render time. The API payload keeps the rows.
 *
 * Match the product slug/label, not article titles or `/whats-opening`
 * paths on other publishers.
 */

function compactAlnum(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

function sourceTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function hostOf(url: unknown): string {
  if (typeof url !== "string") return "";
  const text = url.trim();

  if (!text) return "";

  try {
    const parsed = new URL(text.includes("://") ? text : `https://${text}`);

    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function tokenNamesWhatsOpening(token: string): boolean {
  const compact = compactAlnum(token);

  return compact === "whatsopening" || compact.startsWith("whatsopening");
}

function phraseNamesWhatsOpening(value: string): boolean {
  const compact = compactAlnum(value);

  if (tokenNamesWhatsOpening(compact)) return true;
  const tokens = sourceTokens(value);

  return tokens[0] === "whats" && tokens[1] === "opening" && tokens.length <= 3;
}

/** Source key, feed slug, or customer-facing label for What’s Opening. */
export function isWhatsOpeningSourceValue(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();

  if (!trimmed) return false;

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("://")) {
    return isWhatsOpeningUrl(trimmed);
  }

  for (const part of trimmed.split(":")) {
    if (phraseNamesWhatsOpening(part)) return true;
  }

  return false;
}

/** True when the URL’s host is What’s Opening, not a path on another site. */
export function isWhatsOpeningUrl(url: unknown): boolean {
  const host = hostOf(url);

  if (!host) return false;

  return host.split(".").some((label) => tokenNamesWhatsOpening(label));
}

const SOURCE_FIELD_KEYS = [
  "feed_source",
  "source",
  "publication",
  "outlet",
  "agency",
  "source_portal",
  "source_type",
  "sourceType",
  "publisher",
] as const;

const URL_FIELD_KEYS = [
  "article_url",
  "source_url",
  "url",
  "link",
  "post_url",
] as const;

function recordLooksWhatsOpening(record: Record<string, unknown>): boolean {
  for (const key of SOURCE_FIELD_KEYS) {
    if (isWhatsOpeningSourceValue(record[key])) return true;
  }

  for (const key of URL_FIELD_KEYS) {
    if (isWhatsOpeningUrl(record[key]) || isWhatsOpeningSourceValue(record[key])) {
      return true;
    }
  }

  const nested = record.source;

  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return recordLooksWhatsOpening(nested as Record<string, unknown>);
  }

  return false;
}

/**
 * True when this evidence row (or every item in a list) is What’s Opening.
 * Mixed bundles stay visible so sibling sources still render.
 */
export function isWhatsOpeningPayload(payload: unknown): boolean {
  if (Array.isArray(payload)) {
    return payload.length > 0 && payload.every((item) => isWhatsOpeningPayload(item));
  }

  if (!payload || typeof payload !== "object") return false;

  return recordLooksWhatsOpening(payload as Record<string, unknown>);
}

/** Drop What’s Opening rows from a mixed list; leave other items in place. */
export function rejectWhatsOpeningItems<T>(items: readonly T[]): T[] {
  return items.filter((item) => !isWhatsOpeningPayload(item));
}
