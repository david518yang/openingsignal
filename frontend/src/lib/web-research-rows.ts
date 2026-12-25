import { webResearchSourceRows } from "@/lib/web-research-sources";

type WebRow = Record<string, unknown>;

/** A row a reviewer saved: `web_research:manual_overlay`, `web_research:<name>_overlay`. */
function isReviewedRow(row: WebRow): boolean {
  const record = row._evidence_record;

  return Boolean(record) && typeof record === "object" && "source" in record! &&
    /:.*overlay/.test(String(record.source));
}

const hostAndPath = (url: string) => {
  try {
    const { hostname, pathname } = new URL(url);

    return `${hostname}${pathname}`.toLowerCase();
  } catch {
    return "";
  }
};

/** A Google search page or redirect is no source: it is not about the lead, or it dies and hides where it goes. */
const isGoogleDetour = (url: string) =>
  /^(?:[a-z0-9-]+\.)*(?:share\.google|goo\.gl|g\.co|vertexaisearch\.cloud\.google\.com)\/|^(?:www\.|m\.)?google\.[a-z.]+\/(?:search|url|maps\/search)\b/.test(hostAndPath(url));

/** The mark a directory puts behind the name of a business that closed: "SABY THAI RESTAURANT - CLOSED - Updated ...". */
const CLOSED_LISTING_TITLE = /\S\s+[-\u2013\u2014]\s+CLOSED(?=\s+[-\u2013\u2014]\s|,|\s*$)/;

const isMapsListing = (url: string) => /^maps\.google\.|^(?:www\.)?google\.[a-z.]+\/maps\b/.test(hostAndPath(url));

/** One page, however it was reached: `m.yelp.com/biz/x?start=4` is `www.yelp.com/biz/x`. A Maps place stands in the query. */
const pageOf = (url: string) => isMapsListing(url) ? url : hostAndPath(url).replace(/^(?:www|m)\./, "").replace(/\/$/, "");

/** The host is the only title a bare address can honestly have. */
const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0];

/** The pages a reviewer saved: a list, or one bare address. The card has its own place for a bare Maps link. */
function reviewedLinks(row: WebRow, closed: ClosedPages): WebRow[] {
  const saved = webResearchSourceRows(row);
  const bare = [row.source_url, row.url, row.website].find((value) => typeof value === "string" && /^https?:\/\//i.test(value));
  // A plain source: only an accepted operator page may be called official.
  const links = saved.length > 0 ? saved : typeof bare === "string" && !isMapsListing(bare) ? [{ url: bare, source_type: "Website" }] : [];

  return links.flatMap((link) => typeof link.url === "string" && !isUnfitLink(link, closed)
    ? [{ ...link, title: link.title || hostOf(link.url) }]
    : []);
}

const LINK_LISTS = ["sources", "signals", "results", "links", "items", "source_urls"] as const;

/** Pages that a saved title marks as CLOSED. A later search can store the same page under a title without the mark. */
type ClosedPages = ReadonlySet<string>;

function closedPagesOf(rows: WebRow[]): ClosedPages {
  const pages = new Set<string>();

  for (const link of rows.flatMap((row) => LINK_LISTS.flatMap((key) => Array.isArray(row[key]) ? row[key] : []))) {
    if (!link || typeof link !== "object" || typeof link.url !== "string" || typeof link.title !== "string") continue;

    if (CLOSED_LISTING_TITLE.test(link.title)) pages.add(pageOf(link.url));
  }

  return pages;
}

/** A Google detour, or the listing of a business that closed: the one before at this door, or a namesake. */
function isUnfitLink(link: unknown, closed: ClosedPages): boolean {
  const url = typeof link === "string" ? link : link && typeof link === "object" && "url" in link ? link.url : null;

  return typeof url === "string" && (isGoogleDetour(url) || closed.has(pageOf(url)));
}

/** The row without its unfit links. No empty lists: a reader that asks `results ?? sources` must reach the sources. */
function withoutUnfitLinks(row: WebRow, closed: ClosedPages): WebRow {
  const clean = { ...row };

  for (const key of ["source_url", "url", "website"]) if (isUnfitLink(row[key], closed)) clean[key] = null;

  for (const key of LINK_LISTS) {
    const links = row[key];

    if (!Array.isArray(links) || !links.some((link) => isUnfitLink(link, closed))) continue;
    const kept = links.filter((link) => !isUnfitLink(link, closed));
    clean[key] = kept.length > 0 ? kept : undefined;
  }

  return clean;
}

/** The newest reviewed row, with its checked links in place of its own lists and addresses. */
function withReviewedLinks(row: WebRow, closed: ClosedPages): WebRow {
  return {
    ...withoutUnfitLinks(row, closed), signals: undefined, results: undefined, links: undefined, items: undefined,
    sources: reviewedLinks(row, closed),
  };
}

/** An older row gives its links and nothing else: its sentence, day or phone can be out of date. */
function linksOnly(row: WebRow, closed: ClosedPages): WebRow[] {
  const sources = reviewedLinks(row, closed).map(({ url, title, source_type }) => ({ url, title, source_type }))
    .filter(({ url }) => !isMapsListing(String(url)));

  return sources.length > 0 ? [{ _evidence_record: row._evidence_record, sources }] : [];
}

/**
 * A new web row used to hide every older one, also the links a reviewer had
 * saved. Keep the newest row, and the links of every older reviewed row. An
 * older machine search stays off, because its links can belong to another
 * branch or town. Rows come newest first.
 */
export function visibleWebResearchRows(rows: WebRow[]): WebRow | WebRow[] {
  const [newest, ...older] = rows;
  const closed = closedPagesOf(rows);
  const first = isReviewedRow(newest) ? withReviewedLinks(newest, closed) : withoutUnfitLinks(newest, closed);
  const visible = [first, ...older.filter(isReviewedRow).flatMap((row) => linksOnly(row, closed))];

  return visible.length === 1 ? first : visible;
}
