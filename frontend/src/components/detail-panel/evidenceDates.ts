/**
 * Evidence date helpers shared by the EvidenceFeed card builders.
 *
 * `normalizeEvidenceDate` / `firstDateValue` moved here verbatim from
 * EvidenceFeed.tsx so the ABC licence date chain below is testable without
 * importing a client component.
 */

const toTrimmedString = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const ABC_MONTH_ABBR: Record<string, string> = {
  JAN: "01",
  FEB: "02",
  MAR: "03",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AUG: "08",
  SEP: "09",
  SEPT: "09",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

export function normalizeEvidenceDate(value: unknown): string | null {
  const raw = toTrimmedString(value);
  if (!raw) return null;
  const abc = raw.match(/^(\d{1,2})-([A-Za-z]{3,4})-(\d{4})$/);
  if (abc) {
    const month = ABC_MONTH_ABBR[abc[2].toUpperCase()];
    if (month) return `${abc[3]}-${month}-${abc[1].padStart(2, "0")}`;
  }
  const parsed = new Date(raw);
  return Number.isFinite(parsed.getTime()) ? raw : null;
}

export function firstDateValue(...values: unknown[]): string | null {
  for (const value of values) {
    const normalized = normalizeEvidenceDate(value);
    if (normalized) return normalized;
  }
  return null;
}

/** How the ABC card must phrase its date. `reported` is an observation
 *  date — the day the agency's report/export carried the row — never the
 *  day anything was issued or filed. */
export type AbcDateLabel = "issued" | "filed" | "reported";

export interface AbcLicenseDates {
  applicationDate: string | null;
  applicationStatusDate: string | null;
  issueDate: string | null;
  expirationDate: string | null;
  /** Observation date: when the ABC report/export carried this row. */
  reportDate: string | null;
  /** Date the card sorts and headers by. Report dates come LAST — they only
   *  win when the licence carries no issue/filing/status date at all. */
  bestDate: string | null;
  /** Verb for the body date line, or null when there is nothing to date. */
  dateLabel: AbcDateLabel | null;
  /** The date the label describes (label and date must travel together). */
  labeledDate: string | null;
}

export function abcLicenseDates(
  lic: Record<string, unknown>,
  isPending: boolean
): AbcLicenseDates {
  const applicationDate = firstDateValue(
    lic.applied_date,
    lic.application_date,
    lic.filed_date,
    lic.file_date,
    lic.filing_date,
    // NY SLA and the shared public-records helper date the submission here.
    lic.received_date,
    lic.source_event_date
  );
  const applicationStatusDate = firstDateValue(
    lic.application_status_date,
    lic.status_date,
    lic.decision_date
  );
  const issueDate = firstDateValue(
    lic.issue_date,
    lic.issued_date,
    lic.original_issue_date
  );
  const expirationDate = firstDateValue(lic.expiration_date, lic.expiry_date);
  // The API hoists the payload-level `report_date` / `abc_export_report_date`
  // onto each licence. It dates the *report*, not the licence, so it is the
  // last resort — but 663 rendered licences carry no other date at all, and
  // an undated card sorts to the bottom of the feed.
  const reportDate = firstDateValue(
    lic.report_date,
    lic.abc_export_report_date
  );
  const bestDate = isPending
    ? applicationDate || applicationStatusDate || issueDate || reportDate
    : issueDate || applicationDate || applicationStatusDate || reportDate;
  const dateLabel: AbcDateLabel | null =
    issueDate && !isPending
      ? "issued"
      : applicationDate || issueDate
        ? "filed"
        : reportDate
          ? "reported"
          : null;
  const labeledDate =
    dateLabel === "issued"
      ? issueDate
      : dateLabel === "filed"
        ? (applicationDate ?? issueDate)
        : dateLabel === "reported"
          ? reportDate
          : null;
  return {
    applicationDate,
    applicationStatusDate,
    issueDate,
    expirationDate,
    reportDate,
    bestDate,
    dateLabel,
    labeledDate,
  };
}
