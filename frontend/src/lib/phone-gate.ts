import type { ContactRoleClass } from "@/lib/contact-roles";

/**
 * Which stored phone observations a customer may see.
 *
 * Mirror of the backend rules, as the last check before a card, CSV or CRM:
 *   - `_is_dialable_nanp`, `fictional_phone_reason` and `KNOWN_JUNK_PHONE_DIGITS`
 *     (a filing number or a coordinate is not a phone);
 *   - `_is_intermediary_phone_entry` for the property side: landlord, broker,
 *     leasing desk, property manager;
 *   - `is_first_party_contact_source` for toll-free lines.
 *
 * Contractor, architect and permit-applicant lines are not blocked here. The
 * detail panel lists them on purpose under "Project & filing contacts", and
 * `selectLeadPhone` never picks one as the lead's phone.
 */
export type PhoneObservation = {
  number: string;
  /** `source`, `sources[]` and `source_type`. */
  sources: string[];
  roleClass: ContactRoleClass | null;
  /** Role, company, label and note texts that can name whose line it is. */
  descriptions: string[];
  verificationStatus: string | null;
  /** `revoked_at`, `rejected_at`, `rejected_reason` or `accepted: false`. */
  rejected: boolean;
  /** Backend `candidate: true`. */
  candidate: boolean;
};

/** Numbers that scrapers copied from forms, notices and map placeholders. */
const KNOWN_JUNK_PHONES: ReadonlySet<string> = new Set([
  "7145934429", "9166575448", "9166533516", "8004881803", "8668471510",
  "5532870001", "8888888888", "2345678901", "5845697458", "2366261920",
  "5622751111", "9495892333", "9495899990",
]);

const TOLL_FREE_AREA_CODE = /^8(?:00|33|44|55|66|77|8\d)/;

const EXTENSION = /\s*(?:ext\.?|extension|x|#)\s*\d+\s*$/i;

/** The ten digits of a US number, without the country code or an extension; null for any other length. */
export function nationalDigits(value: string): string | null {
  const digits = value.replace(EXTENSION, "").replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;

  return national.length === 10 ? national : null;
}

/**
 * False for a number that nobody can call: wrong length, an area code or
 * exchange that cannot exist, a known placeholder, or a filing number.
 *
 * Not ported: the assigned-area-code list, which the backend applies on write.
 * 555-01xx and 555-1212 also pass, as in the backend `_is_dialable_nanp`.
 */
export function isDialablePhone(value: string): boolean {
  const digits = nationalDigits(value);

  if (!digits) return false;

  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return false;

  if (/^(?:\d11|555)/.test(digits) || /^(\d)\1{9}$/.test(digits)) return false;

  if (/^\d{3}555(?:0000|1234|4567|5555)$/.test(digits) || KNOWN_JUNK_PHONES.has(digits)) return false;

  // A 2023-2027 filing number reads as a Washington DC phone. A real 202 line
  // is written with separators or a country code; a filing number is bare.
  return !(/^202[3-7]/.test(digits) && /^\s*\d+\s*$/.test(value));
}

export function isTollFreePhone(value: string): boolean {
  return TOLL_FREE_AREA_CODE.test(nationalDigits(value) ?? "");
}

const FIRST_PARTY_SOURCE = /official_website|business_website|google_maps|google_places/i;

/** `toPublicLead` replaces an internal source with this label, after this gate ran on the server. */
const VETTED_SOURCE_LABEL = "OpeningSignal research";

const HUMAN_SOURCE = /^(?:lead_ops|manual(?!_(?:audit|context|synthesis))|user_|newsletter_correction|verified_source|web_review_)/i;

/** Read from the business's own site or Maps listing, or entered by a person. */
function hasTrustedSource(phone: PhoneObservation): boolean {
  return phone.sources.some(
    (source) => FIRST_PARTY_SOURCE.test(source) || HUMAN_SOURCE.test(source) || source === VETTED_SOURCE_LABEL
  );
}

const isHumanEntered = (phone: PhoneObservation): boolean =>
  phone.sources.some((source) => HUMAN_SOURCE.test(source) || source === VETTED_SOURCE_LABEL);

const LEAD_ROLE_CLASSES: ReadonlySet<ContactRoleClass> = new Set<ContactRoleClass>([
  "owner", "operator", "principal", "business_line",
]);

const isLeadLine = (phone: PhoneObservation): boolean =>
  phone.roleClass !== null && LEAD_ROLE_CLASSES.has(phone.roleClass);

const PROPERTY_SIDE = new RegExp(
  "\\b(?:" + [
    "landlord", "lessor", "property (?:owner|manag\\w*)", "building manag\\w*",
    "leasing (?:agent|broker|contact|director|office|rep(?:resentative)?)", "listing (?:agent|broker)",
    "realt(?:or|ors|y)", "real estate (?:advisor|agent|broker)", "broker(?:age|s)?",
    "cbre", "jll", "colliers", "cushman (?:and|&) wakefield", "marcus (?:and|&) millichap", "kidder mathews",
  ].join("|") + ")\\b",
  "i"
);

/** The line of whoever owns, manages or lists the building, not of the business in it. */
function isPropertySideLine(phone: PhoneObservation): boolean {
  if (isHumanEntered(phone) || isLeadLine(phone)) return false;

  if (phone.roleClass === "landlord" || phone.roleClass === "realtor") return true;

  return phone.descriptions.some((text) => PROPERTY_SIDE.test(text.replace(/[_-]+/g, " ")));
}

const BLOCKED_STATUS = /^(?:held|rejected|revoked|superseded|candidate|conflict)(?:$|[ _-])/i;

/** Someone or something upstream turned this observation down. */
export function isRejectedPhone(phone: PhoneObservation): boolean {
  return phone.rejected || BLOCKED_STATUS.test(phone.verificationStatus?.trim() ?? "");
}

function isBlocked(phone: PhoneObservation): boolean {
  if (isRejectedPhone(phone) || isPropertySideLine(phone)) return true;
  const trusted = hasTrustedSource(phone);

  // The backend marks a shared toll-free brand line `candidate` but keeps it.
  if (isTollFreePhone(phone.number)) return !trusted;

  return phone.candidate;
}

/**
 * The observations that may be shown, toll-free lines last.
 *
 * One blocked observation blocks the number, whoever else copied it. Only a
 * clean observation from the business itself, or from a person, clears it.
 */
export function publishablePhones<T extends { observation: PhoneObservation }>(rows: readonly T[]): T[] {
  const dialable = rows.filter(({ observation }) => isDialablePhone(observation.number));
  const blocked = new Set<string | null>();

  for (const { observation } of dialable) {
    if (isBlocked(observation)) blocked.add(nationalDigits(observation.number));
  }

  const clears = ({ observation }: T): boolean => hasTrustedSource(observation) || isLeadLine(observation);
  const cleared = new Set<string | null>();

  for (const row of dialable) {
    if (!isBlocked(row.observation) && clears(row)) cleared.add(nationalDigits(row.observation.number));
  }

  const kept = dialable.filter(({ observation }) => {
    const digits = nationalDigits(observation.number);

    return !isBlocked(observation) && (!blocked.has(digits) || cleared.has(digits));
  });

  return kept.sort((a, b) =>
    Number(isTollFreePhone(a.observation.number)) - Number(isTollFreePhone(b.observation.number))
  );
}
