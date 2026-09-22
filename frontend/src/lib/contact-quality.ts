import { contactChannelLabel, contactRolePresentation } from "@/lib/contact-presentation";
import { attributeContacts } from "@/lib/contact-attribution";
import { collectNormalizedPersonContacts, isOrganizationContact, safeJsonArray, UNKNOWN_PERSON_NAME } from "@/lib/person-contacts";

type Input = { owner_from_filing?: boolean; people?: unknown; phone_numbers?: unknown; emails?: unknown; verified_website_url?: string | null };
const official = /(^|[^a-z])(business[ _-]?license|abc|fbn|sos|secretary of state|liquor[ _-]?license|filing|dbpr|comptroller)([^a-z]|$)/i;
export function isDecisionMakerRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  return !contactRolePresentation(roles).external && !/property|landlord|registered agent|contractor|architect|applicant|likely|inferred|possible|potential|unverified|suspected/i.test(text) && /\b(owner|operator|founder|proprietor|partner)\b/i.test(text);
}

/** A named founder or chef is useful, but does not prove local ownership. */
export function isOwnershipRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  const presentation = contactRolePresentation(roles);
  return !presentation.external && !presentation.uncertain
    && !/\b(non[-\s]?owner|not (?:an? )?owner|former owner|ex[-\s]?owner|owner\s+(?:not\s+|un)confirmed|ownership\s+(?:not\s+|un)confirmed)\b/i.test(text)
    && /\b(owner|co-owner|proprietor)\b/i.test(text);
}

function hasTraceablePersonSource(person: { attribution_sources?: unknown[]; source_url?: unknown; sources?: unknown[]; contact_sources?: unknown[] }) {
  return Boolean(
    person.attribution_sources?.length || person.source_url
    || person.sources?.length || person.contact_sources?.length,
  );
}
export function contactQuality(input: Input) {
  const people = collectNormalizedPersonContacts(input);
  const owners = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && !isOrganizationContact(p) && isOwnershipRole([...(p.roles || []), p.role || ""]));
  const organizations = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && isOrganizationContact(p) && isDecisionMakerRole([...(p.roles || []), p.role || ""]));
  // Require named decision-maker evidence, never a filing attached elsewhere on the lead.
  const derivedOwnerFromFiling = safeJsonArray(input.people).some(raw => {
    const p = collectNormalizedPersonContacts({people:[raw]})[0];
    if (!p || p.name === UNKNOWN_PERSON_NAME || isOrganizationContact(p) || !isOwnershipRole([...(p.roles || []),p.role || ""])) return false;
    return official.test([...(p.sources || []), ...(p.contact_sources || []), p.source_type || "", ...(p.attribution_sources || []).map(s => s.label)].join(" "));
  });
  // A stored true is only a hint. It cannot outlive the supported current person.
  const ownerFromFiling = input.owner_from_filing === false ? false : derivedOwnerFromFiling;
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
  const channelLabel = channels.length ? contactChannelLabel(channels[0].kind, channels[0].sources, input.verified_website_url) : "Contact details available";
  return { ownerIdentified: owners.length > 0 || ownerFromFiling, ownerFromFiling,
    label: ownerFromFiling ? "Owner identified · filing" : owners.length ? "Owner identified"
      : organizations.length ? "Operator organization identified"
      : namedInternalContact ? "Named contact identified" : namedRole ? `${namedRole.label} identified` : externalOnly ? "Project or filing contact"
      : businessOnly ? "Business contact only" : hasDirect ? channelLabel
      : people.length ? "Named contact · no phone/email" : "No direct contact yet",
    tone: owners.length ? "text-emerald-700" : externalOnly ? "text-amber-800" : hasDirect ? "text-sky-700" : "text-gray-500" };

}
