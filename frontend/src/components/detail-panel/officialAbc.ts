/**
 * Official / ABC field mapping.
 *
 * Indiana MyLicense (and neighbouring alcohol portals) already store entity,
 * DBA, permit number, type, dates, status, and personnel on `raw_data`. The
 * hand-written ABC card used to read only CA-shaped keys, so those rows
 * rendered as a status chip and a generic Search.aspx link.
 *
 * This module maps the keys we have actually seen. It does not invent a
 * Details.aspx GUID and it does not rewrite stored URLs.
 */

export interface OfficialAbcPerson {
  name: string;
  position: string | null;
  startDate: string | null;
}

export interface OfficialAbcFields {
  entity: string | null;
  dba: string | null;
  licenseNumber: string | null;
  licenseType: string | null;
  issued: string | null;
  expiration: string | null;
  renewed: string | null;
  status: string | null;
  personnel: OfficialAbcPerson[];
  sourceUrl: string | null;
}

type Json = Record<string, unknown>;

function asString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function firstString(record: Json | null | undefined, keys: readonly string[]): string | null {
  if (!record) return null;
  for (const key of keys) {
    const value = asString(record[key]);
    if (value) return value;
  }
  return null;
}

/** Entity / legal name. Live MyLicense uses `legal_name`. */
const ENTITY_KEYS = [
  "legal_name",
  "entity",
  "entity_name",
  "legalname",
  "legal_entity",
] as const;

/** DBA / trade name. Live MyLicense uses `doing_business_as_name`. */
const DBA_KEYS = [
  "doing_business_as_name",
  "dba",
  "dba_name",
  "facility_dba",
] as const;

/** Permit / license number. Live MyLicense uses `permit_code`. */
const LICENSE_NUMBER_KEYS = [
  "permit_code",
  "license_number",
  "license_no",
  "permit_no",
  "permit_number",
] as const;

/** Human license type. Live MyLicense uses `permit_type`. */
const LICENSE_TYPE_KEYS = [
  "permit_type",
  "license_type_label",
  "license_type_description",
  "license_type",
] as const;

const STATUS_KEYS = ["status", "license_status", "permit_status"] as const;

const PERSON_NAME_KEYS = ["name", "full_name", "person_name"] as const;
const PERSON_ROLE_KEYS = ["position", "role", "title"] as const;
const PERSON_START_KEYS = ["start_date", "started", "effective_date"] as const;

function parsePerson(value: unknown): OfficialAbcPerson | null {
  if (typeof value === "string") {
    const name = asString(value);
    return name ? { name, position: null, startDate: null } : null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Json;
  const name = firstString(record, PERSON_NAME_KEYS);
  if (!name) return null;
  return {
    name,
    position: firstString(record, PERSON_ROLE_KEYS),
    startDate: firstString(record, PERSON_START_KEYS),
  };
}

function parsePersonnel(value: unknown): OfficialAbcPerson[] {
  if (!Array.isArray(value)) return [];
  const people: OfficialAbcPerson[] = [];
  for (const entry of value) {
    const person = parsePerson(entry);
    if (person) people.push(person);
  }
  return people;
}

/** Map a live official/ABC `raw_data` object onto the fields the card reads. */
export function officialAbcFields(
  record: Json | null | undefined
): OfficialAbcFields {
  return {
    entity: firstString(record, ENTITY_KEYS),
    dba: firstString(record, DBA_KEYS),
    licenseNumber: firstString(record, LICENSE_NUMBER_KEYS),
    licenseType: firstString(record, LICENSE_TYPE_KEYS),
    issued: firstString(record, ["issued", "issue_date", "issued_date", "date_issued"]),
    expiration: firstString(record, ["expiration", "expiration_date", "expiry_date"]),
    renewed: firstString(record, ["renewed", "renewed_date", "renewal_date"]),
    status: firstString(record, STATUS_KEYS),
    personnel: parsePersonnel(record?.personnel),
    sourceUrl: firstString(record, ["source_url", "url", "source_portal_url"]),
  };
}
