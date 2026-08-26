/**
 * Canonical alcohol-chip display for CA ABC, Indiana MyLicense, and
 * Indiana ATC PDFs. Read any listed alias; show one field set + status.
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

export function firstChipField(
  record: Json | null | undefined,
  keys: readonly string[]
): string | null {
  if (!record) return null;
  for (const key of keys) {
    const value = asString(record[key]);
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
    firstChipField(record, ["status", "license_status"])
  );
  if (explicit) return explicit;
  return normalizeAlcoholStatus(firstChipField(record, ["disposition"]));
}

function licenseNumberFrom(record: Json | null | undefined): string | null {
  if (!record) return null;
  for (const key of ["permit_code", "license_number", "file_number"] as const) {
    const value = asString(record[key]);
    if (value && !isRottingGuid(value)) return value;
  }
  return null;
}

function licenseTypeFrom(record: Json | null | undefined): string | null {
  if (!record) return null;
  for (const key of ["permit_type", "license_type"] as const) {
    const value = asString(record[key]);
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

/** One field set for CA ABC, IN MyLicense, and IN ATC PDF chips. */
export function alcoholChipFields(
  record: Json | null | undefined
): AlcoholChipFields {
  return {
    entity: firstChipField(record, ["legal_name", "primary_owner", "legalname"]),
    dba: firstChipField(record, ["doing_business_as_name", "dba"]),
    licenseNumber: licenseNumberFrom(record),
    licenseType: licenseTypeFrom(record),
    status: alcoholChipStatus(record),
    issued: firstChipField(record, [
      "issued",
      "issue_date",
      "applied_date",
      "application_date",
    ]),
    expiration: firstChipField(record, ["expiration", "expiration_date", "exp"]),
    renewed: firstChipField(record, ["renewed"]),
    personnel: parsePersonnel(record?.personnel),
  };
}
