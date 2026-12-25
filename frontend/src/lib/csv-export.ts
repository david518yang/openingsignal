/**
 * One-click CSV export of the lead list (Toast and CRM import format).
 *
 * Pure functions only: the button builds the file from the rows the customer
 * already sees, and the tests run without a browser. Contact columns are
 * blank unless the caller passes `includeContacts: true` (fail closed).
 */
import type { Restaurant } from "@/lib/api";
import { contactQuality } from "@/lib/contact-quality";
import { sanitizeCustomerAnalysisText } from "@/lib/customer-analysis-text";
import { customerSourceUrl } from "@/lib/customer-source-links";
import { asRecord, toCleanString } from "@/lib/lead-summary";
import { extractStreetAddress } from "@/lib/location-quality";
import { getRestaurantOpeningWindow } from "@/lib/opening-estimate";
import { wholeYearOf } from "@/lib/opening-window-label";
import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import {
  normalizeOutreachEmails,
  normalizePhoneNumbers,
} from "@/lib/restaurant-contacts";
import { timingPresentation } from "@/lib/timing-presentation";

export const CSV_EXPORT_COLUMNS = [
  "lead_id",
  "vertical",
  "name",
  "business_entity_name",
  "operational_status",
  "opening_window",
  "concept",
  "address",
  "city",
  "state",
  "zip_code",
  "owner_names",
  "phone_numbers",
  "emails",
  "brief",
  "evidence_urls",
  "openingsignal_url",
  "created_at",
  "updated_at",
] as const;

export type CsvExportColumn = (typeof CSV_EXPORT_COLUMNS)[number];

export type CsvExportRow = Record<CsvExportColumn, string>;

/** The list toggle: food alone, retail alone, or both. */
export type CsvExportVertical = "food" | "retail" | "all";

export interface CsvExportOptions {
  /** Paid and admin users only. Anything else leaves the contact columns blank. */
  includeContacts: boolean;
  /** Site origin for the lead link, e.g. `https://www.openingsignal.com`. */
  origin?: string;
}

export const CSV_CONTACT_COLUMNS: readonly CsvExportColumn[] = [
  "owner_names",
  "phone_numbers",
  "emails",
];

export const DEFAULT_EXPORT_ORIGIN = "https://www.openingsignal.com";

/** Multi-value cells (owners, phones, emails, URLs) use this separator. */
export const CSV_LIST_SEPARATOR = "; ";

const MAX_EVIDENCE_URLS = 10;
const MAX_EVIDENCE_DEPTH = 6;
const EVIDENCE_URL_KEYS = new Set(["url", "source_url", "permalink", "record_url", "document_url"]);

// OWASP CSV injection list: a spreadsheet runs a cell that starts with one of these.
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/** Prefix a cell that a spreadsheet would run as a formula with `'`. */
export function neutralizeCsvFormula(value: string): string {
  return FORMULA_TRIGGER.test(value) ? `'${value}` : value;
}

