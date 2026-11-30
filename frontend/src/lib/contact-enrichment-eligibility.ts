import { isOrganizationContact } from "@/lib/person-contacts";
import { contactRoleLabel, enrichDecisionForRole, type ContactRoleClass } from "@/lib/contact-roles";

export type ContactEnrichmentEligibility =
  | { allowed: true }
  | { allowed: false; code: "CONTACT_ENRICHMENT_ORGANIZATION" }
  | { allowed: false; code: "CONTACT_ENRICHMENT_NON_OWNER_ROLE"; roleClass: ContactRoleClass };

/**
 * Keeps an explicitly classified organization visible as a sourced contact,
 * while preventing it from being sent to a people-data provider. A person the
 * backend labelled a clear non-owner (architect, agent service, expediter,
 * landlord, prior tenant, filer, applicant, contractor, realtor) is not looked
 * up either: the paid people-search would return that person's phone, not the
 * owner's. Owners, operators, filing principals, press-named people and people
 * the backend could not place stay enrichable, as do rows the backend has not
 * labelled yet.
 */
export function getContactEnrichmentEligibility(
  contact: Parameters<typeof isOrganizationContact>[0] & { role_class?: unknown }
): ContactEnrichmentEligibility {
  if (isOrganizationContact(contact)) return { allowed: false, code: "CONTACT_ENRICHMENT_ORGANIZATION" };
  const decision = enrichDecisionForRole(contact);

  return decision.allowed
    ? { allowed: true }
    : { allowed: false, code: "CONTACT_ENRICHMENT_NON_OWNER_ROLE", roleClass: decision.roleClass };
}

export function contactEnrichmentRefusal(eligibility: Exclude<ContactEnrichmentEligibility, { allowed: true }>): string {
  return eligibility.code === "CONTACT_ENRICHMENT_ORGANIZATION"
    ? "Organization contacts cannot be enriched as people"
    : `${contactRoleLabel({ roleClass: eligibility.roleClass })} is not the owner; person enrichment is limited to owners`;
}
