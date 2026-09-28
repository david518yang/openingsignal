import { contactChannelLabel, contactRolePresentation, plainContactSource, type PlainContactSource } from "@/lib/contact-presentation";
import { attributeContacts } from "@/lib/contact-attribution";
import { selectLeadPhone, selectedPhoneLabel, verifiedLeadWebsites } from "@/lib/lead-phone-selection";
import type { NormalizedPersonContact, PersonRoleEvidence } from "@/lib/person-contacts";
import { collectNormalizedPersonContacts, isOrganizationContact, UNKNOWN_PERSON_NAME } from "@/lib/person-contacts";

type Input = { owner_from_filing?: boolean; latest_official_filing_date?: string | null; people?: unknown; phone_numbers?: unknown; emails?: unknown; evidence?: unknown; verified_website_url?: string | null; verified_website_urls?: string[] | null };
export function isDecisionMakerRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  return !contactRolePresentation(roles).external && !/property|landlord|registered agent|contractor|architect|applicant|likely|inferred|possible|potential|unverified|suspected/i.test(text) && /\b(owner|operator|founder|proprietor|partner)\b/i.test(text);
}

/** A named founder or chef is useful, but does not prove local ownership. */
export function isOwnershipRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  const presentation = contactRolePresentation(roles);
  return !/property|landlord|representative|on behalf|agent for|service of process|authorized agent/i.test(text)
    && !presentation.external && !presentation.uncertain
    && !/\b(non[-\s]?owner|not (?:an? )?owner|former owner|ex[-\s]?owner|owner\s+(?:not\s+|un)confirmed|ownership\s+(?:not\s+|un)confirmed)\b/i.test(text)
    && /\b(owner|co-owner|proprietor)\b/i.test(text);
}

export function hasSupportedRoleSource(claim: PersonRoleEvidence): boolean {
  if (/rejected|revoked|held|unverified|conflict|candidate|superseded/i.test(claim.status)) return false;
  return claim.sources.some(source => {
    try {
      const url = new URL(source.url || "");
      return /https?:/.test(url.protocol) && (url.pathname !== "/" || Boolean(url.search) || url.hash.length > 2);
    } catch { return false; }
  });
}

// Evidence from a government filing, license or permit: a record that could name the owner.
const FILING_EVIDENCE = /(^|_)(sos|abc|tabc|business_licen[cs]e|business_filings|fbn|sales_tax|comptroller|hdl|permits?|plan_check|health|accela|energov|hansen|filing|public_records)(_|:|$)/i;

function hasFilingOnRecord(input: Input, people: NormalizedPersonContact[]): boolean {
  if (input.latest_official_filing_date) return true;
  const evidence = input.evidence && typeof input.evidence === "object" && !Array.isArray(input.evidence) ? input.evidence : {};
  return Object.keys(evidence).some(key => FILING_EVIDENCE.test(key))
    || people.some(p => (p.role_evidence || []).some(claim => claim.source_kind === "filing"));
}

/** Where an identified owner's role came from, in plain words. */
function ownerSource(person: NormalizedPersonContact, websites: string[]): PlainContactSource {
  const claim = (person.role_evidence || []).find(c => isOwnershipRole(c.roles) && hasSupportedRoleSource(c));
  const origins = [...(person.contact_sources || []), ...(person.sources || []), person.source_type || ""].filter(Boolean);
  const source = plainContactSource(claim?.sources || [], origins, websites);
  if (claim?.source_kind === "filing" && (!source || source === "Public web" || source === "Public record")) return "Business filing";
  return source ?? "Public web";
}