/** RFC 4180 field: neutralize formulas, then quote when the cell needs it. */
export function escapeCsvField(value: string): string {
  const safe = neutralizeCsvFormula(value);

  if (!/[",\r\n]/.test(safe)) return safe;

  return `"${safe.replace(/"/g, '""')}"`;
}

/** Header plus one CRLF-terminated record per row, in column order. */
export function rowsToCsv(rows: readonly CsvExportRow[]): string {
  const header = CSV_EXPORT_COLUMNS.join(",");
  const records = rows.map((row) => CSV_EXPORT_COLUMNS.map((column) => escapeCsvField(row[column])).join(","));

  return `${[header, ...records].join("\r\n")}\r\n`;
}

/** `openingsignal_<vertical>_<YYYY-MM-DD>.csv`, using the local calendar date. */
export function csvExportFilename(vertical: CsvExportVertical, date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `openingsignal_${vertical}_${year}-${month}-${day}.csv`;
}

/** Map the list's `leadVertical` (undefined means the default food feed). */
export function csvExportVertical(leadVertical: string | undefined): CsvExportVertical {
  if (leadVertical === "retail" || leadVertical === "all") return leadVertical;

  return "food";
}

function text(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";

  return String(value).replace(/\s+/g, " ").trim();
}

function uniqueJoin(values: readonly (string | null | undefined)[]): string {
  const seen = new Map<string, string>();

  for (const value of values) {
    const clean = text(value);

    if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
  }

  return Array.from(seen.values()).join(CSV_LIST_SEPARATOR);
}

function openingWindow(lead: Restaurant): string {
  const timing = timingPresentation(lead);

  // An open lead exports what its card shows: a proven day, or nothing.
  if (timing.openDay) {
    return timing.openDay.label === "Opened" ? timing.openDay.day : `by ${timing.openDay.day.slice(0, 7)}`;
  }

  const window = timing.open ? timing : getRestaurantOpeningWindow(lead);
  const start = window.start?.slice(0, 10) ?? "";
  const end = window.end?.slice(0, 10) ?? "";
  const wholeYear = wholeYearOf(start, end);

  if (wholeYear) return wholeYear;

  if (!start || !end || start === end) return start || end;

  return `${start} to ${end}`;
}

function concept(lead: Restaurant): string {
  return text(
    lead.concept_type ||
      lead.restaurant_type ||
      lead.lead_analysis_json?.establishment_type_label,
  );
}

function phoneNumbers(lead: Restaurant): string {
  const people = collectNormalizedPersonContacts(lead);

  const leadPhones = normalizePhoneNumbers(lead.phone_numbers).flatMap((phone) =>
    phone.is_outreach_contact === false ? [] : [phone.number],
  );

  const personPhones = people.flatMap((person) => [
    person.phone,
    ...(person.phone_numbers ?? []).flatMap((phone) =>
      phone.is_outreach_contact === false ? [] : [phone.number],
    ),
  ]);

  return uniqueJoin([...leadPhones, ...personPhones]);
}

function emailAddresses(lead: Restaurant): string {
  const people = collectNormalizedPersonContacts(lead);
  const leadEmails = normalizeOutreachEmails(lead.emails).map((email) => email.address);

  const personEmails = people.flatMap((person) => [
    person.email,
    ...normalizeOutreachEmails(person.emails ?? []).map((email) => email.address),
  ]);

  return uniqueJoin([...leadEmails, ...personEmails]);
}

function collectEvidenceUrls(value: unknown, found: Set<string>, depth: number): void {
  if (depth > MAX_EVIDENCE_DEPTH || found.size >= MAX_EVIDENCE_URLS) return;

  if (Array.isArray(value)) {
    for (const item of value) collectEvidenceUrls(item, found, depth + 1);

    return;
  }

  for (const [key, entry] of Object.entries(asRecord(value))) {
    if (found.size >= MAX_EVIDENCE_URLS) return;

    if (EVIDENCE_URL_KEYS.has(key)) {
      const url = customerSourceUrl(entry);

      if (url) found.add(url);

      continue;
    }

    collectEvidenceUrls(entry, found, depth + 1);
  }
}

/**
 * Public source links: the opening-date source, then hydrated evidence.
 * List rows carry evidence only after the card was opened or prefetched, so
 * this column can be blank for rows the customer never looked at.
 */
function evidenceUrls(lead: Restaurant): string {
  const found = new Set<string>();
  const estimate = asRecord(lead.opening_estimate_json);

  for (const field of ["source_url", "opening_date_source_url"]) {
    const url = customerSourceUrl(estimate[field]);

    if (url) found.add(url);
  }

  collectEvidenceUrls(lead.evidence, found, 0);

  return Array.from(found).slice(0, MAX_EVIDENCE_URLS).join(CSV_LIST_SEPARATOR);
}

function leadUrl(id: string, origin: string): string {
  const url = new URL("/restaurantmap", origin);
  url.searchParams.set("id", id);

  return url.href;
}

/** One lead as a CSV row. Contact columns stay blank without `includeContacts`. */
export function leadToCsvRow(lead: Restaurant, options: CsvExportOptions): CsvExportRow {
  const id = text(lead.id);
  const includeContacts = options.includeContacts === true;

  return {
    lead_id: id,
    vertical: lead.lead_kind === "retail" ? "retail" : "food",
    name: text(lead.restaurant_name || lead.dba_name || lead.business_entity_name || lead.llc_name),
    business_entity_name: text(lead.business_entity_name || lead.llc_name),
    operational_status: text(lead.operational_status),
    opening_window: openingWindow(lead),
    concept: concept(lead),
    address: text(extractStreetAddress(lead.address, lead.city, lead.state, lead.zip_code)),
    city: text(lead.city),
    state: text(lead.state),
    zip_code: text(lead.zip_code),
    owner_names: includeContacts ? uniqueJoin(contactQuality(lead).ownerNames) : "",
    phone_numbers: includeContacts ? phoneNumbers(lead) : "",
    emails: includeContacts ? emailAddresses(lead) : "",
    brief: sanitizeCustomerAnalysisText(lead.lead_analysis_json?.brief) ?? "",
    evidence_urls: evidenceUrls(lead),
    openingsignal_url: id ? leadUrl(id, options.origin ?? DEFAULT_EXPORT_ORIGIN) : "",
    created_at: text(toCleanString(lead.created_at)),
    updated_at: text(toCleanString(lead.updated_at)),
  };
}

/** The whole file for `leads`, in the order given (the list's sort). */
export function buildLeadsCsv(leads: readonly Restaurant[], options: CsvExportOptions): string {
  return rowsToCsv(leads.map((lead) => leadToCsvRow(lead, options)));
}

/**
 * Server export contract (`GET /api/exports/csv`, backend lane O1):
 * `vertical` plus the exact lead ids on screen, so the server file matches
 * the list. Ids ride in the URL, so a longer list exports in the browser.
 */
export const SERVER_EXPORT_MAX_IDS = 250;

const LEAD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export interface CsvExportQuery {
  vertical: CsvExportVertical;
  leadIds: string[];
}

/** The query string the button sends, or null when the list is too long for a URL. */
export function csvExportSearch(query: CsvExportQuery): string | null {
  if (query.leadIds.length === 0 || query.leadIds.length > SERVER_EXPORT_MAX_IDS) return null;

  if (!query.leadIds.every((id) => LEAD_ID_PATTERN.test(id))) return null;

  const params = new URLSearchParams({ vertical: query.vertical });

  for (const id of query.leadIds) params.append("lead_id", id);

  return params.toString();
}

/** Server side: accept only a known vertical and 1-250 well-formed lead ids (250 = the National monthly cap). */
export function parseCsvExportSearch(params: URLSearchParams): CsvExportQuery | null {
  const vertical = params.get("vertical") ?? "food";

  if (vertical !== "food" && vertical !== "retail" && vertical !== "all") return null;

  const leadIds = Array.from(new Set(params.getAll("lead_id")));

  if (csvExportSearch({ vertical, leadIds }) === null) return null;

  return { vertical, leadIds };
}

/** Records in a CSV body, header excluded. Line breaks inside quotes do not count. */
export function countCsvRecords(csv: string): number {
  let lines = 0;
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];

    if (char === '"') quoted = !quoted;
    else if (char === "\n" && !quoted) lines++;
  }

  const unterminated = csv.length > 0 && !csv.endsWith("\n") ? 1 : 0;

  return Math.max(0, lines + unterminated - 1);
}
