import { webResearchSourceRows } from "@/lib/web-research-sources";

type WebRow = Record<string, unknown>;

/** A row a reviewer saved: `web_research:manual_overlay`, `web_research:<name>_overlay`. */
function isReviewedRow(row: WebRow): boolean {
  const record = row._evidence_record;

  return Boolean(record) && typeof record === "object" && "source" in record! &&
    /:.*overlay/.test(String(record.source));
}

const MAPS_LINK = /google\.[a-z.]+\/maps|maps\.google\./i;

function addressOf(row: WebRow): string | null {
  const url = [row.source_url, row.url, row.website].find((value) => typeof value === "string" && /^https?:\/\//i.test(value));

  return typeof url === "string" ? url : null;
}

/** The host is the only title a bare address can honestly have. */
const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0];

/**
 * A reviewer saves one address, and often no title, so the card had no source
 * to draw. List it as a plain source: only an accepted operator page may be
 * called official. The card has its own place for the Google Maps link.
 */
function withReviewedLink(row: WebRow): WebRow {
  if (!isReviewedRow(row)) return row;
  const saved = webResearchSourceRows(row);
  const url = addressOf(row);

  if (saved.length === 0) {
    return url && !MAPS_LINK.test(url) ? { ...row, sources: [{ url, title: hostOf(url), source_type: "Website" }] } : row;
  }

  return { ...row, sources: saved.map((source) => typeof source.url === "string" ? { title: hostOf(source.url), ...source } : source) };
}

/**
 * A new web row used to hide every older one, also the links a reviewer had
 * saved. Keep the newest row and every older reviewed row; an older machine
 * search stays off, because its links can belong to another branch or town.
 * An older Maps link adds nothing. Rows come newest first.
 */
export function visibleWebResearchRows(rows: WebRow[]): WebRow | WebRow[] {
  const [newest, ...older] = rows;
  const reviewed = older.filter((row) => isReviewedRow(row) && (row.summary || !MAPS_LINK.test(addressOf(row) ?? "")));
  const visible = [newest, ...reviewed].map(withReviewedLink);

  return visible.length === 1 ? visible[0] : visible;
}
