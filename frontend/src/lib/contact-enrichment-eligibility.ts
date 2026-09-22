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
