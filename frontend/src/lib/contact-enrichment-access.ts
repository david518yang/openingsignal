import type { ContactEnrichmentResult } from "@/lib/api";
import type { UnverifiedPossibleMatch } from "@/lib/people-search-match";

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
    has_direct_contact: Boolean(result.has_direct_contact ?? hasDirectContactValue(result)),
  };
}
