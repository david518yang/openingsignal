/**
 * Customer-facing press_coverage rows.
 *
 * Agents write a few shapes into the same source key:
 *   - a single object with `article_title` / `url` / `summary`
 *   - `articles[]` with per-item `{url, title, outlet, summary|note|takeaway}`
 *   - several evidence rows merged into an array (see mergeEvidenceRows)
 *
 * The renderer must never title a linked article with the restaurant name,
 * and liquor / Socrata open-data URLs are not press.
 */

import {
  articleHostFromUrl,
  articleHref,
  articlePublicationName,
  articleSourcePresentation,
  faviconUrlForArticle,
} from "@/lib/article-source";
import { isNoLinkUrl } from "@/lib/customer-source-links";
import {
  isWhatsOpeningPayload,
  rejectWhatsOpeningItems,
} from "@/lib/whatsopening-source";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();

  return trimmed || null;
}

function compactName(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
}

/** True when a candidate title is just the lead's own name restated. */
export function isRestaurantNameTitle(
  value: string,
  leadName?: string | null
): boolean {
  if (!leadName) return false;
  const title = compactName(value);
  const lead = compactName(leadName);

  return Boolean(title) && Boolean(lead) && title === lead;
}

function firstText(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = asText(record[key]);

    if (value) return value;
  }

  return null;
}

const URL_KEYS = ["url", "article_url", "source_url", "link", "href", "permalink"];

export function pressArticleUrl(item: Record<string, unknown>): string | null {
  for (const key of URL_KEYS) {
    const href = articleHref(item[key]);

    if (href) return href;
  }

  return null;
}

/**
 * Open-data / liquor JSON, not a news article. `data.colorado.gov` and Socrata
 * `/resource/xxxx-xxxx` URLs are the Kaen motivating case.
 */
