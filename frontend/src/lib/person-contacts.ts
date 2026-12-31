import { formatContactProvenance, normalizePhoneNumberText, normalizePhoneNumbers, normalizeOutreachEmails, rejectedPhoneDigits, type RestaurantPhoneNumber, type RestaurantEmail } from "@/lib/restaurant-contacts";
import { contactSourceUrl, type ContactSource } from "@/lib/contact-attribution";
import type { ContactRoleContext } from "@/lib/contact-presentation";
import { isLikelyEntityName } from "@/lib/entity-detection";
import {
  readContactMatchProvenance,
  readUnverifiedPossibleMatch,
  type ContactMatchProvenance,
  type UnverifiedPossibleMatch,
} from "@/lib/people-search-match";
import { contactRoleFields, type ContactRoleClass } from "@/lib/contact-roles";
import { nationalDigits } from "@/lib/phone-gate";

export const UNKNOWN_PERSON_NAME = "Unknown Person";

export type ContactNameQuality = "person" | "organization" | "unknown_person";

export type ContactNormalizationIssue =
  | "empty_name"
  | "entity_name"
  | "generic_label"
  | "non_name_text"
  | "name_too_long"
  | "contains_contact_text";

export interface PersonRoleEvidence {
  roles: string[];
  sources: ContactSource[];
  source_kind: "filing" | "web" | "unknown";
  status: string;
}

export interface NormalizedPersonContact extends ContactRoleContext {
  role_evidence?: PersonRoleEvidence[];
  name: string;
  attribution_sources?: ContactSource[];
  phone_numbers?: RestaurantPhoneNumber[];
  emails?: RestaurantEmail[];
  roles?: string[];
  role?: string;
  address?: string;
  phone?: string | null;
  email?: string | null;
  phone_type?: string | null;
  carrier?: string | null;
  carrier_type?: string | null;
  sources?: string[];
  confidence?: number;
  retrieved_at?: string | null;
  verification_grade?: "A" | "B" | "C" | "D" | "F" | null;
  provider_agreement?: "unanimous" | "partial" | "conflicting" | "single_source";
  contact_sources?: string[];
  source_url?: string | null;
  source_title?: string | null;
  source_type?: string | null;
  verification_status?: string | null;
  contact_name_quality?: ContactNameQuality;
  entity_type?: "organization" | "person";
  raw_name?: string | null;
  normalization_warnings?: ContactNormalizationIssue[];
  contact_normalized_at?: string;
  contact_updated_at?: string;
  contact_type?: string | null;
  location_scope?: string | null;
  is_outreach_contact?: boolean;
  contact_match?: ContactMatchProvenance;
  unverified_possible_match?: UnverifiedPossibleMatch;
  /** Backend role label (contact_roles.label_lead_contacts); absent on older rows. */
  role_class?: ContactRoleClass;
  role_confidence?: number;
  role_basis?: string;
  /** Keys the backend filled from its own label ("role", "contact_type"). */
  role_filled?: string[];
  provenance?: Record<string, unknown>;
}

interface NormalizePersonContactOptions {
  defaultRole?: string;
  source?: string;
  normalizedAt?: string;
}

interface ContactSeed {
  raw: Record<string, unknown>;
  source: string;
  defaultRole?: string;
}

function compactString(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function safeJsonArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => Boolean(asRecord(item)));
  }

  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value);

    return Array.isArray(parsed)
      ? parsed.filter((item): item is Record<string, unknown> => Boolean(asRecord(item)))
      : [];
  } catch {
    return [];
  }
}

function safeJsonRecord(value: unknown): Record<string, unknown> | null {
  const record = asRecord(value);

  if (record) return record;

  if (typeof value !== "string") return null;

  try {
    return asRecord(JSON.parse(value));
  } catch {
    return null;
  }
}

export function normalizePhoneText(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  const record = asRecord(value);

  if (!record) return null;
  const number = compactString(record.number);

  return number || null;
}

