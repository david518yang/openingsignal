/**
 * Canonical alcohol-chip display for CA ABC, Indiana MyLicense,
 * Indiana ATC PDFs, and TABC Accela. Read any listed alias (including
 * Accela space-separated keys); show one field set + status.
 *
 * Display only. Does not write leads, lead_status, or source_url.
 */

import { indianaAtcDispositionLabel } from "@/components/detail-panel/indianaAtc";

export const ALCOHOL_CHIP_STATUSES = [
  "Active",
  "In Escrow",
  "Pending",
  "Transfer",
] as const;

export type AlcoholChipStatus = (typeof ALCOHOL_CHIP_STATUSES)[number];

export interface AlcoholChipPerson {
  name: string;
  position: string | null;
  startDate: string | null;
}

export interface AlcoholChipFields {
  entity: string | null;
  dba: string | null;
  licenseNumber: string | null;
  licenseType: string | null;
  status: AlcoholChipStatus | string | null;
  issued: string | null;
  expiration: string | null;
  renewed: string | null;
  personnel: AlcoholChipPerson[];
}

type Json = Record<string, unknown>;

const GUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function asString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  return trimmed ? trimmed : null;
}

/** True when a value is a UUID — never a licence number a rep can look up. */
export function isRottingGuid(value: string | null | undefined): boolean {
  const text = asString(value);

  if (!text) return false;

  if (GUID_RE.test(text)) return true;

  return /Details\.aspx\?result=/i.test(text);
}

function strippedChipKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function chipFieldIndex(record: Json): Map<string, unknown> {
  const index = new Map<string, unknown>();

  for (const [key, value] of Object.entries(record)) {
    index.set(key.toLowerCase(), value);
    const stripped = strippedChipKey(key);

    if (stripped && !index.has(stripped)) index.set(stripped, value);
  }

  return index;
}

export function firstChipField(
  record: Json | null | undefined,
  keys: readonly string[]
): string | null {
  if (!record) return null;

  for (const key of keys) {
    const value = asString(record[key]);

    if (value) return value;
  }

  const index = chipFieldIndex(record);

  for (const key of keys) {
    const value =
      asString(index.get(key.toLowerCase())) ??
      asString(index.get(strippedChipKey(key)));

    if (value) return value;
  }

  return null;
}

/**
 * Map agency / disposition wording onto the shared vocabulary.
 * Transfer is checked before Pending so "Transfer Pending" stays Transfer.
 * Presence of an issued date is not a status.
 */
export function normalizeAlcoholStatus(
  value: unknown
): AlcoholChipStatus | string | null {
  const text = asString(value);

  if (!text) return null;
  const lower = text.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

  if (/\bescrow\b/.test(lower)) return "In Escrow";

  if (/\btransfer\b/.test(lower)) return "Transfer";

  if (
    lower === "new" ||
    lower === "pend" ||
    lower === "app" ||
    /\bnew application\b/.test(lower) ||
    /\bpending application\b/.test(lower) ||
    /\bpending\b/.test(lower)
  ) {
    return "Pending";
  }

  if (/\bactive\b/.test(lower)) return "Active";

  return text;
}

/** Status from `status`, else ATC PDF `disposition`. Never from issued. */
export function alcoholChipStatus(
  record: Json | null | undefined
): AlcoholChipStatus | string | null {
  if (!record) return null;

  const explicit = normalizeAlcoholStatus(
    firstChipField(record, [
      "status",
      "license_status",
      "record status",
      "record_status",
    ])
  );

  if (explicit) return explicit;

  return normalizeAlcoholStatus(firstChipField(record, ["disposition"]));
}

function licenseNumberFrom(record: Json | null | undefined): string | null {
  if (!record) return null;

  for (const key of [
    // Live TX TABC (`tx_tabc_license` / `tx_tabc_pending`) before CA/IN spellings.
    "permit_or_license_number",
    "permit_code",
    "license_number",
    "file_number",
    "record number",
    "record_number",
    "rlps id",
    "rlps_id",
    "application_id",
    "license_id",
  ] as const) {
    const value = firstChipField(record, [key]);

    if (value && !isRottingGuid(value)) return value;
  }

  return null;
}

function licenseTypeFrom(record: Json | null | undefined): string | null {
  if (!record) return null;

  for (const key of [
    "permit_type",
    "license_type",
    "rlps record type",
    "rlps_record_type",
    "license_type_label",
  ] as const) {
    const value = firstChipField(record, [key]);

    if (!value) continue;

    // Hearing rows reuse type for "New" / "Transfer Pending". That is status.
    if (indianaAtcDispositionLabel(value)) continue;

    return value;
  }

  return null;
}

function parsePersonnel(value: unknown): AlcoholChipPerson[] {
  if (!Array.isArray(value)) return [];
  const people: AlcoholChipPerson[] = [];

  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Json;
    const name = asString(row.name);

    if (!name) continue;
    people.push({
      name,
      position: asString(row.position),
      startDate: asString(row.start_date),
    });
  }

  return people;
}

/** One field set for CA ABC, IN MyLicense, IN ATC PDF, and TABC Accela chips. */
export function alcoholChipFields(
  record: Json | null | undefined
): AlcoholChipFields {
  return {
    entity: firstChipField(record, [
      "legal_name",
      "primary_owner",
      "legalname",
      "dba/business name",
    ]),
    dba: firstChipField(record, [
      "doing_business_as_name",
      "dba/business name",
      "dba",
    ]),
    licenseNumber: licenseNumberFrom(record),
    licenseType: licenseTypeFrom(record),
    status: alcoholChipStatus(record),
    issued: firstChipField(record, [
      "issued",
      "issue_date",
      "issued_date",
      "issuedDateTime",
      "outlet_permit_issue_date",
      "source_event_date",
      "applied_date",
      "application_date",
      "date",
    ]),
    expiration: firstChipField(record, [
      "expiration",
      "expiration_date",
      "expiration date",
      "exp",
    ]),
    renewed: firstChipField(record, ["renewed"]),
    personnel: parsePersonnel(record?.personnel),
  };
}
