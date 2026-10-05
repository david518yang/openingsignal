import { customerSourceUrl } from "@/lib/customer-source-links";
import { contactChannelLabel, contactRoleQualification, contactRolePresentation, plainContactSource, type ContactRoleContext } from "@/lib/contact-presentation";
import { attributeContacts, isHeldContact } from "@/lib/contact-attribution";
import { contactLineParts } from "@/lib/contact-type";
import { selectLeadPhone, selectedPhoneLabel, verifiedLeadWebsites } from "@/lib/lead-phone-selection";
import type { NormalizedPersonContact, PersonRoleEvidence } from "@/lib/person-contacts";
import { collectNormalizedPersonContacts, isOrganizationContact, UNKNOWN_PERSON_NAME } from "@/lib/person-contacts";

type Input = { owner_from_filing?: boolean; latest_official_filing_date?: string | null; people?: unknown; phone_numbers?: unknown; emails?: unknown; evidence?: unknown; verified_website_url?: string | null; verified_website_urls?: string[] | null };
export function isDecisionMakerRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  return !contactRolePresentation(roles).external && !/property|landlord|registered agent|contractor|architect|applicant|likely|inferred|possible|potential|unverified|suspected/i.test(text) && /\b(owner|operator|founder|proprietor|partner)\b/i.test(text);
}

/** A named founder or chef is useful, but does not prove local ownership. */
export function isOwnershipRole(roles: string[], context: ContactRoleContext = {}): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  const presentation = contactRolePresentation(roles, context);
  return !/property|landlord|representative|on behalf|agent for|service of process|authorized agent/i.test(text)
    && !presentation.external && !presentation.uncertain
    && !/\b(non[-\s]?owner|not (?:an? )?owner|former owner|ex[-\s]?owner|owner\s+(?:not\s+|un)confirmed|ownership\s+(?:not\s+|un)confirmed)\b/i.test(text)
    && (/\b(owner|co-owner|proprietor)\b/i.test(text)
      || (context.owner_verified === true && context.role_verified === true && /\b(?:co-)?founder\b/i.test(text)));
}

