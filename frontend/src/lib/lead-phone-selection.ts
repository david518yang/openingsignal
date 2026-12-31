import { attributeContacts, isHeldContact, type AttributedContact, type ContactSource } from "@/lib/contact-attribution";
import { contactChannelLabel, contactRolePresentation } from "@/lib/contact-presentation";
import { collectNormalizedPersonContacts, type NormalizedPersonContact } from "@/lib/person-contacts";
import type { ContactRoleClass } from "@/lib/contact-roles";
import { isTollFreePhone } from "@/lib/phone-gate";
import { normalizePhoneNumberText } from "@/lib/restaurant-contacts";
import { resolveVerifiedLeadWebsites } from "@/lib/web-presence-resolved";

/**
 * One source-backed phone selection shared by the list card, the list-card
 * contact summary and the detail panel, so the number a surface shows and the
 * label it puts on that number always describe the same channel.
 */
export type LeadPhoneInput = {
  phone_numbers?: unknown;
  emails?: unknown;
  people?: unknown;
  evidence?: unknown;
  /** Compact list API provenance (see list-website-provenance.ts). */
  verified_website_url?: string | null;
  verified_website_urls?: string[] | null;
};

export type LeadPhoneSelection = {
  phone: string | null;
  confidence: number | null;
  /** The lead channel the phone came from; null when it is a person's own number. */
  channel: AttributedContact | null;
  verifiedWebsites: string[];
};

/** Verified operator sites from hydrated evidence, plus the list API fields when evidence is absent. */
export function verifiedLeadWebsites(input: LeadPhoneInput): string[] {
  const urls = resolveVerifiedLeadWebsites(input);

  const listed = [
    ...(Array.isArray(input.verified_website_urls) ? input.verified_website_urls : []),
    input.verified_website_url,
  ];

  for (const url of listed) {
    if (typeof url === "string" && url && !urls.includes(url)) urls.push(url);
  }

  return urls;
}

function hostOf(url: string | null | undefined): string | null {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

export function isVerifiedWebsiteUrl(url: string | null | undefined, verifiedWebsites: string[]): boolean {
  const host = hostOf(url);

  return Boolean(host) && verifiedWebsites.some((verified) => hostOf(verified) === host);
}

function personConfidence(person: NormalizedPersonContact): number | null {
  const confidence = Number(person?.confidence);

  return Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : null;
}

const THIRD_PARTY_CLASSES: ReadonlySet<ContactRoleClass> = new Set<ContactRoleClass>([
  "registered_agent", "expediter", "architect", "contractor", "landlord", "realtor", "prior_tenant",
]);

const THIRD_PARTY_ROLE = /\b(?:architect|attorney|city|consultant|contractor|county|engineer|expedit\w*|landlord|lawyer|licensed professional|municipal|planner|prior tenant|property owner|registered agent|agent for service(?: of process)?)\b/i;

/**
 * Whether a line may stand as the lead's phone on a card. A held, unverified,
 * other-location, toll-free or third-party line stays in the detail panel under
 * its own label. A filer or permit applicant is often the owner, so that line
 * may still lead, with its filing label.
 */
function mayBeLeadPhone(channel: AttributedContact): boolean {
  if (isHeldContact(channel) || channel.unverified || isTollFreePhone(channel.value)) return false;

  if (channel.roles.includes("Other location")) return false;
  const roleClass = channel.contactRole?.roleClass;

  if (roleClass) return !THIRD_PARTY_CLASSES.has(roleClass);

  return !channel.roles.some((role) => THIRD_PARTY_ROLE.test(role.replace(/_/g, " ")));
}

/** Business number from a verified site, else the best internal person's number, else the first line that may be the lead's. */
export function selectLeadPhone(
  input: LeadPhoneInput,
  people: NormalizedPersonContact[] = collectNormalizedPersonContacts(input),
): LeadPhoneSelection {
  const verifiedWebsites = verifiedLeadWebsites(input);
  const channels = attributeContacts(input).filter((channel) => channel.kind === "phone");

  const business = channels.find((channel) => {
    const role = contactRolePresentation(channel.roles);

    return !role.external && !role.uncertain && mayBeLeadPhone(channel)
      && channel.sources.some((source) => isVerifiedWebsiteUrl(source.url, verifiedWebsites));
  });

  if (business) return { phone: business.value, confidence: null, channel: business, verifiedWebsites };

  let bestPerson: { phone: string; confidence: number | null } | null = null;

  for (const person of people) {
    const role = contactRolePresentation([
      ...(Array.isArray(person.roles) ? person.roles : []),
      person.role ?? "",
    ]);

    if (role.external || role.uncertain) continue;
    const phone = normalizePhoneNumberText(person.phone);

    if (!phone) continue;
    const confidence = personConfidence(person);

    if (!bestPerson || (confidence ?? -1) > (bestPerson.confidence ?? -1)) {
      bestPerson = { phone, confidence };
    }
  }

  if (bestPerson) return { ...bestPerson, channel: null, verifiedWebsites };

  const fallback = channels.find(mayBeLeadPhone) ?? null;

  return { phone: fallback?.value ?? null, confidence: null, channel: fallback, verifiedWebsites };
}

/** The detail panel's line label: an explicit role, else where the channel was found. */
export function contactLineLabel(
  kind: "phone" | "email",
  roles: string[],
  sources: ContactSource[],
  verifiedWebsites: string | string[] | null | undefined,
): string {
  return contactRolePresentation(roles).label || contactChannelLabel(kind, sources, verifiedWebsites);
}

/** Label for the phone `selectLeadPhone` chose; null when the phone is a person's number. */
export function selectedPhoneLabel(selection: LeadPhoneSelection): string | null {
  if (!selection.channel) return null;

  return contactLineLabel("phone", selection.channel.roles, selection.channel.sources, selection.verifiedWebsites);
}
