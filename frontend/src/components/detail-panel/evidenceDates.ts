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

/** How the ABC card must phrase its date.
 *
 *  `issued` and `filed` are the licence's own milestones. `pending since` /
 *  `status` render ABC's "Status Date" — the day the licence entered its
 *  current state, which for a pending application is when it was filed.
 *
 *  There is deliberately no label for the bulk export's `report_date`: that is
 *  the day WE pulled the CSV, and rendering it as a licence date made an April
 *  filing read as this morning's news. A licence we cannot date renders
 *  undated. */
export type AbcDateLabel = "issued" | "filed" | "pending since" | "status" | "hearing";

export interface AbcLicenseDates {
  applicationDate: string | null;
  applicationStatusDate: string | null;
  issueDate: string | null;
  expirationDate: string | null;
  /** MyLicense `renewed` / `renewed_date`. Separate from issue. */
  renewedDate: string | null;
  /** Provenance only: the day the ABC bulk export carried this row, i.e. the
   *  day we pulled it. Never the licence's own date, and never `bestDate`. */
  reportDate: string | null;
  /** Date the card sorts and headers by, drawn only from the licence's own
   *  milestones: issue, filing, status. Null when we have none of them. */
  bestDate: string | null;
  /** Verb for the body date line, or null when there is nothing to date. */
  dateLabel: AbcDateLabel | null;
  /** The date the label describes (label and date must travel together). */
  labeledDate: string | null;
  /** ATC local-board hearing month (`hearing_period`), when present. */
  hearingPeriod: string | null;
  hearingDate: string | null;
  /** `month` when the header date is a period, not a calendar day. */
  dateGrain: "day" | "month";
}

export function isMonthGrainDate(value: string | null | undefined): boolean {
  if (!value) return false;
  const raw = value.trim();

  return /^\d{4}-\d{2}$/.test(raw) || /^\d{4}-\d{2}-01$/.test(raw);
}

export function abcLicenseDates(
  lic: Record<string, unknown>,
  isPending: boolean
): AbcLicenseDates {
  // Typed hearing dates are not application dates. Legacy untyped filing
  // dates retain their established interpretation until their sources migrate.
  const eventType = String(lic.source_event_date_type ?? lic.source_event_type ?? lic.event_type ?? "").toLowerCase();
  const isHearing = eventType.includes("hearing");

  const applicationDate = firstDateValue(
    lic.applied_date,
    lic.application_date,
    lic.filed_date,
    lic.file_date,
    lic.filing_date,
    // NY SLA and the shared public-records helper date the submission here.
    lic.received_date,
    isHearing ? null : lic.source_event_date
  );

  const applicationStatusDate = firstDateValue(
    lic.application_status_date,
    lic.status_date,
    lic.decision_date
  );

  const issueDate = firstDateValue(
    lic.issue_date,
    lic.issued_date,
    lic.original_issue_date,
    // Indiana MyLicense stores the US-slash form on `issued`.
    lic.issued
  );

  const expirationDate = firstDateValue(
    lic.expiration_date,
    lic.expiry_date,
    lic.expiration
  );

  const renewedDate = firstDateValue(lic.renewed);
  const hearingPeriod = firstDateValue(lic.hearing_period);
  const hearingDate = firstDateValue(lic.hearing_date, isHearing ? lic.source_event_date : null);
  // `report_date` / `abc_export_report_date` is the day ABC published the bulk
  // CSV — the morning we pulled it. It is not a licence date and was never a
  // safe last resort: it made a licence pending since April read as filed this
  // morning, which inverts the only judgement a rep makes off this card, namely
  // how far along the licence is. Seapot (file 00678235) was PENDING from
  // 09-APR-2026 and rendered 2026-08-17.
  //
  // The real date is ABC's "Status Date", parsed off the single-licence page
  // into `application_status_date` and read above. It went missing because the
  // detail merge discarded everything when a pending application published no
  // owner roster; both that and the backfill are fixed backend-side.
  //
  // A licence we genuinely have no date for now renders undated. Undated sorts
  // to the bottom of the feed, which is the correct place for a record we
  // cannot date — and far better than a confident wrong one.
  //
  // Still surfaced as provenance ("we saw this row in the export of ..."), just
  // never as the licence's own date.
  const reportDate = firstDateValue(lic.report_date, lic.abc_export_report_date);

  const bestDate = isPending
    ? applicationDate || applicationStatusDate || issueDate || hearingDate || hearingPeriod
    : issueDate || applicationDate || applicationStatusDate || hearingDate || hearingPeriod;

  const dateLabel: AbcDateLabel | null =
    issueDate && !isPending
      ? "issued"
      : applicationDate || issueDate
        ? "filed"
        : applicationStatusDate
          ? isPending
            ? "pending since"
            : "status"
          : hearingDate || hearingPeriod
            ? "hearing"
            : null;

  const labeledDate =
    dateLabel === "issued"
      ? issueDate
      : dateLabel === "filed"
        ? (applicationDate ?? issueDate)
        : dateLabel === "pending since" || dateLabel === "status"
          ? applicationStatusDate
          : dateLabel === "hearing"
            ? hearingDate || hearingPeriod
            : null;

  const dateGrain: "day" | "month" =
    dateLabel === "hearing" && !hearingDate && isMonthGrainDate(hearingPeriod) ? "month" : "day";

  return {
    applicationDate,
    applicationStatusDate,
    issueDate,
    expirationDate,
    renewedDate,
    reportDate,
    bestDate,
    dateLabel,
    labeledDate,
    hearingPeriod,
    hearingDate,
    dateGrain,
  };
}
