/**
 * Official-record display facts for customer cards.
 *
 * Same alias pattern as alcoholChipFields: read any listed raw_data key
 * (including Accela space-separated names) and show one field set. Display
 * only — does not write leads, lead_status, official_activity_at, or
 * source_url.
 *
 * Provenance stamps (`report_date`, scrape times) are never a filing date.
 * An undated sales-tax or ABC export row stays undated.
 */

import {
  alcoholChipFields,
  firstChipField,
  isRottingGuid,
} from "@/components/detail-panel/alcoholChip";
import {
  aliasesForBucket,
  lowercaseFieldIndex,
  lookupAliasRaw,
  strippedFieldKey,
  type EvidenceBucket,
} from "@/components/detail-panel/evidenceSourceBuckets";

export interface OfficialFacts {
  entity: string | null;
  dba: string | null;
  identifier: string | null;
  status: string | null;
  issued: string | null;
  expiration: string | null;
  kind: string | null;
  actor: string | null;
  /** Sales-tax first-sale fact. Card-only — never an opening date. */
  firstSales: string | null;
}

type Json = Record<string, unknown>;

/** Pipeline pull / export timestamps. Never a permit, licence, or opening date. */
export const PROVENANCE_DATE_KEYS = [
  "report_date",
  "abc_export_report_date",
  "scraped_at",
  "collected_at",
  "fetched_at",
  "extracted_at",
  "_extracted_at",
] as const;

const PROVENANCE_DATE_STRIPPED = new Set(
  PROVENANCE_DATE_KEYS.map((key) => strippedFieldKey(key))
);

/** First-sale columns. Real card facts; never a permit or opening date. */
export const FIRST_SALES_DATE_KEYS = [
  "outlet_first_sales_date",
  "first_sale_date",
] as const;

const FIRST_SALES_DATE_STRIPPED = new Set(
  FIRST_SALES_DATE_KEYS.map((key) => strippedFieldKey(key))
);

export function isProvenanceDateKey(key: string): boolean {
  return PROVENANCE_DATE_STRIPPED.has(strippedFieldKey(key));
}

export function isFirstSalesDateKey(key: string): boolean {
  return FIRST_SALES_DATE_STRIPPED.has(strippedFieldKey(key));
}

function asString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  return trimmed ? trimmed : null;
}

const ENTITY_KEYS = [
  "legal_name",
  "primary_owner",
  "legalname",
  "taxpayer_name",
  "owner_name",
  "applicant_name",
  "applicant",
  "applname",
  "business_owner",
  "permit_owner_full",
] as const;

const DBA_KEYS = [
  "doing_business_as_name",
  "dba/business name",
  "dba",
  "dba_name",
  "facility_dba",
  "facility_name",
  "name",
  "location_name",
  "outlet_name",
  "business_name",
  "trade_name",
  "permit name",
  "applicationName",
  "application_name",
] as const;

const IDENTIFIER_KEYS = [
  "permit_or_license_number",
  "permit_number",
  "permit_code",
  "license_number",
  "file_number",
  "record number",
  "record_number",
  "rlps id",
  "rlps_id",
  "permit_num",
  "permitnum",
  "permit_id",
  "application_id",
  "application_number",
  "license_id",
  "taxpayer_number",
  "outlet_number",
  "account_number",
] as const;

const STATUS_KEYS = [
  "status",
  "license_status",
  "record status",
  "record_status",
  "permit_status",
  "outlet_status",
  "official_status",
  "statusDescription",
  "latest_status",
  "disposition",
] as const;

const ISSUED_KEYS = [
  "issued",
  "issue_date",
  "issued_date",
  "issuedDateTime",
  "outlet_permit_issue_date",
  "date_issued",
  "applied_date",
  "application_date",
  "right_to_transact_date",
  "last_inspection_date",
  "inspection_date",
  "source_event_date",
  "date",
] as const;

const EXPIRATION_KEYS = [
  "expiration",
  "expiration_date",
  "expiration date",
  "expiry_date",
  "exp",
] as const;

const KIND_KEYS = [
  "rlps record type",
  "rlps_record_type",
  "permit_type_description",
  "permit_subtype_description",
  "license_type_label",
  "license_type",
  "permit_type",
  "permit name",
  "OccupancyTypeDescription",
  "facility_type",
  "record_type",
  "record type",
] as const;

const ACTOR_KEYS = [
  "owner_name",
  "applicant_name",
  "applicant",
  "applname",
  "business_owner",
  "contact",
  "permit_owner_full",
] as const;

function officialIdentifier(record: Json | null | undefined): string | null {
  if (!record) return null;

  for (const key of IDENTIFIER_KEYS) {
    const value = firstChipField(record, [key]);

    if (value && !isRottingGuid(value)) return value;
  }

  return null;
}

function officialIssued(record: Json | null | undefined): string | null {
  if (!record) return null;

  for (const key of ISSUED_KEYS) {
    if (isProvenanceDateKey(key) || isFirstSalesDateKey(key)) continue;
    const value = firstChipField(record, [key]);

    if (value) return value;
  }

  return null;
}

/**
 * One field set for TABC Accela, HealthSpace, Accela/Hansen permits, and
 * sales-tax rows. Alcohol-chip aliases still win when those keys are present.
 */
export function officialFacts(record: Json | null | undefined): OfficialFacts {
  const chip = alcoholChipFields(record);

  return {
    entity: chip.entity ?? firstChipField(record, ENTITY_KEYS),
    dba: chip.dba ?? firstChipField(record, DBA_KEYS),
    identifier: chip.licenseNumber ?? officialIdentifier(record),
    status: chip.status ?? firstChipField(record, STATUS_KEYS),
    issued: chip.issued ?? officialIssued(record),
    expiration: chip.expiration ?? firstChipField(record, EXPIRATION_KEYS),
    kind: chip.licenseType ?? firstChipField(record, KIND_KEYS),
    actor: firstChipField(record, ACTOR_KEYS),
    firstSales: firstChipField(record, FIRST_SALES_DATE_KEYS),
  };
}

/** Date aliases a customer card may use — scrape stamps and first-sale dates stripped. */
export function officialDateAliases(bucket: EvidenceBucket): string[] {
  return aliasesForBucket(bucket).date.filter(
    (key) => !isProvenanceDateKey(key) && !isFirstSalesDateKey(key)
  );
}

export function officialCardDate(
  record: Json | null | undefined,
  bucket: EvidenceBucket,
  fallback?: string | null
): string | null {
  if (!record) return fallback ?? null;

  const fromAlias = lookupAliasRaw(
    lowercaseFieldIndex(record),
    officialDateAliases(bucket)
  );

  if (fromAlias !== null && fromAlias !== undefined && fromAlias !== "") {
    return asString(fromAlias) ?? String(fromAlias);
  }

  return fallback ?? null;
}