function hasTraceablePersonSource(person: { attribution_sources?: unknown[]; source_url?: unknown; sources?: unknown[]; contact_sources?: unknown[] }) {
  return Boolean(
    person.attribution_sources?.length || person.source_url
    || person.sources?.length || person.contact_sources?.length,
  );
}
export function contactQuality(input: Input) {
  const people = collectNormalizedPersonContacts(input);
  const supportedPeople = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && !isOrganizationContact(p)
    && !/\b(to be determined|tbd|unknown|not available|unassigned)\b/i.test(p.name));
  const owners = supportedPeople.filter(p => p.location_scope !== "other_location"
    && !/rejected|revoked|held|unverified|conflict|candidate|superseded/i.test(p.verification_status || "")
    && (p.role_evidence || []).some(claim =>
    isOwnershipRole(claim.roles) && hasSupportedRoleSource(claim)));
  const organizations = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && isOrganizationContact(p) && isDecisionMakerRole([...(p.roles || []), p.role || ""]));
  const isFilingOwner = (p: NormalizedPersonContact) => (p.role_evidence || []).some(claim =>
    claim.source_kind === "filing" && isOwnershipRole(claim.roles) && hasSupportedRoleSource(claim));
  const derivedOwnerFromFiling = owners.some(isFilingOwner);
  const ownerFromFiling = input.owner_from_filing === false ? false : derivedOwnerFromFiling;
  // The status line names a filing owner first, then any other identified owner.
  const leadOwner = owners.find(isFilingOwner) ?? owners[0];
  const filingContact = supportedPeople.some(p => (p.role_evidence || []).some(claim =>
    claim.source_kind === "filing" && hasSupportedRoleSource(claim)));
  const channels = attributeContacts(input);
  const businessOnly = channels.length > 0 && channels.every(c => c.names.length === 0 && c.roles.length > 0 && c.roles.every(r => /^(business|business contact|business phone|business email|restaurant|general business)$/i.test(r.replace(/_/g, " "))));
  const hasDirect = channels.length > 0 || people.some(p => p.phone || p.email || p.phone_numbers?.length || p.emails?.length);
  const namedRoles = people.filter(p => p.name !== UNKNOWN_PERSON_NAME
    && !isOrganizationContact(p)
    && !/\b(to be determined|tbd|unknown|not available|unassigned)\b/i.test(p.name))
    .map(p => contactRolePresentation([...(p.roles || []), p.role || ""]));
  const namedRole = namedRoles.find(role => role.label && !role.external && !role.uncertain);
  const namedInternalContact = people.some(p => p.name !== UNKNOWN_PERSON_NAME
    && !isOrganizationContact(p)
    && !/\b(to be determined|tbd|unknown|not available|unassigned)\b/i.test(p.name)
    && hasTraceablePersonSource(p)
    && (() => {
      const role = contactRolePresentation([...(p.roles || []), p.role || ""]);
      return role.label && !role.external && !role.uncertain;
    })());
  const externalOnly = (channels.length > 0 || namedRoles.length > 0)
    && channels.every(c => contactRolePresentation(c.roles).external)
    && namedRoles.every(role => role.external);
  // Label the phone the list card actually shows; any other channel keeps its own provenance.
  const selectedLabel = selectedPhoneLabel(selectLeadPhone(input, people));
  const channelLabel = selectedLabel ?? (channels.length ? contactChannelLabel(channels[0].kind, channels[0].sources, input.verified_website_url) : "Contact details available");
  return { hasContact: supportedPeople.length > 0 || organizations.length > 0 || hasDirect, hasPhoneEmail: hasDirect, filingContact, ownerIdentified: owners.length > 0 || ownerFromFiling, ownerFromFiling,
    owner: leadOwner ? { name: leadOwner.name, source: ownerSource(leadOwner, verifiedLeadWebsites(input)) } : null,
    ownerNames: owners.map(p => p.name),
    filingOnRecord: hasFilingOnRecord(input, people),
    label: ownerFromFiling ? "Owner identified · filing" : owners.length ? "Owner identified"
      : supportedPeople.some(p => isOwnershipRole([...(p.roles || []), p.role || ""])) ? "Owner listed · source needed"
      : organizations.length ? "Operator organization identified"
      : namedInternalContact ? "Named contact identified" : namedRole ? `${namedRole.label} identified` : externalOnly ? "Project or filing contact"
      : businessOnly ? "Business contact only" : hasDirect ? channelLabel
      : people.length ? "Named contact · no phone/email" : "No direct contact yet" };

}

export type ContactTier = "owner" | "business" | "none";

/** The list card's three contact states. The detailed `label` stays available as a tooltip. */
export function contactTier(quality: { ownerIdentified: boolean; hasPhoneEmail: boolean }) {
  if (quality.ownerIdentified) return { tier: "owner" as ContactTier, label: "Owner identified", dot: "bg-emerald-500", text: "text-emerald-700" };
  if (quality.hasPhoneEmail) return { tier: "business" as ContactTier, label: "Business contact only", dot: "bg-amber-500", text: "text-amber-800" };
  return { tier: "none" as ContactTier, label: "No direct contact yet", dot: "bg-gray-400", text: "text-gray-500" };
}

/**
 * The lead-level lines under the Contacts header: who the owner is and where
 * that came from, or whether a filing exists without one, then how the lead
 * can be reached when no owner is known.
 */
export function leadContactStatus(quality: ReturnType<typeof contactQuality>): { owner: string | null; reach: string | null } {
  if (quality.owner) return { owner: `Owner identified: ${quality.owner.name} · Source: ${quality.owner.source}`, reach: null };
  return {
    owner: quality.filingOnRecord ? "Owner: not found in filing yet" : null,
    reach: contactTier(quality).label,
  };
}

export const CONTACT_FILTERS = [
  { key: "hasContact", label: "Has contact", hint: "A named contact or phone/email from any source. Includes filing and project contacts." },
  { key: "hasPhoneEmail", label: "Has phone/email", hint: "A recorded business or person contact channel. Does not promise a direct owner number." },
  { key: "ownerIdentified", label: "Owner identified", hint: "An explicit ownership role with a linked source record, from filings or the web." },
  { key: "ownerFromFiling", label: "Owner from filing", hint: "An explicit ownership role linked to an official filing. Does not require phone/email." },
  { key: "filingContact", label: "Named contact in filing", hint: "A person linked to an official filing, including agents, members and applicants. Does not imply ownership." },
] as const;
export type ContactFilter = typeof CONTACT_FILTERS[number]["key"];
export function matchesContactFilter(input: Input, filter: ContactFilter | ""): boolean {
  return !filter || contactQuality(input)[filter];
}