export function isGovOpenDataPressUrl(url: unknown): boolean {
  const host = articleHostFromUrl(url);

  if (!host) return false;

  if (host === "socrata.com" || host.endsWith(".socrata.com")) return true;

  if (host.startsWith("data.")) return true;

  if (host.includes("opendata.")) return true;
  const href = typeof url === "string" ? url : "";

  return /\/resource\/[a-z0-9]{4}-[a-z0-9]{4}(?:\.json)?(?:$|[?#])/i.test(href);
}

export function isGovOpenDataPressItem(item: Record<string, unknown>): boolean {
  if (isGovOpenDataPressUrl(pressArticleUrl(item) ?? item.url ?? item.article_url)) {
    return true;
  }

  for (const key of ["type", "source_type", "sourceType", "kind", "record_type", "dataset"]) {
    const value = asText(item[key]);

    if (!value) continue;

    if (/(socrata|open.?data|liquor.?json|gov.?data)/i.test(value)) return true;
  }

  return false;
}

const TITLE_KEYS = ["title", "article_title", "headline"];

/**
 * Prefer per-article `title` → `article_title` → `headline`. A value that is
 * only the restaurant name is treated as missing so a URL can fall back to
 * the outlet / host instead of repeating the lead name on every row.
 */
export function pressArticleTitle(
  item: Record<string, unknown>,
  leadName?: string | null
): string | null {
  for (const key of TITLE_KEYS) {
    const value = asText(item[key]);

    if (value && !isRestaurantNameTitle(value, leadName)) return value;
  }

  return null;
}

const SUMMARY_KEYS = [
  "summary",
  "takeaway",
  "note",
  "concept_summary",
  "snippet",
  "key_excerpt",
  "opening_signal",
];

export function pressArticleSummary(item: Record<string, unknown>): string | null {
  const direct = firstText(item, SUMMARY_KEYS);

  if (direct) return direct;
  const extraction = item.extraction;

  if (isPlainRecord(extraction)) {
    const excerpt = asText(extraction.key_excerpt);

    if (excerpt) return excerpt;
  }

  return null;
}

export function pressArticleFavicon(item: Record<string, unknown>): string | null {
  const stored = asText(item.favicon) ?? asText(item.favicon_url);

  if (stored && /^https?:\/\//i.test(stored)) return stored;

  return faviconUrlForArticle(pressArticleUrl(item));
}

function parentArticleFallbacks(parent: Record<string, unknown>): Record<string, unknown> {
  return {
    article_title: parent.article_title,
    summary: parent.summary,
    note: parent.note,
    takeaway: parent.takeaway,
    publication: parent.publication,
    publisher: parent.publisher,
    outlet: parent.outlet,
    source_name: parent.source_name,
    favicon: parent.favicon,
    favicon_url: parent.favicon_url,
  };
}

function looksLikePressItem(item: Record<string, unknown>): boolean {
  return Boolean(
    pressArticleUrl(item) ||
      asText(item.title) ||
      asText(item.article_title) ||
      asText(item.headline)
  );
}

/** Flatten every press_coverage shape into one list of article records. */
export function collectPressArticles(pressCoverage: unknown): Record<string, unknown>[] {
  if (!pressCoverage) return [];

  if (Array.isArray(pressCoverage)) {
    return pressCoverage.flatMap((item) => collectPressArticles(item));
  }

  if (!isPlainRecord(pressCoverage)) return [];

  if (Array.isArray(pressCoverage.articles) && pressCoverage.articles.some(isPlainRecord)) {
    const parent = parentArticleFallbacks(pressCoverage);

    return pressCoverage.articles
      .filter(isPlainRecord)
      .map((article) => ({ ...parent, ...article }));
  }

  return looksLikePressItem(pressCoverage) ? [pressCoverage] : [];
}

export function truncatePressTakeaway(value: string, max = 160): string {
  const compact = value.replace(/\s+/g, " ").trim();

  if (compact.length <= max) return compact;
  const sliced = compact.slice(0, max);
  const lastSpace = sliced.lastIndexOf(" ");

  return `${sliced.slice(0, lastSpace > 40 ? lastSpace : max).trim()}…`;
}

export interface PresentedPressArticle {
  url: string | null;
  title: string;
  summary: string | null;
  publication: string | null;
  host: string;
  faviconSrc: string | null;
  publishedAt: string | null;
  raw: Record<string, unknown>;
}

function publicationOf(item: Record<string, unknown>): string | undefined {
  return (
    articlePublicationName(item.publication, item.publisher) ??
    asText(item.outlet) ??
    asText(item.source_name) ??
    undefined
  );
}

/**
 * Deduped, customer-ready press rows. Gov open-data, What’s Opening and
 * filing-mirror / lead-seller pages (NO_LINK_HOSTS) are
 * dropped. Title never equals the restaurant name when a URL exists.
 */
export function presentPressArticles(
  pressCoverage: unknown,
  leadName?: string | null
): PresentedPressArticle[] {
  const collected = rejectWhatsOpeningItems(collectPressArticles(pressCoverage)).filter(
    // Filing mirrors and lead sellers are not press (competitive audit 2026-11-03).
    (item) => !isGovOpenDataPressItem(item) && !isWhatsOpeningPayload(item) && !isNoLinkUrl(pressArticleUrl(item))
  );

  const seen = new Set<string>();
  const rows: PresentedPressArticle[] = [];

  for (const item of collected) {
    const url = pressArticleUrl(item);

    const source = articleSourcePresentation({
      url,
      publication: item.publication,
      publisher: item.publisher,
      outlet: item.outlet ?? item.source_name,
      feedSource: item.feed_source,
      fallback: "Press",
    });

    const title =
      pressArticleTitle(item, leadName) ??
      (url ? source.label || source.host : null) ??
      "Press article";

    const key = (url || compactName(title)).toLowerCase();

    if (!key || seen.has(key)) continue;
    seen.add(key);

    const rawSummary = pressArticleSummary(item);

    const summary =
      rawSummary && compactName(rawSummary) !== compactName(title)
        ? truncatePressTakeaway(rawSummary)
        : null;

    rows.push({
      url,
      title,
      summary,
      publication: publicationOf(item) ?? (source.label || null),
      host: source.host,
      faviconSrc: pressArticleFavicon(item) ?? source.faviconSrc,
      publishedAt: firstText(item, [
        "published_date",
        "published_at",
        "article_published_at",
        "article_date",
        "source_event_date",
        "date",
      ]),
      raw: item,
    });
  }

  return rows;
}