export function normalizeEmailText(value: unknown): string | null {
  // Prefer explicit email keys. `address` on person contacts is a *street*
  // mailing line — only treat it as email when it contains @.
  let candidate: string | null = null;

  if (typeof value === "string") {
    candidate = value.trim();
  } else {
    const rec = asRecord(value);
    candidate =
      compactString(rec?.email) ||
      compactString(rec?.email_address) ||
      null;
    const addr = compactString(rec?.address);

    if (!candidate && addr && addr.includes("@")) {
      candidate = addr;
    }
  }

  if (!candidate) return null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) return null;

  // Reject street / suite lines that somehow include an @ typo.
  if (/\b(blvd|boulevard|avenue|street|suite|ste\.|road|drive)\b/i.test(candidate)) {
    return null;
  }

  return candidate;
}

function normalizeSourceList(...values: unknown[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const rows = Array.isArray(value) ? value : [value];

    for (const row of rows) {
      const source = compactString(row);

      if (!source) continue;
      const key = source.toLowerCase();

      if (seen.has(key)) continue;
      seen.add(key);
      output.push(source);
    }
  }

  return output;
}

const OFFICIAL_PERSON_ROLES = new Set([
  "owner",
  "co owner",
  "coowner",
  "licensee",
  "chef",
  "executive chef",
  "head chef",
  "contractor",
  "general contractor",
  "applicant",
  "manager",
  "general manager",
  "member",
  "officer",
  "president",
  "director",
  "partner",
  "proprietor",
  "operator",
]);

function roleKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function isOfficialPersonRole(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const key = roleKey(value);

  if (!key) return false;

  if (OFFICIAL_PERSON_ROLES.has(key)) return true;

  return Array.from(OFFICIAL_PERSON_ROLES).some(
    (role) => key === role || key.endsWith(` ${role}`) || key.startsWith(`${role} `)
  );
}

function firstRoleAlias(raw: Record<string, unknown>): string {
  return (
    compactString(raw.role) ||
    compactString(raw.title) ||
    compactString(raw.position) ||
    compactString(raw.job_title) ||
    compactString(raw.person_role) ||
    compactString(raw.labeled_role) ||
    compactString(raw.contact_type)
  );
}

function normalizeRoles(value: unknown, fallback?: string): string[] | undefined {
  const roles = Array.isArray(value)
    ? value.map(compactString).filter(Boolean)
    : [];

  const fallbackRole = compactString(fallback);

  if (fallbackRole) roles.push(fallbackRole);
  const unique = normalizeSourceList(roles);

  return unique.length ? unique : undefined;
}

function stripRoleSuffix(name: string): string {
  return name
    .replace(/\s+[-–—]\s*(owner|co-owner|member|manager|agent|organizer|trustee|signatory|applicant|licensee)\s*$/i, "")
    .replace(/\s*\((owner|co-owner|member|manager|agent|organizer|trustee|signatory|applicant|licensee)\)\s*$/i, "")
    .trim();
}

