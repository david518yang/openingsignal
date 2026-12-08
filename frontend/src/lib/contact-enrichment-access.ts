import type { ContactEnrichmentResult } from "@/lib/api";
import type { PeopleSearchMatchBasis, UnverifiedPossibleMatch } from "@/lib/people-search-match";

export interface UserContactEnrichment {
  person_name: string;
  phone?: string | null;
  email?: string | null;
  phone_type?: string | null;
  carrier?: string | null;
  carrier_type?: string | null;
  sources?: unknown;
  confidence?: number | string | null;
  retrieved_at?: string | null;
  verification_grade?: "A" | "B" | "C" | "D" | "F" | null;
  provider_agreement?: "unanimous" | "partial" | "conflicting" | "single_source" | null;
  has_direct_contact?: boolean | null;
  match_status?: "verified" | "unverified_possible_match" | null;
  /** Stored people-search hit that did not match the lead; shown labelled. */
  unverified_possible_match?: UnverifiedPossibleMatch | null;
  /** Every phone the verified people-search hit returned, best first. */
  phones?: SavedContactPhone[];
  /** Every email the verified people-search hit returned. */
  emails?: string[];
}

/** One phone a paid people-search returned for a person. */
export interface SavedContactPhone {
  number: string;
  type: string | null;
  carrier: string | null;
  carrier_type: string | null;
  /** Last date the provider saw the number with this person, YYYY-MM-DD. */
  last_seen: string | null;
  /** Last seen more than 3 years ago. */
  stale: boolean;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function readSavedPhones(value: unknown): SavedContactPhone[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const number = textOrNull(row.number);

    if (!number) return [];

    return [{
      number,
      type: textOrNull(row.type),
      carrier: textOrNull(row.carrier),
      carrier_type: textOrNull(row.carrier_type),
      last_seen: textOrNull(row.last_seen),
      stale: row.stale === true,
    }];
  });
}

export function readSavedEmails(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.map(textOrNull).filter((email): email is string => Boolean(email));
}

/** Most phones the card lists from one lookup. One lookup can return 20+. */
export const MAX_SAVED_CARD_PHONES = 3;

/**
 * The extra phones and emails of an unlocked lookup, in the shape the contact
 * card lists under a person. Each carries the provider as its source. Phones
 * are stored best first; the card drops stale ones and keeps the first three.
 */
export function savedContactLists(row: { phones?: unknown; emails?: unknown; sources?: unknown }) {
  const source = normalizeEnrichmentSources(row.sources).includes("searchbug") ? "searchbug" : "provider_lookup";

  const freshPhones = readSavedPhones(row.phones).flatMap((phone) =>
    phone.stale ? [] : [{ number: phone.number, source }]
  );

  return {
    phone_numbers: freshPhones.slice(0, MAX_SAVED_CARD_PHONES),
    emails: readSavedEmails(row.emails).map((address) => ({ address, source })),
  };
}

export function normalizeEnrichmentName(value: string | null | undefined): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function enrichmentNamesLikelyMatch(
  candidateName: string | null | undefined,
  inputName: string | null | undefined
): boolean {
  const candidate = normalizeEnrichmentName(candidateName);
  const input = normalizeEnrichmentName(inputName);

  if (!candidate || !input) return false;

  if (candidate === input) return true;

  const minOverlapLength = 6;

  if (candidate.length >= minOverlapLength && input.length >= minOverlapLength) {
    if (candidate.includes(input) || input.includes(candidate)) return true;
  }

  const candidateTokens = candidate.split(" ").filter(Boolean);
  const inputTokens = input.split(" ").filter(Boolean);

  if (candidateTokens.length >= 2 && inputTokens.length >= 2) {
    const candidateFirst = candidateTokens[0];
    const candidateLast = candidateTokens[candidateTokens.length - 1];
    const inputFirst = inputTokens[0];
    const inputLast = inputTokens[inputTokens.length - 1];

    return (
      candidateLast === inputLast &&
      (candidateFirst === inputFirst ||
        candidateFirst[0] === inputFirst[0] ||
        inputFirst[0] === candidateFirst[0])
    );
  }

  return false;
}

export function normalizeEnrichmentSources(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

export function hasDirectContactValue(value: {
  phone?: string | null;
  email?: string | null;
}): boolean {
  return Boolean(value.phone?.trim() || value.email?.trim());
}

export function hasSavedDirectContact(row: UserContactEnrichment): boolean {
  return row.has_direct_contact === true || hasDirectContactValue(row);
}

export function contactEnrichmentFromResult(
  personName: string,
  result: ContactEnrichmentResult
): UserContactEnrichment {
  const isUnverifiedPossible =
    result.match_status === "unverified_possible_match" &&
    !result.has_direct_contact &&
    hasDirectContactValue(result);

  if (isUnverifiedPossible) {
    return {
      person_name: personName,
      phone: null,
      email: null,
      retrieved_at: result.retrieved_at,
      match_status: "unverified_possible_match",
      has_direct_contact: true,
      unverified_possible_match: {
        phone: result.phone ?? null,
        email: result.email ?? null,
        phone_type: result.phone_type ?? null,
        carrier: result.carrier ?? null,
        carrier_type: result.carrier_type ?? null,
        provider: result.match_provider ?? "searchbug",
        basis: (result.match_basis ?? []) as PeopleSearchMatchBasis[],
        reasons: result.match_reasons ?? [],
        candidate_count: 1,
        retrieved_at: result.retrieved_at ?? "",
      },
    };
  }

  return {
    person_name: personName,
    phone: result.phone,
    email: result.email,
    phone_type: result.phone_type,
    carrier: result.carrier,
    carrier_type: result.carrier_type,
    sources: result.sources,
    confidence: result.confidence,
    retrieved_at: result.retrieved_at,
    verification_grade: result.verification_grade ?? null,
    provider_agreement: result.provider_agreement ?? null,
    match_status: result.match_status ?? null,
    phones: readSavedPhones(result.phones),
    emails: readSavedEmails(result.emails),
    has_direct_contact: Boolean(result.has_direct_contact ?? hasDirectContactValue(result)),
  };
}

export function mergeUserContactEnrichment(
  current: Map<string, UserContactEnrichment>,
  personName: string,
  result: ContactEnrichmentResult
): Map<string, UserContactEnrichment> {
  const key = normalizeEnrichmentName(personName);

  if (!key) return current;

  const next = new Map(current);
  next.set(key, contactEnrichmentFromResult(personName, result));

  return next;
}
