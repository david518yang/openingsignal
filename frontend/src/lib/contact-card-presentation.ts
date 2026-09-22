import { isOrganizationContact } from "@/lib/person-contacts";

export interface ContactCardPresentation {
  isOrganization: boolean;
  sourceLabel: "Organization source:" | "Person source:";
  mayEnrich: boolean;
}

/** Presentation rules shared by contact cards and their enrichment control. */
export function getContactCardPresentation(contact: Parameters<typeof isOrganizationContact>[0]): ContactCardPresentation {
  const isOrganization = isOrganizationContact(contact);
  return {
    isOrganization,
    sourceLabel: isOrganization ? "Organization source:" : "Person source:",
    mayEnrich: !isOrganization,
  };
}
