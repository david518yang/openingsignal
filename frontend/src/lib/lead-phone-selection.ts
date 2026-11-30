import { attributeContacts, isHeldContact, type AttributedContact, type ContactSource } from "@/lib/contact-attribution";
import { contactChannelLabel, contactRolePresentation } from "@/lib/contact-presentation";
import { collectNormalizedPersonContacts, type NormalizedPersonContact } from "@/lib/person-contacts";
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

/** Business number from a verified site, else the best internal person's number, else the first channel. */
export function selectLeadPhone(
  input: LeadPhoneInput,
  people: NormalizedPersonContact[] = collectNormalizedPersonContacts(input),
): LeadPhoneSelection {
  const verifiedWebsites = verifiedLeadWebsites(input);
  const channels = attributeContacts(input).filter((channel) => channel.kind === "phone");

  const business = channels.find((channel) => {
    const role = contactRolePresentation(channel.roles);

    return !role.external && !role.uncertain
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

  // A number held back from outreach upstream is never the lead's phone.
  const fallback = channels.find((channel) => !isHeldContact(channel)) ?? null;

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
