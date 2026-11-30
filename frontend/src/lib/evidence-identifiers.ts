/**
 * What a public record calls its own reference number.
 *
 * Every agency names the field differently, and the same agency names it
 * differently before and after the record is granted. CA ABC writes
 * `file_number` while an application is pending and `license_number` once it
 * issues; NY SLA writes `application_id` and never writes a license number at
 * all; Accela portals write `record_id`; planning writes `case_number`.
 *
 * A card that requires one specific spelling renders nothing for every agency
 * that spells it differently — and the rows it drops are the pending
 * applications, which are the earliest pre-open signal we hold. Read the whole
 * family instead.
 */

const IDENTIFIER_KEYS = [
  // granted records
  "permit_or_license_number",
  "license_number",
  "license_no",
  "license_num",
  "licence_number",
  "permit_number",
  "permit_no",
  "permit_id",
  "permit_code",
  "license_id",
  // pending applications
  "application_id",
  "application_number",
  "app_number",
  "file_number",
  "filing_number",
  // portal / case references
  "record_id",
  "record_number",
  "case_number",
  "case_no",
  "project_number",
  "reference_number",
  // last resort
  "number",
  "id",
] as const;

function displayableString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  if (!trimmed) return null;
  const lowered = trimmed.toLowerCase();

  // Placeholders the scrapers write when a field is absent. Rendering these as
  // a record number tells the reader we hold a record we do not hold.
  if (
    lowered === "n/a" ||
    lowered === "na" ||
    lowered === "none" ||
    lowered === "null" ||
    lowered === "unknown" ||
    lowered === "not_found" ||
    lowered === "-"
  ) {
    return null;
  }

  return trimmed;
}

const GUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The record's own reference number, whatever the agency calls it. */
export function evidenceRecordIdentifier(
  record: Record<string, unknown> | null | undefined
): string | null {
  if (!record || typeof record !== "object") return null;

  for (const key of IDENTIFIER_KEYS) {
    const value = displayableString(record[key]);

    if (value && !GUID_RE.test(value)) return value;
  }

  return null;
}

/** True when this record holds a granted licence rather than an application. */
export function isGrantedLicenseRecord(
  record: Record<string, unknown> | null | undefined
): boolean {
  if (!record || typeof record !== "object") return false;

  return Boolean(displayableString(record.license_number ?? record.license_no));
}

/**
 * True when the agency has a record but has not decided it yet.
 *
 * Read from whichever field the source populates: an explicit status word, CA
 * ABC's `type_status: "PEND"` / `lic_or_app: "APP"` pair, or NY SLA's
 * `IntakeComplete` / `Pending` application states.
 */
export function isPendingApplicationRecord(
  record: Record<string, unknown> | null | undefined
): boolean {
  if (!record || typeof record !== "object") return false;
  const status = String(record.status ?? record.license_status ?? "").toLowerCase();

  if (
    status.includes("pending") ||
    status.includes("submitted") ||
    status.includes("received") ||
    status.includes("intake") ||
    status.includes("in review") ||
    status.includes("under review")
  ) {
    return true;
  }

  if (String(record.type_status ?? "").toUpperCase() === "PEND") return true;

  if (String(record.lic_or_app ?? "").toUpperCase() === "APP") return true;

  // No licence number but an application id: the application exists, the
  // licence does not.
  return (
    !isGrantedLicenseRecord(record) &&
    Boolean(
      displayableString(record.application_id) ||
        displayableString(record.application_number) ||
        displayableString(record.file_number)
    )
  );
}

/** Alcohol records reuse the shared family; kept as a named export so the two
 *  render surfaces cannot drift apart on what counts as an ABC record. */
export const alcoholRecordIdentifier = evidenceRecordIdentifier;
