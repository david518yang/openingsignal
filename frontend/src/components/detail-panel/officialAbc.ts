/**
 * Official / ABC field mapping for live MyLicense `abc_licenses` rows.
 *
 * Mapped keys are the ones on restaurant_evidence_prod 2130e38f
 * (Ale Emporium / AEAvon, LLC). Do not invent aliases. Do not mint
 * Details.aspx?result= GUIDs. `source_url` is generic Search.aspx.
 */

export interface OfficialAbcPerson {
  name: string;
  position: string | null;
  startDate: string | null;
}

export interface OfficialAbcRelatedPermit {
  permitCode: string;
  permitType: string | null;
  status: string | null;
}

export interface OfficialAbcHearing {
  eventDate: string | null;
  result: string | null;
  description: string | null;
  time: string | null;
}

export interface OfficialAbcEscrowYear {
  year: string | null;
  start: string | null;
  end: string | null;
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
  relatedPermits: OfficialAbcRelatedPermit[];
  boardHearings: OfficialAbcHearing[];
  escrowYears: OfficialAbcEscrowYear[];
  dateThisStatus: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  jurisdiction: string | null;
  sourcePortal: string | null;
  agency: string | null;
  sourceUrl: string | null;
}

type Json = Record<string, unknown>;

function asString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function field(record: Json | null | undefined, key: string): string | null {
  return record ? asString(record[key]) : null;
}

function parsePersonnel(value: unknown): OfficialAbcPerson[] {
  if (!Array.isArray(value)) return [];
  const people: OfficialAbcPerson[] = [];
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

function parseRelatedPermits(
  value: unknown,
  primaryCode: string | null
): OfficialAbcRelatedPermit[] {
  if (!Array.isArray(value)) return [];
  const related: OfficialAbcRelatedPermit[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Json;
    const permitCode = asString(row.permit_code);
    if (!permitCode) continue;
    if (primaryCode && permitCode === primaryCode) continue;
    related.push({
      permitCode,
      permitType: asString(row.permit_type),
      status: asString(row.status),
    });
  }
  return related;
}

function parseHearings(value: unknown): OfficialAbcHearing[] {
  if (!Array.isArray(value)) return [];
  const hearings: OfficialAbcHearing[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Json;
    const eventDate = asString(row.event_date);
    const result = asString(row.result);
    const description = asString(row.description);
    const time = asString(row.time);
    if (!eventDate && !result && !description) continue;
    hearings.push({ eventDate, result, description, time });
  }
  return hearings;
}

function parseEscrowYears(value: unknown): OfficialAbcEscrowYear[] {
  if (!Array.isArray(value)) return [];
  const years: OfficialAbcEscrowYear[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Json;
    const year = asString(row.year);
    const start = asString(row.start);
    const end = asString(row.end);
    if (!year && !start && !end) continue;
    years.push({ year, start, end });
  }
  return years;
}

/** Map a live official/ABC `raw_data` object. Keys only — no invented aliases. */
export function officialAbcFields(
  record: Json | null | undefined
): OfficialAbcFields {
  const licenseNumber = field(record, "permit_code");
  return {
    entity: field(record, "legal_name"),
    dba: field(record, "doing_business_as_name"),
    licenseNumber,
    licenseType: field(record, "permit_type"),
    issued: field(record, "issued"),
    expiration: field(record, "expiration"),
    renewed: field(record, "renewed"),
    status: field(record, "status"),
    personnel: parsePersonnel(record?.personnel),
    relatedPermits: parseRelatedPermits(record?.permits, licenseNumber),
    boardHearings: parseHearings(record?.board_hearings),
    escrowYears: parseEscrowYears(record?.escrow_years),
    dateThisStatus: field(record, "date_this_status"),
    address: field(record, "address"),
    city: field(record, "city"),
    state: field(record, "state"),
    zipCode: field(record, "zip_code"),
    jurisdiction: field(record, "jurisdiction"),
    sourcePortal: field(record, "source_portal"),
    agency: field(record, "agency"),
    sourceUrl: field(record, "source_url"),
  };
}

/** Street, city, state, zip from the live address keys — nothing invented. */
export function officialAbcAddressLine(fields: OfficialAbcFields): string | null {
  const street = fields.address;
  const locality = [fields.city, fields.state].filter(Boolean).join(" ");
  const tail = [locality, fields.zipCode].filter(Boolean).join(" ");
  const line = [street, tail].filter(Boolean).join(", ");
  return line || null;
}
