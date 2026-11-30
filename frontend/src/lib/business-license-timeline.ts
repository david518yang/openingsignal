import { evidenceRecordIdentifier, isPendingApplicationRecord } from "@/lib/evidence-identifiers";
import { sourceRecordUrl } from "@/components/detail-panel/sourceUrls";
import { retailLicenseKind, retailLicenseTradingNote } from "@/lib/retail-license";

type RecordData = Record<string, any>;

/** A filing is evidence of an application, not evidence that a license issued. */
export function businessLicenseTimelineEvent(record: RecordData | null | undefined, now: number) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  const statusText = String(record.status ?? record.currentstatus ?? record.license_status ?? "");
  const active = /^(active|issued)$/i.test(statusText.trim());
  const terminal = /\b(denied|revoked|withdrawn|cancelled|canceled|expired|closed)\b/i.test(statusText);
  const explicitlyFiled = /\bapplication[ _-]+filed\b/i.test(statusText);
  const pending = !active && !terminal && (explicitlyFiled || isPendingApplicationRecord({ ...record, status: statusText }));

  const date = record.source_event_date || record.issue_date || record.application_date ||
    record.la_city_data?.location_start_date || record.location_start_date ||
    (Array.isArray(record.licenses) && (record.licenses[0]?.source_event_date || record.licenses[0]?.issue_date));

  if (!date && !active && !pending) return null;

  const applicationIdentifier = pending ? evidenceRecordIdentifier({
    application_number: record.application_number,
    application_id: record.application_id,
    file_number: record.file_number,
  }) : null;

  const identifier = applicationIdentifier || evidenceRecordIdentifier(record) || record.account_num;
  const type = record.license_type || record.business_type || record.naics_description;
  // Retail rolls (cannabis, salon, sales tax) name the licence and agency
  // instead of the generic "Business License" + portal description.
  const retailKind = retailLicenseKind(record);
  const tradingNote = retailLicenseTradingNote(record);

  const detailParts = retailKind
    ? [
        identifier ? `#${identifier}` : null,
        retailKind.agency,
        retailKind.note ? `${retailKind.note.label} ${formatNoteDate(retailKind.note.date)}` : null,
        tradingNote ?? (statusText ? `Status: ${statusText}` : null),
      ]
    : [identifier ? `#${identifier}` : null, type, statusText ? `Status: ${statusText}` : null];

  return {
    id: "business_license",
    label: pending
      ? (date ? "Business Application Filed" : "Business Application Pending")
      : retailKind?.title ?? "Business License",
    date: date || (active ? "Active" : "Filed"),
    detail: detailParts.filter(Boolean).join(" · ") || undefined,
    status: (pending ? "pending" : !date || new Date(date).getTime() <= now ? "completed" : "upcoming") as "pending" | "completed" | "upcoming",
    href: sourceRecordUrl("business_license", record) ?? undefined,
  };
}

function formatNoteDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);

  if (Number.isNaN(parsed.getTime())) return isoDate;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
