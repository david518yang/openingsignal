import { isOrganizationContact } from "@/lib/person-contacts";
import { getContactEnrichmentEligibility } from "@/lib/contact-enrichment-eligibility";

export interface ContactCardPresentation {
  isOrganization: boolean;
  sourceLabel: "Organization source:" | "Person source:";
  mayEnrich: boolean;
}

/** Presentation rules shared by contact cards and their enrichment control. */
export function getContactCardPresentation(
  contact: Parameters<typeof getContactEnrichmentEligibility>[0] & { is_outreach_contact?: boolean },
): ContactCardPresentation {
  const isOrganization = isOrganizationContact(contact);

  return {
    isOrganization,
    sourceLabel: isOrganization ? "Organization source:" : "Person source:",
    // Same rule the enrich API enforces: no organizations, held people or clear non-owners.
    mayEnrich: contact.is_outreach_contact !== false && getContactEnrichmentEligibility(contact).allowed,
  };
}
