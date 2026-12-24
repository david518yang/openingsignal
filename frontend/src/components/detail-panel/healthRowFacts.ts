import { isPlainRecord, lookupAliasRaw, lowercaseFieldIndex } from "./evidenceSourceBuckets";
import { formatDate } from "./helpers";

const VISIT_TYPE = ["inspection_type", "insp_type", "ins_typedesc"];

const VISIT_DAYS = [
  "action_date", "inspection_date", "first_inspection_date",
  "latest_inspection_date", "last_inspection_date",
];

/** `2026-06-15`, `20260615` and `06/15/2026` as `2026-06-15`. Null for a register's "no day" (1900, 1970). */
function toDay(value: unknown): string | null {
  const text = String(value ?? "").trim();
  const iso = /^(\d{4})-?(\d{2})-?(\d{2})(?!\d)/.exec(text);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  const parts = iso ? [iso[1], iso[2], iso[3]] : us ? [us[3], us[1].padStart(2, "0"), us[2].padStart(2, "0")] : null;

  return parts && Number(parts[0]) >= 2000 ? parts.join("-") : null;
}

/** The department's own name for the visit, or null when the row gives none. */
export function healthVisitType(record: Record<string, unknown>): string | null {
  const fields = lowercaseFieldIndex(record);
  const generic = String(lookupAliasRaw(fields, ["type"]) ?? "");
  const own = String(lookupAliasRaw(fields, VISIT_TYPE) ?? (/inspection/i.test(generic) ? generic : "")).trim();

  if (!own || /pending/i.test(own)) return null;
  const words = own === own.toUpperCase() ? own.charAt(0) + own.slice(1).toLowerCase() : own;

  return /inspection/i.test(words) ? words : `${words} inspection`;
}

function visitDays(record: Record<string, unknown>): string[] {
  const fields = lowercaseFieldIndex(record);
  const events = [record, ...(Array.isArray(record.source_events) ? record.source_events.filter(isPlainRecord) : [])];

  const dated = events.flatMap((event) =>
    (event.source_event_date_type ?? event.type) === "inspection" ? [event.source_event_date ?? event.date] : []);

  const generic = /inspection/i.test(String(record.type ?? "")) ? [record.date] : [];

  const days = [...VISIT_DAYS.map((key) => lookupAliasRaw(fields, [key])), ...dated, ...generic]
    .flatMap((value) => toDay(value) ?? []);

  return Array.from(new Set(days)).sort();
}

/**
 * What a health department recorded: the kind of visit and its day. Never our
 * own `opening_signal` sentence, which called King County's "Educational
 * Inspection" a "pre-opening educational inspection" on cards of places that
 * already served guests. The result shows as the row's status.
 */
export function healthRowFacts(record: Record<string, unknown>): string | null {
  const type = healthVisitType(record);
  const days = visitDays(record);

  if (!type && days.length === 0) return null;
  const visit = type ?? "Health inspection";

  return days.length > 0 ? `${visit} on ${days.map(formatDate).join(" and ")}` : visit;
}