function toDisplayName(name: string): string {
  const cleaned = stripRoleSuffix(name).replace(/\s+/g, " ").trim();

  if (!cleaned) return cleaned;

  if (cleaned !== cleaned.toUpperCase()) return cleaned;

  return cleaned
    .toLowerCase()
    .replace(/\b([a-z])([a-z'’-]*)/g, (_, first: string, rest: string) =>
      `${first.toUpperCase()}${rest}`
    );
}

function splitHumanNameList(rawName: string): string[] | null {
  const stripped = stripRoleSuffix(rawName);

  if (!/\s(&|and)\s/i.test(stripped)) return null;

  const parts = stripped
    .split(/\s+(?:&|and)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2 || parts.length > 3) return null;

  const validParts = parts.every((part) => {
    if (isLikelyEntityName(part)) return false;

    if (/@|https?:\/\/|www\.|\.com\b|\d{3,}/i.test(part)) return false;

    const tokens = part
      .split(/\s+/)
      .map((token) => token.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ""))
      .filter(Boolean);

    return tokens.length >= 2 && tokens.length <= 4;
  });

  return validParts ? parts : null;
}

function nameIssue(rawName: string): ContactNormalizationIssue | null {
  const name = stripRoleSuffix(rawName);
  const normalized = name.toLowerCase().trim();

  if (!normalized) return "empty_name";

  if (/@|https?:\/\/|www\.|\.com\b/i.test(name)) return "contains_contact_text";

  if (/\d{3,}/.test(name)) return "non_name_text";

  if (isLikelyEntityName(name)) return "entity_name";

  const genericLabels = new Set([
    "owner",
    "co owner",
    "manager",
    "member",
    "agent",
    "applicant",
    "licensee",
    "contact",
    "restaurant",
    "business",
    "company",
    "tenant",
    "unknown",
    "n a",
    "na",
  ]);

  if (genericLabels.has(normalized.replace(/[^a-z0-9]+/g, " ").trim())) {
    return "generic_label";
  }

  const tokens = name
    .split(/\s+/)
    .map((part) => part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ""))
    .filter(Boolean);

  if (tokens.length > 5) return "name_too_long";

  if (tokens.length < 2) return "non_name_text";

  if (tokens.some((token) => !/[A-Za-z]/.test(token))) return "non_name_text";

  return null;
}

function readRawName(raw: Record<string, unknown>): string {
  const firstLast = [raw.first_name, raw.last_name]
    .flatMap((value) => compactString(value) || [])
    .join(" ");

  return (
    compactString(raw.name) ||
    compactString(raw.person_name) ||
    compactString(raw.full_name) ||
    firstLast ||
    compactString(raw.contact_name)
  );
}

