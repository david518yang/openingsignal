import { customerSourceUrl } from "@/lib/customer-source-links";

/**
 * Can we prove "Opened <day>" for an open lead?
 *
 * Only a day that a source states, with a public page behind it that is not a
 * map listing, not an official record (a licence visit is no opening), and was
 * not published before the day (such a page is a plan).
 * Runs on the server only: the stored proof is a free-text field, so the
 * browser gets a yes, never the text.
 */

/** Food rows keep the page in the first field, retail rows in the second. */
const PROOF_FIELDS = [
  "opening_date_basis", "opening_date_evidence_url", "opening_date_source_url", "opening_date_source",
];

const MAP_LINK = /^https?:\/\/(?:(?:www\.)?google\.[a-z.]+\/maps\b|maps\.google\.|maps\.app\.goo\.gl\/|goo\.gl\/maps\b|maps\.apple\.com\/)/i;

/**
 * Licence, permit, inspection and tax records. They give the day of an official act,
 * and no source states there that the place opened. A town's own news page is no record.
 */
const RECORD_HOST = /^(?:open)?data\.|(?:^|\.)(?:arcgis|accela|myfloridalicense|myhealthdepartment|healthspace)\.com$|^(?:inspections?|permits?|licen[cs]\w*)\./i;

/** A whole path part: /licensing/ is a register, /town-approves-liquor-license is an article. */
const RECORD_PATH = /\/(?:[a-z]+-)?(?:licen[cs](?:es?|ing)|license-lookup|permits?|inspections?|facilityrecord\.aspx)(?:\/|$)|\.(?:csv|tsv|xlsx?)$/i;

function isOfficialRecord(url: string): boolean {
  const { hostname, pathname } = new URL(url);

  return RECORD_HOST.test(hostname) || RECORD_PATH.test(pathname);
}

/** /2026/08/06/, /2026-08-06-name or /2026/08/. Other pages carry no date that we can read. */
const PAGE_DATE = /[/_-](20\d\d)([/-])(0[1-9]|1[0-2])(?:\2(0[1-9]|[12]\d|3[01]))?(?!\d)/;

function publishedBefore(url: string, day: string): boolean {
  const match = PAGE_DATE.exec(new URL(url).pathname);

  if (!match) return false;
  const [, year, , month, date] = match;
  const page = [year, month, date].filter(Boolean).join("-");

  return page < day.slice(0, page.length);
}

export function provesStatedOpenDay(estimate: Readonly<Record<string, unknown>>): boolean {
  const { opening_date: day, opening_date_kind: kind, opening_date_precision: precision } = estimate;

  if (kind !== "stated_opening" || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;

  // "Opened in August" is stored as a day too, with the precision beside it.
  if (precision !== undefined && precision !== null && precision !== "day") return false;

  return PROOF_FIELDS.some((field) => {
    const url = customerSourceUrl(estimate[field]);

    return url !== null && !MAP_LINK.test(url) && !isOfficialRecord(url) && !publishedBefore(url, day);
  });
}
