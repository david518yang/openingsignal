/**
 * Customer-facing source for press / media / referred-url evidence.
 *
 * Referred-url ingest is stored as `media_feed` with `feed_source: web_article`
 * (backend PR 543). Humanizing that slug produced "WEB Article" on the
 * timeline and evidence chips. The page the row actually points at is the
 * source — its hostname and favicon — not the ingest lane that fetched it.
 */

import { siteIconForHost } from "@/lib/site-icons";

const GENERIC_ARTICLE_SLUGS = new Set([
  "web_article",
  "referred_url",
  "web",
  "article",
  "press",
  "press_coverage",
  "press_article",
  "media_feed",
  "media",
  "news",
  "news_mention",
  "web_source",
]);

/** Ingest slugs that name how we found the page, not where it lives. */
export function isGenericArticleSourceLabel(value: unknown): boolean {
  if (typeof value !== "string") return false;

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  return GENERIC_ARTICLE_SLUGS.has(normalized);
}

function looksLikeHostname(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
    value
  );
}

function stripWww(host: string): string {
  return host.replace(/^(www|m)\./i, "");
}

/**
 * Hostname of an article URL — no scheme, path, port, credentials, or query.
 * Empty when the value is not a URL. Does not invent a host from free text.
 */
export function articleHostFromUrl(url: unknown): string {
  if (typeof url !== "string") return "";
  const raw = url.trim();

  if (!raw) return "";

  try {
    const parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
    const host = stripWww(parsed.hostname.toLowerCase());

    return looksLikeHostname(host) ? host : "";
  } catch {
    return "";
  }
}

/**
 * Icon for a host: a bundled mark for a known platform (Toast, DoorDash, ...),
 * else Google's public favicon service. No paid API.
 */
export function faviconUrlForHost(host: string): string | null {
  const clean = stripWww(host.trim().toLowerCase());

  if (!clean || !looksLikeHostname(clean)) return null;

  return siteIconForHost(clean);
}

export function faviconUrlForArticle(url: unknown): string | null {
  const host = articleHostFromUrl(url);

  return host ? faviconUrlForHost(host) : null;
}

/** Clickable article href. Missing/unparseable values stay null — never invented. */
export function articleHref(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();

  if (!/^https?:\/\//i.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

    return parsed.href;
  } catch {
    return null;
  }
}

function titleCaseOutlet(value: string): string {
  if (looksLikeHostname(stripWww(value))) return stripWww(value.toLowerCase());

  // Slugs like `whatnow_nashville` become words. Real outlet names — "WISH-TV",
  // "Eater LA" — are already customer-facing and stay as stored.
  if (!/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(value)) return value;

  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((token) =>
      /^[a-z]+$/.test(token) && token.length <= 3
        ? token.toUpperCase()
        : token.charAt(0).toUpperCase() + token.slice(1)
    )
    .join(" ");
}

export interface ArticleSourceFields {
  url?: unknown;
  source?: unknown;
  publication?: unknown;
  /** press_coverage spelling of `publication` (WISH-TV, IBJ). */
  publisher?: unknown;
  feedSource?: unknown;
  outlet?: unknown;
  fallback?: string;
}

/**
 * `publisher` is the press_coverage alias of `publication`. Same parenthetical
 * strip the article cards already apply so "IBJ (Indianapolis)" reads "IBJ".
 */
export function articlePublicationName(
  publication?: unknown,
  publisher?: unknown
): string | undefined {
  for (const value of [publication, publisher]) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim().replace(/\s*\([^)]+\)\s*$/, "").trim();

    if (trimmed && !isGenericArticleSourceLabel(trimmed)) return trimmed;
  }

  return undefined;
}

/**
 * Label a press / media / referred-url row.
 *
 * Named platforms and real publication / publisher / feed keys are kept.
 * Generic ingest slugs (`web_article`, `referred_url`, `press_coverage`)
 * yield the article hostname instead.
 */
export function articleSourceLabel(fields: ArticleSourceFields): string {
  const host = articleHostFromUrl(fields.url);

  const named = [
    fields.publication,
    fields.publisher,
    fields.outlet,
    fields.feedSource,
    fields.source,
  ]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find((value) => value && !isGenericArticleSourceLabel(value));

  if (named) return titleCaseOutlet(named);

  if (host) return host;

  const sourceHost = [fields.feedSource, fields.source, fields.outlet]
    .map((value) => (typeof value === "string" ? stripWww(value.trim().toLowerCase()) : ""))
    .find((value) => looksLikeHostname(value));

  if (sourceHost) return sourceHost;

  return fields.fallback ?? "";
}

export interface ArticleSourcePresentation {
  label: string;
  href: string | null;
  host: string;
  faviconSrc: string | null;
}

/** Hostname + favicon + link for a press / media / referred-url evidence row. */
export function articleSourcePresentation(
  fields: ArticleSourceFields
): ArticleSourcePresentation {
  const href = articleHref(fields.url);
  const host = articleHostFromUrl(href ?? fields.url);
  const label = articleSourceLabel({ ...fields, url: href ?? fields.url });

  return {
    label,
    href,
    host,
    faviconSrc: host ? faviconUrlForHost(host) : null,
  };
}
