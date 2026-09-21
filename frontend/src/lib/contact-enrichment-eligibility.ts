import { isOrganizationContact } from "@/lib/person-contacts";

export type ContactEnrichmentEligibility =
  | { allowed: true }
  | { allowed: false; code: "CONTACT_ENRICHMENT_ORGANIZATION" };

/**
 * Keeps an explicitly classified organization visible as a sourced contact,
 * while preventing it from being sent to a people-data provider.
 */
export function getContactEnrichmentEligibility(
  contact: Parameters<typeof isOrganizationContact>[0]
): ContactEnrichmentEligibility {
  return isOrganizationContact(contact)
    ? { allowed: false, code: "CONTACT_ENRICHMENT_ORGANIZATION" }
    : { allowed: true };
}

/** Lets callers keep paid quota/provider work behind the same guard. */
export async function runEligibleContactEnrichment<T>(
  contact: Parameters<typeof isOrganizationContact>[0],
  work: () => Promise<T>
): Promise<{ eligibility: ContactEnrichmentEligibility; value?: T }> {
  const eligibility = getContactEnrichmentEligibility(contact);
  if (!eligibility.allowed) return { eligibility };
  return { eligibility, value: await work() };
}