function readUncollapsedRawName(raw: Record<string, unknown>): string {
  if (
    typeof raw.raw_name === "string" &&
    raw.raw_name.trim() &&
    raw.raw_name !== raw.source_name
  ) {
    return raw.raw_name.trim();
  }

  for (const key of ["name", "person_name", "full_name", "contact_name"]) {
    const value = raw[key];

    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return "";
}

function hasDirectContact(contact: Pick<NormalizedPersonContact, "phone" | "email">): boolean {
  return Boolean(contact.phone?.trim() || contact.email?.trim());
}

const filingSource = /(^|[^a-z])(ca_sos|abc_licenses|abc_key_people|business[ _-]?license|fbn|sos|secretary of state|liquor[ _-]?license|filing|dbpr|comptroller)([^a-z]|$)/i;

function roleEvidence(raw: Record<string, unknown>, roles: string[], inferredSource?: string): PersonRoleEvidence[] {
  // An existing empty array is intentional: never reconstruct claims from merged fields.
  if (Array.isArray(raw.role_evidence)) return safeJsonArray(raw.role_evidence).map(claim => ({
    roles: Array.isArray(claim.roles) ? claim.roles.filter((r): r is string => typeof r === "string") : [],
    sources: safeJsonArray(claim.sources).map(s => ({label: compactString(s.label), url: contactSourceUrl(s.url)})),
    source_kind: claim.source_kind === "filing" ? "filing" : claim.source_kind === "web" ? "web" : "unknown",
    status: compactString(claim.status),
  }));

  const sourceKind = (source: Record<string, unknown>, fallback?: string): PersonRoleEvidence["source_kind"] => {
    const markers = [source.source, source.source_type, fallback, ...normalizeSourceList(source.sources)].filter(v => typeof v === "string").join(" ");
    const filing = filingSource.test(markers);
    const web = /website|press|media|article|news/i.test(markers);

    return filing && !web ? "filing" : web && !filing ? "web" : "unknown";
  };

  // A citation proves only its own recorded roles, not the merged person's roles.
  const claims: PersonRoleEvidence[] = safeJsonArray(raw.attribution_sources).flatMap(source => {
    const sourceRoles = normalizeRoles(source.roles, compactString(source.role));

    if (!sourceRoles?.length) return [];

    return [{ roles: sourceRoles, sources: [{label: compactString(source.label), url: contactSourceUrl(source.url)}],
      source_kind: sourceKind(source), status: compactString(source.verification_status) }];
  });

  const url = contactSourceUrl(raw.source_url);
  const primaryRole = compactString(raw.role);

  if (url && primaryRole) claims.push({
    roles: [primaryRole],
    sources: [{url, label: formatContactProvenance({ source: compactString(raw.source), source_title: compactString(raw.source_title), source_url: url }) || "Name and role source"}],
    source_kind: sourceKind(raw, inferredSource), status: compactString(raw.verification_status),
  });
  // Preserve legacy roles without claiming that an unqualified citation proves them.
  const linkedRoles = new Set(claims.flatMap(claim => claim.roles.map(role => role.toLowerCase())));
  const unlinkedRoles = roles.filter(role => !linkedRoles.has(role.toLowerCase()));

  if (unlinkedRoles.length) claims.push({ roles: unlinkedRoles, sources: [],
    source_kind: sourceKind(raw, inferredSource), status: compactString(raw.verification_status) });

  return claims;
}

export function normalizePersonContact(
  rawValue: unknown,
  options: NormalizePersonContactOptions = {}
): NormalizedPersonContact | null {
  const raw = asRecord(rawValue);

  if (!raw) return null;

  const rawName = readRawName(raw);
  const uncollapsedRawName = readUncollapsedRawName(raw);
  const explicitlyOrganization = raw.entity_type === "organization";

  const existingUnknownPerson =
    rawName.toLowerCase() === UNKNOWN_PERSON_NAME.toLowerCase() &&
    raw.contact_name_quality === "unknown_person";

  const issue = existingUnknownPerson
    ? (Array.isArray(raw.normalization_warnings) &&
      raw.normalization_warnings.includes("empty_name")
        ? "empty_name"
        : "non_name_text")
    : nameIssue(rawName);

  const phone = normalizePhoneNumberText(normalizePhoneText(raw.phone ?? raw.phone_number ?? raw.number));
  const directEmail = normalizeEmailText(raw.email ?? raw.email_address);

  // A bare scalar copied beside an explicitly held nested observation must
  // not revive it or attach a separately proved business inbox to this person.
  const email = directEmail && normalizeOutreachEmails([
    ...safeJsonArray(raw.emails), {...raw, address: directEmail, person_name: rawName},
  ]).some(candidate => candidate.address?.toLowerCase() === directEmail.toLowerCase()
    && candidate.person_name === rawName) ? directEmail : null;

  const inferredSource = options.source === "people" ? undefined : options.source;

  const contactSources = normalizeSourceList(
    raw.contact_sources,
    raw.source,
    raw.provider,
    inferredSource
  );

  const roles = normalizeRoles(
    raw.roles,
    firstRoleAlias(raw) || options.defaultRole
  );

  const hasOfficialRole = Boolean(roles?.some(isOfficialPersonRole));

  // A reviewed stored founder can be published by given name only. Keep this
  // exception tied to that person record's source, never a channel or loose text.
  const sourcedFounderGivenName = options.source === "people"
    && raw.is_outreach_contact === true
    && Boolean(contactSourceUrl(raw.source_url))
    && Boolean(roles?.some(role => ["founder", "co founder", "cofounder"].includes(roleKey(role))))
    && issue === "non_name_text"
    && /^[A-Za-z][A-Za-z'’\-]+$/.test(rawName)
    && !/^(?:co[- ]?)?founders?$|^(none|null|tbd)$/i.test(rawName);

  // Stored official people (owner, licensee, chef, contractor) must reach
  // the card even when the name is an LLC or a single given name. Empty
  // names and emails-as-names still drop.
  if (issue) {
    // A stored entity tag never turns a blank value or an email/URL into a card.
    if (issue === "empty_name" || issue === "contains_contact_text") return null;

    if (!hasOfficialRole && !explicitlyOrganization && !sourcedFounderGivenName) return null;
  }

  const isOrganization = explicitlyOrganization || issue === "entity_name";

  const name =
    isOrganization
      ? stripRoleSuffix(rawName).replace(/\s+/g, " ").trim()
      : toDisplayName(rawName);

  const normalizedAt =
    compactString(raw.contact_normalized_at) ||
    options.normalizedAt ||
    new Date().toISOString();

  const warnings = issue ? [issue] : undefined;

  return {
    name,
    role_evidence: roleEvidence(raw, roles || [], inferredSource),
    attribution_sources: [
      ...safeJsonArray(raw.attribution_sources).map(source => ({
        url: contactSourceUrl(source.url), label: compactString(source.label),
      })),
      ...(contactSourceUrl(raw.source_url) ? [{
        url: contactSourceUrl(raw.source_url),
        label: formatContactProvenance({source: compactString(raw.source), source_title: compactString(raw.source_title), source_url: contactSourceUrl(raw.source_url)}) || "Name source",
      }] : contactSources.length ? contactSources.map(source => ({url:null,label:formatContactProvenance({source}) || source})) : []),
    ].filter(source => source.url || source.label).filter((source,index,all) => all.findIndex(other => source.url ? other.url === source.url : other.label === source.label && !other.url) === index),
    phone_numbers: normalizePhoneNumbers(raw.phone_numbers),
    emails: normalizeOutreachEmails(raw.emails),
    ...(roles ? { roles } : {}),
    role: firstRoleAlias(raw) || options.defaultRole,
    owner_verified: typeof raw.owner_verified === "boolean" ? raw.owner_verified : undefined,
    role_verified: typeof raw.role_verified === "boolean" ? raw.role_verified : undefined,
    role_scope: compactString(raw.role_scope) || null,
    notes: compactString(raw.notes) || null,
    source_quote: compactString(raw.source_quote) || null,
    address: compactString(raw.address) || undefined,
    phone,
    email,
    phone_type: compactString(raw.phone_type) || null,
    carrier: compactString(raw.carrier) || null,
    carrier_type: compactString(raw.carrier_type) || null,
    sources: normalizeSourceList(raw.sources, inferredSource),
    confidence: typeof raw.confidence === "number" ? raw.confidence : undefined,
    retrieved_at: compactString(raw.retrieved_at) || compactString(raw.pdl_lookup_at) || null,
    verification_grade:
      raw.verification_grade === "A" ||
      raw.verification_grade === "B" ||
      raw.verification_grade === "C" ||
      raw.verification_grade === "D" ||
      raw.verification_grade === "F"
        ? raw.verification_grade
        : null,
    provider_agreement:
      raw.provider_agreement === "unanimous" ||
      raw.provider_agreement === "partial" ||
      raw.provider_agreement === "conflicting" ||
      raw.provider_agreement === "single_source"
        ? raw.provider_agreement
        : undefined,
    contact_sources: contactSources.length ? contactSources : undefined,
    source_url: compactString(raw.source_url) || null,
    source_title: compactString(raw.source_title) || null,
    source_type: compactString(raw.source_type) || null,
    location_scope: compactString(raw.location_scope) || null,
    verification_status: compactString(raw.verification_status) || null,
    contact_name_quality:
      isOrganization
        ? "organization"
        : issue && !hasOfficialRole && !sourcedFounderGivenName
          ? "unknown_person"
          : "person",
    ...(isOrganization ? { entity_type: "organization" as const } : {}),
    raw_name: (issue || /\s{2,}/.test(uncollapsedRawName)) && uncollapsedRawName
      ? uncollapsedRawName
      : null,
    normalization_warnings: warnings,
    contact_normalized_at: normalizedAt,
    contact_updated_at: compactString(raw.contact_updated_at) || normalizedAt,
    contact_type: compactString(raw.contact_type) || null,
    is_outreach_contact: raw.is_outreach_contact !== false,
    ...contactRoleFields(raw),
    ...(readContactMatchProvenance(raw.contact_match)
      ? { contact_match: readContactMatchProvenance(raw.contact_match) }
      : {}),
    ...(readUnverifiedPossibleMatch(raw.unverified_possible_match)
      ? { unverified_possible_match: readUnverifiedPossibleMatch(raw.unverified_possible_match) }
      : {}),
  };
}

/** True only for contacts explicitly classified as an organization.
 * Entity warnings are retained for existing normalized records created before
 * `entity_type` was persisted. */
export function isOrganizationContact(contact: {
  contact_name_quality?: ContactNameQuality | string;
  entity_type?: "organization" | "person" | string;
  normalization_warnings?: readonly string[];
}): boolean {
  return contact.entity_type === "organization" ||
    contact.contact_name_quality === "organization" ||
    contact.normalization_warnings?.includes("entity_name") === true;
}

export function normalizePersonContactCandidates(
  rawValue: unknown,
  options: NormalizePersonContactOptions = {}
): NormalizedPersonContact[] {
  const raw = asRecord(rawValue);

  if (!raw) return [];
  const rawName = readRawName(raw);
  const splitNames = splitHumanNameList(rawName);

  if (!splitNames) {
    const contact = normalizePersonContact(raw, options);

    return contact ? [contact] : [];
  }

  return splitNames
    .map((name) =>
      normalizePersonContact(
        {
          ...raw,
          name,
          raw_name: rawName,
          source_name: rawName,
        },
        options
      )
    )
    .filter((contact): contact is NormalizedPersonContact => Boolean(contact));
}

function contactKey(contact: NormalizedPersonContact): string {
  const normalizedName = contact.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  if (normalizedName !== UNKNOWN_PERSON_NAME.toLowerCase()) {
    return `${isOrganizationContact(contact) ? "organization" : "person"}:${normalizedName}`;
  }

  const phone = contact.phone?.replace(/\D/g, "");

  if (phone) return `unknown-phone:${phone}`;
  const email = contact.email?.toLowerCase().trim();

  if (email) return `unknown-email:${email}`;

  return `unknown:${contact.raw_name || contact.contact_sources?.join(",") || "contact"}`;
}

function preferValue<T>(current: T | null | undefined, candidate: T | null | undefined): T | null | undefined {
  return candidate ?? current;
}

function mergeContact(
  current: NormalizedPersonContact,
  candidate: NormalizedPersonContact
): NormalizedPersonContact {
  const sources = normalizeSourceList(current.sources, candidate.sources);
  const contactSources = normalizeSourceList(current.contact_sources, candidate.contact_sources);
  const currentWarnings = current.normalization_warnings || [];
  const candidateWarnings = candidate.normalization_warnings || [];
  const warnings = normalizeSourceList(currentWarnings, candidateWarnings) as ContactNormalizationIssue[];
  const candidateHasDirect = hasDirectContact(candidate);
  const currentHasDirect = hasDirectContact(current);

  const isOrganization =
    current.entity_type === "organization" ||
    candidate.entity_type === "organization" ||
    current.contact_name_quality === "organization" ||
    candidate.contact_name_quality === "organization" ||
    currentWarnings.includes("entity_name") ||
    candidateWarnings.includes("entity_name");

  return {
    ...current,
    ...((candidate.retrieved_at && !current.retrieved_at) || (candidateHasDirect && !currentHasDirect)
      ? candidate
      : {}),
    phone: preferValue(current.phone, candidate.phone) ?? null,
    email: preferValue(current.email, candidate.email) ?? null,
    phone_type: preferValue(current.phone_type, candidate.phone_type) ?? null,
    carrier: preferValue(current.carrier, candidate.carrier) ?? null,
    carrier_type: preferValue(current.carrier_type, candidate.carrier_type) ?? null,
    sources,
    // Conflicting observations must not silently promote an unverified role.
    owner_verified: current.owner_verified === false || candidate.owner_verified === false ? false : current.owner_verified ?? candidate.owner_verified,
    role_verified: current.role_verified === false || candidate.role_verified === false ? false : current.role_verified ?? candidate.role_verified,
    role_scope: normalizeSourceList(current.role_scope, candidate.role_scope).join("; ") || null,
    location_scope: current.location_scope === "other_location" || candidate.location_scope === "other_location" ? "other_location" : normalizeSourceList(current.location_scope, candidate.location_scope).join("; ") || null,
    notes: normalizeSourceList(current.notes, candidate.notes).join("; ") || null,
    source_quote: normalizeSourceList(current.source_quote, candidate.source_quote).join("; ") || null,
    role_evidence: [...(current.role_evidence || []), ...(candidate.role_evidence || [])].filter((claim, index, all) => all.findIndex(other => JSON.stringify(other) === JSON.stringify(claim)) === index),
    attribution_sources: [...(current.attribution_sources || []), ...(candidate.attribution_sources || [])].filter((source,index,all) => all.findIndex(other => other.url === source.url && other.label === source.label) === index),
    phone_numbers: normalizePhoneNumbers([...(current.phone_numbers || []), ...(candidate.phone_numbers || [])]),
    emails: normalizeOutreachEmails([...(current.emails || []), ...(candidate.emails || [])]),
    contact_sources: contactSources,
    roles: normalizeRoles([...(current.roles || []), ...(candidate.roles || [])], current.role),
    confidence:
      typeof candidate.confidence === "number" &&
      (typeof current.confidence !== "number" || candidate.confidence > current.confidence)
        ? candidate.confidence
        : current.confidence,
    retrieved_at: candidate.retrieved_at || current.retrieved_at || null,
    verification_grade: candidate.verification_grade || current.verification_grade || null,
    provider_agreement: candidate.provider_agreement || current.provider_agreement,
    source_url: preferValue(current.source_url, candidate.source_url) ?? null,
    source_title: preferValue(current.source_title, candidate.source_title) ?? null,
    source_type: preferValue(current.source_type, candidate.source_type) ?? null,
    verification_status:
      preferValue(current.verification_status, candidate.verification_status) ?? null,
    contact_name_quality: isOrganization
      ? "organization"
      : candidate.contact_name_quality || current.contact_name_quality,
    ...(isOrganization ? { entity_type: "organization" as const } : {}),
    raw_name: current.raw_name || candidate.raw_name || null,
    normalization_warnings: warnings.length ? warnings : undefined,
    contact_updated_at: candidate.contact_updated_at || current.contact_updated_at,
    ...(current.role_class ? contactRoleFields(current as unknown as Record<string, unknown>) : contactRoleFields(candidate as unknown as Record<string, unknown>)),
  };
}

export function mergePersonContacts(
  contacts: Array<NormalizedPersonContact | null | undefined>
): NormalizedPersonContact[] {
  const merged = new Map<string, NormalizedPersonContact>();

  for (const contact of contacts) {
    if (!contact) continue;
    const key = contactKey(contact);
    const existing = merged.get(key);
    merged.set(key, existing ? mergeContact(existing, contact) : contact);
  }

  return Array.from(merged.values());
}

/**
 * People the backend held from outreach (`is_outreach_contact=false`): the
 * architect who filed the plans, the landlord on the permit, the agent
 * service, the prior tenant. They are not ways to reach the owner, but a rep
 * still needs to see who they are and why they are not the owner, so they are
 * returned separately instead of vanishing. Never merged into the outreach list.
 */
export function collectHeldPersonContacts(restaurant: { people?: unknown }): NormalizedPersonContact[] {
  const outreach = new Set<string>();
  const held: NormalizedPersonContact[] = [];

  for (const raw of safeJsonArray(restaurant.people)) {
    const contacts = normalizePersonContactCandidates(raw, { source: "people" });

    if (raw.is_outreach_contact !== false) {
      for (const contact of contacts) outreach.add(contactKey(contact));
      continue;
    }

    held.push(...contacts.map(contact => ({ ...contact, is_outreach_contact: false })));
  }

  // An identity that is also stored as an outreach entry is shown there only.
  return mergePersonContacts(held.filter(contact => !outreach.has(contactKey(contact))))
    .map(contact => ({ ...contact, is_outreach_contact: false }));
}

/** A number the lead's phone list rejects does not come back on a person. */
function withoutRejectedPhones(contact: NormalizedPersonContact, rejected: Set<string>): NormalizedPersonContact {
  const isKept = (number: string | null | undefined): boolean => !number || !rejected.has(nationalDigits(number) ?? "");

  return {
    ...contact,
    phone: isKept(contact.phone) ? contact.phone : null,
    phone_numbers: contact.phone_numbers?.filter((phone) => isKept(phone.number)),
  };
}

export function collectNormalizedPersonContacts(restaurant: {
  people?: unknown;
  /** Already-normalized held people (detail API); keeps them from re-entering via a channel's person_name. */
  held_people?: unknown;
  emails?: unknown;
  phone_numbers?: unknown;
  evidence?: unknown;
}): NormalizedPersonContact[] {
  const seeds: ContactSeed[] = [];
  const heldIdentities = new Set<string>();

  for (const raw of safeJsonArray(restaurant.held_people)) {
    for (const contact of normalizePersonContactCandidates(raw, { source: "people" })) {
      heldIdentities.add(contactKey(contact));
    }
  }

  for (const raw of safeJsonArray(restaurant.people)) {
    if (raw.is_outreach_contact === false) {
      for (const contact of normalizePersonContactCandidates(raw, { source: "people" })) {
        heldIdentities.add(contactKey(contact));
      }

      continue;
    }

    seeds.push({ raw, source: "people" });
  }

  for (const raw of normalizeOutreachEmails(restaurant.emails)) {
    const personName = compactString(raw.person_name);

    if (!personName) continue;
    seeds.push({
      raw: {
        ...raw,
        role_evidence: Array.isArray(raw.role_evidence) ? raw.role_evidence : [],
        name: personName,
        email: raw.address,
      },
      source: compactString(raw.source) || "emails",
    });
  }

  for (const raw of safeJsonArray(restaurant.phone_numbers)) {
    // A phone entry that may not be shown does not name a contact either.
    if (normalizePhoneNumbers([raw]).length === 0) continue;

    const personName =
      compactString(raw.person_name) ||
      compactString(raw.name) ||
      compactString(raw.full_name);

    if (!personName) continue;
    seeds.push({
      raw: {
        ...raw,
        role_evidence: Array.isArray(raw.role_evidence) ? raw.role_evidence : [],
        name: personName,
        phone: raw.phone ?? raw.phone_number ?? raw.number,
      },
      source: compactString(raw.source) || "phone_numbers",
    });
  }

  const evidence = safeJsonRecord(restaurant.evidence);

  for (const raw of safeJsonArray(evidence?.abc_key_people)) {
    seeds.push({ raw, source: "abc_key_people" });
  }

  const rejectedPhones = rejectedPhoneDigits(restaurant.phone_numbers);

  const contacts = mergePersonContacts(
    seeds.flatMap((seed) =>
      normalizePersonContactCandidates(seed.raw, {
        defaultRole: seed.defaultRole,
        source: seed.source,
      }).filter((contact) => contact.is_outreach_contact !== false && !heldIdentities.has(contactKey(contact)))
    )
  );

  return contacts.map((contact) => withoutRejectedPhones(contact, rejectedPhones));
}