/** A filing source must open a record, not a bulk feed or an empty lookup. */
export function isFilingRecordLink(value: unknown): boolean {
  const href = customerSourceUrl(value);
  if (!href) return false;
  const url = new URL(href);
  // A mislabeled filing origin cannot turn a known news article into a filing.
  if (plainContactSource([{ url: href, label: "" }], []) === "Press") return false;
  let path: string;
  try { path = decodeURIComponent(url.pathname).replace(/\/+$/, ""); } catch { return false; }
  if (/\.(?:zip|csv|tsv|xlsx?|json|geojson|xml|gz)$/i.test(path)
    || /(?:^|[\/_-])(?:dailyexport|bulk|datasets?|exports?)(?:[\/_.-]|$)/i.test(path)
    || /\/api\/(?:views|resource)\//i.test(path)
    || /\/resource\/[a-z0-9]{4}-[a-z0-9]{4}(?:[/.]|$)/i.test(path)
    || ((/^data\./i.test(url.hostname) || /(?:^|\.)socrata\.com$/i.test(url.hostname))
      && /\/[a-z0-9]{4}-[a-z0-9]{4}$/i.test(path)) // Socrata dataset landing page
    || ["format", "$format", "output"].some(key => /^(?:csv|tsv|xlsx?|zip|json|geojson|xml)$/i.test(url.searchParams.get(key) ?? ""))) return false;
  // A linked filing PDF can be a meeting packet containing this record.
  if (/\.pdf$/i.test(path)) return true;
  const hasRecordId = Array.from(url.searchParams).some(([key, value]) =>
    /^(?:(?:record|license|licence|permit|entity|business|filing|document|control|case)(?:_?(?:id|number|no))?|capid[123]?|id)$/i.test(key)
    && /^[a-z0-9][a-z0-9._-]*$/i.test(value) && /[0-9]/.test(value));
  const hasRecordRoute = /\/(?:permit|license|record|entity|business|filing|case)\/[^/?#]+/i.test(url.hash);
  if (!path || /\/(?:search(?:\/(?:business|licenses?|permits?))?|lookup|portal|citizenaccess|selfservice|home|index|default)(?:\.(?:aspx?|html?))?$/i.test(path)) {
    return hasRecordId || hasRecordRoute;
  }
  return true;
}

export function hasSupportedRoleSource(claim: PersonRoleEvidence, context: ContactRoleContext = {}): boolean {
  if (/rejected|revoked|held|unverified|conflict|candidate|superseded/i.test(claim.status)) return false;
  return claim.sources.some(source => {
    if (claim.source_kind === "filing") return isFilingRecordLink(source.url);
    try {
      const url = new URL(source.url || "");
      const reviewedOperatorHomepage = context.owner_verified === true && context.role_verified === true
        && (!claim.status || claim.status === "supported") && /(?:operator|official|business) website/i.test(source.label || "");
      return /https?:/.test(url.protocol) && (url.pathname !== "/" || Boolean(url.search) || url.hash.length > 2 || reviewedOperatorHomepage);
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

const REVIEW_STATUS = /rejected|revoked|held|unverified|conflict|candidate|superseded/i;

/**
 * Any one role names an owner. Checked role by role because a filer is often
 * both ("Owner", "Agent for service"), and the joined text reads as an agent.
 */
const namesOwner = (roles: string[], context: ContactRoleContext = {}) => roles.some(role => isOwnershipRole([role], context));

/** Where an owner's role came from, in plain words. A filing without a record link still names the filing. */
function ownerSource(person: NormalizedPersonContact, websites: string[]): string | null {
  const claims = (person.role_evidence || []).filter(c => namesOwner(c.roles, person) && !REVIEW_STATUS.test(c.status));
  const claim = claims.find(claim => hasSupportedRoleSource(claim, person)) ?? claims[0];
  const origins = [...(person.contact_sources || []), ...(person.sources || []), person.source_type || ""].filter(Boolean);
  const source = plainContactSource(claim?.sources || [], origins, websites);
  if (claim?.source_kind === "filing" && (!source || source === "Public web" || source === "Public record")) return "Business filing";
  // A search lane found the role; its linked page supplied the evidence.
  // Preserve specific filing/site/source categories, and name only the recorded
  // host for generic web citations. A host never establishes a role by itself.
  if ((source === "Web search" || source === "Public web") && claim && hasSupportedRoleSource(claim, person)) {
    const href = claim.sources.map(citation =>
      hasSupportedRoleSource({ ...claim, sources: [citation] }, person) ? customerSourceUrl(citation.url) : null
    ).find(Boolean);
    if (href) return new URL(href).hostname.replace(/^www\./, "");
  }
  return source;
}

const WEB_RESEARCH = /agentic|web[ _]?research|web[ _]?search|serper|gemini|contact[ _]?enrichment|web[ _]?presence/i;

/** An owner claim that only web research made. It needs a linked source to count. */
function isWebOnlyOwnerClaim(person: NormalizedPersonContact): boolean {
  if ((person.role_evidence || []).some(claim => claim.source_kind === "filing")) return false;
  const origins = [...(person.contact_sources || []), ...(person.sources || []), person.source_type || ""].filter(Boolean);
  return (person.role_evidence || []).some(claim => claim.source_kind === "web")
    || (origins.length > 0 && origins.every(origin => WEB_RESEARCH.test(origin)));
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
  const qualifiedRole = (p: NormalizedPersonContact) => contactRoleQualification([...(p.roles || []), p.role || ""], p).qualified;
  const owners = supportedPeople.filter(p => !qualifiedRole(p) && p.location_scope !== "other_location"
    && !REVIEW_STATUS.test(p.verification_status || "")
    && (p.role_evidence || []).some(claim =>
    isOwnershipRole(claim.roles, p) && hasSupportedRoleSource(claim, p)));
  // Named as owner by a record, but without a linked record URL (a filing row
  // with no detail page). The owner is known; the link is not. A web-only
  // owner claim still needs its link.
  const listedOwners = supportedPeople.filter(p => !qualifiedRole(p) && !owners.includes(p)
    && p.location_scope !== "other_location"
    && !isWebOnlyOwnerClaim(p)
    && !REVIEW_STATUS.test(p.verification_status || "")
    && (namesOwner([...(p.roles || []), p.role || ""], p)
      || (p.role_evidence || []).some(claim => namesOwner(claim.roles, p) && !REVIEW_STATUS.test(claim.status))));
  const organizations = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && isOrganizationContact(p) && isDecisionMakerRole([...(p.roles || []), p.role || ""]));
  const isFilingOwner = (p: NormalizedPersonContact) => (p.role_evidence || []).some(claim =>
    claim.source_kind === "filing" && isOwnershipRole(claim.roles) && hasSupportedRoleSource(claim));
  const derivedOwnerFromFiling = owners.some(isFilingOwner);
  const ownerFromFiling = input.owner_from_filing === false ? false : derivedOwnerFromFiling;
  // The status line names a filing owner first, then any other identified owner.
  const leadOwner = owners.find(isFilingOwner) ?? owners[0];
  const listedOwner = listedOwners[0];
  const filingContact = supportedPeople.some(p => p.location_scope !== "other_location"
    && !REVIEW_STATUS.test(p.verification_status || "")
    && (p.role_evidence || []).some(claim =>
    claim.source_kind === "filing" && hasSupportedRoleSource(claim)));
  const channels = attributeContacts(input);
  const businessOnly = channels.length > 0 && channels.every(c => c.names.length === 0 && c.roles.length > 0 && c.roles.every(r => /^(business|business contact|business phone|business email|restaurant|general business)$/i.test(r.replace(/_/g, " "))));
  // Held channels stay visible in the detail panel but are not outreach contacts.
  const usableChannels = channels.filter(c => !isHeldContact(c));
  const personHasChannel = (p: NormalizedPersonContact) => Boolean(p.phone || p.email || p.phone_numbers?.length || p.emails?.length);
  const hasDirect = usableChannels.length > 0 || people.some(personHasChannel);
  // Use the same recipient classification as each contact row. An unknown
  // recipient or a licensee number is not automatically the business line.
  const channelTypes = usableChannels.map(channel => contactLineParts({
    ...channel, ownerNames: [...owners, ...listedOwners].map(person => person.name),
    website: verifiedLeadWebsites(input),
  }).type);
  const hasOperatorChannel = channelTypes.some(type => type === "Business" || type === "Brand/HQ line");
  const hasUnconfirmedChannel = channelTypes.some(type => type === null || type === "Unverified" || type === "Other location");
  const hasFilingChannel = channelTypes.some(type => type === "Licensee" || type === "Filing contact" || type === "Permit holder contact");
  const namedRoles = people.filter(p => p.name !== UNKNOWN_PERSON_NAME
    && !isOrganizationContact(p)
    && !/\b(to be determined|tbd|unknown|not available|unassigned)\b/i.test(p.name))
    .map(p => contactRolePresentation([...(p.roles || []), p.role || ""], p));
  const namedRole = namedRoles.find(role => role.label && !role.external && !role.uncertain);
  const namedInternalContact = people.some(p => p.name !== UNKNOWN_PERSON_NAME
    && !isOrganizationContact(p)
    && !/\b(to be determined|tbd|unknown|not available|unassigned)\b/i.test(p.name)
    && hasTraceablePersonSource(p)
    && (() => {
      const role = contactRolePresentation([...(p.roles || []), p.role || ""], p);
      return role.label && !role.external && !role.uncertain;
    })());
  const externalRoleLabel = [...namedRoles, ...channels.map(channel => contactRolePresentation(channel.roles))]
    .find(role => role.external && role.label)?.label;
  const externalOnly = (channels.length > 0 || namedRoles.length > 0)
    && channels.every(c => contactRolePresentation(c.roles).external)
    && namedRoles.every(role => role.external);
  // Label the phone the list card actually shows; any other channel keeps its own provenance.
  const selectedLabel = selectedPhoneLabel(selectLeadPhone(input, people));
  const channelLabel = selectedLabel ?? (channels.length ? contactChannelLabel(channels[0].kind, channels[0].sources, input.verified_website_url) : "Contact details available");
  return { hasContact: supportedPeople.length > 0 || organizations.length > 0 || hasDirect, hasPhoneEmail: hasDirect, filingContact, ownerIdentified: owners.length > 0 || ownerFromFiling, ownerFromFiling,
    owner: leadOwner ? { name: leadOwner.name, source: ownerSource(leadOwner, verifiedLeadWebsites(input)), linked: true, recordLink: true, brandScope: contactRoleQualification([...(leadOwner.roles || []), leadOwner.role || ""], leadOwner).brandScope }
      : listedOwner ? { name: listedOwner.name, source: ownerSource(listedOwner, verifiedLeadWebsites(input)), linked: false, brandScope: contactRoleQualification([...(listedOwner.roles || []), listedOwner.role || ""], listedOwner).brandScope,
        recordLink: Boolean(listedOwner.source_url || listedOwner.attribution_sources?.some(source => source.url)
          || listedOwner.role_evidence?.some(claim => claim.sources.some(source => source.url))) } : null,
    ownerNames: [...owners, ...listedOwners].map(p => p.name),
    filingOnRecord: hasFilingOnRecord(input, people),
    hasOperatorChannel, hasUnconfirmedChannel, hasFilingChannel,
    label: ownerFromFiling ? "Owner identified · filing" : owners.length ? "Owner identified"
      : supportedPeople.some(p => !qualifiedRole(p) && isOwnershipRole([...(p.roles || []), p.role || ""])) ? "Owner listed · source needed"
      : organizations.length ? "Operator organization identified"
      : namedInternalContact ? "Named contact identified" : namedRole ? `${namedRole.label} identified` : externalOnly ? (externalRoleLabel || "Contact available")
      : businessOnly ? "Business contact only" : hasDirect ? channelLabel
      : people.length ? "Named contact · no phone/email" : "No direct contact yet",
    tone: owners.length ? "text-emerald-700" : externalOnly ? "text-amber-800" : hasDirect ? "text-sky-700" : "text-gray-500" };
}

/**
 * The one lead-level line under the Contacts header: the owner and where that
 * came from, or else how the lead can be reached, prefixed with a note when a
 * filing exists but names no owner.
 */
export function leadContactStatus(quality: ReturnType<typeof contactQuality>): { text: string; tone: string } {
  if (quality.owner) {
    const { name, source, linked, recordLink, brandScope } = quality.owner;
    const where = source ? `Source: ${source}${recordLink ? "" : " (no record link)"}` : "Source not recorded";
    return { text: `${brandScope ? (linked ? "Brand owner identified" : "Brand owner listed") : (linked ? "Owner identified" : "Owner listed")}: ${name} · ${where}`, tone: "text-emerald-700" };
  }
  if (quality.label === "Named contact identified") {
    return { text: quality.label, tone: "text-sky-700" };
  }
  const reach = quality.hasOperatorChannel ? "Business contact only"
    : quality.hasUnconfirmedChannel ? "Contact type not confirmed"
    : quality.hasFilingChannel ? "Filing contact only"
    : quality.hasPhoneEmail ? "Project contact only" : "No direct contact yet";
  return {
    text: quality.filingOnRecord ? `Owner not found in filing yet · ${reach}` : reach,
    tone: quality.hasPhoneEmail ? "text-amber-800" : "text-gray-600",
  };
}

export const CONTACT_FILTERS = [
  { key: "hasContact", label: "Has contact", hint: "A named contact or phone/email from any source. Includes filing and project contacts." },
  { key: "hasPhoneEmail", label: "Has phone/email", hint: "A recorded business or person contact channel. Does not promise a direct owner number." },
  { key: "ownerIdentified", label: "Owner identified", hint: "An explicit ownership role with a linked source record, from filings or the web." },
  { key: "ownerFromFiling", label: "Owner identified in filing", hint: "An explicit ownership role linked to an official filing. Does not require phone/email." },
  { key: "filingContact", label: "Named contact in filing", hint: "A person linked to an official filing, including agents, members and applicants. Does not imply ownership." },
] as const;
export type ContactFilter = typeof CONTACT_FILTERS[number]["key"];
export function matchesContactFilter(input: Input, filter: ContactFilter | ""): boolean {
  return !filter || contactQuality(input)[filter];
}
