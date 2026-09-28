import { attributeContacts, contactKey, type AttributedContact, type ContactSource } from "@/lib/contact-attribution";
import { formatContactProvenance, normalizeEmails, normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import {
  collectNormalizedPersonContacts,
  isOrganizationContact,
  normalizePersonContactCandidates,
  safeJsonArray,
  UNKNOWN_PERSON_NAME,
  type NormalizedPersonContact,
} from "@/lib/person-contacts";
import { firstPartyWebsiteFromMapsRecord, isFirstPartyWebsiteUrl, websiteUrlFromValue } from "@/lib/lead-links";
import { instagramHandle } from "@/lib/instagram-evidence";

export const HUBSPOT_CONTACT_FIELDS = [
  { name: "openingsignal_emails", label: "OpeningSignal emails" },
  { name: "openingsignal_phone_numbers", label: "OpeningSignal phone numbers" },
  { name: "openingsignal_websites", label: "OpeningSignal websites" },
  { name: "openingsignal_instagram_accounts", label: "OpeningSignal Instagram accounts" },
  { name: "openingsignal_people", label: "OpeningSignal people and sources" },
  { name: "openingsignal_contact_sources", label: "OpeningSignal sources for this contact" },
] as const;
export const MAX_HUBSPOT_PEOPLE = 3;
export type HubSpotPerson = {
  name: string;
  firstname?: string;
  lastname?: string;
  jobtitle: string;
  email?: string;
  phone?: string;
  sources: string;
};
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const unique = (values: string[]) => Array.from(new Map(values.map(value => [value.toLowerCase(), value])).values());
/** Every CRM line names what the value is and where it came from. */
const line = (type: string, value: string, source: string) => `${type} · ${value} · Source: ${source || "unknown"}`;
const sourceText = (sources: ContactSource[]) =>
  unique(sources.map(s => s.url ? `${s.label}: ${s.url}` : s.label).filter(Boolean)).join("; ");
function plainRole(role: string): string {
  const text = role.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const cased = text === text.toUpperCase() ? text.toLowerCase() : text;
  return cased.charAt(0).toUpperCase() + cased.slice(1);
}
const BUSINESS_ROLE = /^(business|business contact|business phone|business email|restaurant|general business)$/i;
// Listed business channels: Google Maps or the restaurant's own website.
const LISTED_SOURCE = /(^|[^a-z])(google_maps|official_website)([^a-z]|$)/i;

function website(value: unknown): string | null {
  const url = websiteUrlFromValue(value);
  if (!url || !isFirstPartyWebsiteUrl(url)) return null;
  const parsed = new URL(url);
  if (parsed.username || parsed.password || !parsed.hostname.includes(".") ||
      /(^|\.)(instagram\.com|facebook\.com|tiktok\.com|linkedin\.com|x\.com|twitter\.com)$/.test(parsed.hostname)) return null;
  return url;
}
function instagram(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let handle = instagramHandle(value);
  if (!handle) {
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password || !/^(www\.|m\.)?instagram\.com$/.test(url.hostname)) return null;
      const match = url.pathname.match(/^\/([^/]+)\/?$/);
      handle = instagramHandle(match?.[1]);
    } catch { return null; }
  }
  return handle ? `https://www.instagram.com/${handle}/` : null;
}

/** Plain job title and priority for an outreach person, or null when not one. */
function outreachTitle(person: NormalizedPersonContact, flagged: boolean): { jobtitle: string; rank: number } | null {
  if (person.name === UNKNOWN_PERSON_NAME || person.contact_name_quality === "unknown_person" || isOrganizationContact(person)) return null;
  const roles = unique([...(person.roles || []), ...(person.role ? [person.role] : [])]);
  // Held, unverified and property roles never make someone the restaurant's owner.
  const usable = roles.filter(role => !/unverified|held|property|landlord/i.test(role));
  const has = (pattern: RegExp) => usable.some(role => pattern.test(role.replace(/_/g, " ")));
  if (has(/\b(owner|proprietor|founder|co-?founder|partner|stockholder|shareholder)\b/i)) return { jobtitle: "Owner", rank: 0 };
  if (has(/\b(operator|franchisee|licensee)\b/i)) return { jobtitle: "Operator", rank: 1 };
  if (has(/\b(officer|director|president|ceo|cfo|coo|chief|secretary|treasurer|member|manager|principal|chair(man|woman)?)\b/i))
    return { jobtitle: "Officer", rank: 2 };
  // An explicit outreach flag keeps its role, but agents and contractors are not outreach people.
  if (!flagged || roles.some(role => /\bagent\b|contractor|architect|engineer|expediter|designer/i.test(role))) return null;
  // A job title carries the role only, never notes, emails or links from the filing.
  const first = plainRole((usable[0] || "").replace(/\([^)]*\)|\S+@\S+|https?:\/\/\S+/g, "")).slice(0, 100);
  return { jobtitle: first || "Contact", rank: 3 };
}

export function hubspotContactFields(lead: Record<string, unknown>) {
  const people = collectNormalizedPersonContacts({ people: lead.people, phone_numbers: lead.phone_numbers, emails: lead.emails });
  const contacts = attributeContacts({
    phone_numbers: [...normalizePhoneNumbers(lead.phone_numbers), ...people.flatMap(p => [
      ...(p.phone_numbers || []).map(c => ({...c, person_name: c.person_name || p.name, roles: c.roles?.length ? c.roles : c.role ? [] : p.roles, role: c.role || (c.roles?.length ? undefined : p.role), location_scope: c.location_scope || p.location_scope})),
      ...(p.phone ? [{number:p.phone, person_name:p.name, roles:p.roles, role:p.role}] : []),
    ])],
    emails: [...normalizeEmails(lead.emails), ...people.flatMap(p => [
      ...(p.emails || []).map(c => ({...c, person_name:c.person_name || p.name, roles:c.roles?.length ? c.roles : c.role ? [] : p.roles, role:c.role || (c.roles?.length ? undefined : p.role), location_scope:c.location_scope || p.location_scope})),
      ...(p.email ? [{address:p.email, person_name:p.name, roles:p.roles, role:p.role}] : []),
    ])],
  });
  const emails = contacts.filter(c => c.kind === "email" && c.value.length <= 254);
  const phones = contacts.filter(c => c.kind === "phone");
  const local = (c: AttributedContact) => !c.roles.includes("Other location") && !c.roles.includes("Not an outreach contact");
  const business = (c: AttributedContact) => c.names.length === 0 && c.roles.length > 0 && c.roles.every(r => BUSINESS_ROLE.test(r.replace(/_/g," ")));
  const listed = new Set([
    ...normalizePhoneNumbers(lead.phone_numbers).filter(c => !c.person_name && c.location_scope !== "other_location" &&
      LISTED_SOURCE.test([c.source_type, c.source, ...(c.sources || [])].join(" "))).map(c => contactKey("phone", c.number)),
    ...safeJsonArray(lead.emails).filter(c => LISTED_SOURCE.test([c.source_type, c.source].join(" ")))
      .flatMap(c => normalizeEmails([c])).filter(c => !c.person_name && c.location_scope !== "other_location")
      .map(c => contactKey("email", c.address || "")),
  ]);
  const listedBusiness = (c: AttributedContact) => c.names.length === 0 && local(c) &&
    listed.has(contactKey(c.kind, c.value)) && c.roles.every(r => BUSINESS_ROLE.test(r.replace(/_/g," ")));
  const bestBusiness = (items: AttributedContact[]) => (items.find(business) || items.find(listedBusiness))?.value;
  const channelType = (c: AttributedContact) =>
    (c.roles.length ? unique(c.roles.map(plainRole)).join(", ") : "Contact type unknown") + (c.names.length ? ` (${c.names.join("; ")})` : "");
  const describe = (c: AttributedContact) => line(channelType(c), c.value, sourceText(c.sources));
  const websites = new Map<string, string[]>();
  const accounts = new Map<string, string[]>();
  const add = (list: Map<string, string[]>, url: string | null, source: string) => {
    if (url) list.set(url, unique([...(list.get(url) || []), source]));
  };
  add(accounts, instagram(lead.instagram_handle), "Lead profile");
  add(accounts, instagram(lead.instagram_url), "Lead profile");
  for (const [source, payload] of Object.entries(record(lead.evidence))) {
    const data = record(payload);
    if (source.split(":")[0] === "web_presence") {
      // Only resolved official links, never search candidates or press accounts.
      for (const value of [data.best_website_url, data.official_website, data.website_url, data.website, data.has_website]) add(websites, website(value), "Web search");
      const social = record(record(data.social_media).instagram);
      for (const value of [data.best_instagram_url, data.best_instagram_handle, social.url, social.handle]) add(accounts, instagram(value), "Web search");
    }
    if (source.split(":")[0] === "google_maps") add(websites, website(firstPartyWebsiteFromMapsRecord(data)), "Google Maps");
  }
  const personProof = (p: NormalizedPersonContact) => {
    const sources = [...(p.attribution_sources || []), ...(p.source_url ? [{url:p.source_url,label:p.source_title || "Name source"}] : [])];
    return sourceText(sources) ||
      unique([...(p.sources || []), ...(p.contact_sources || [])].map(source => formatContactProvenance({ source }) || "").filter(Boolean)).join("; ");
  };
  const fields: Record<string, string> = {};
  const lists = [
    unique(emails.map(describe)),
    unique(phones.map(describe)),
    Array.from(websites, ([url, sources]) => line("Website", url, sources.join("; "))),
    Array.from(accounts, ([url, sources]) => line("Instagram", url, sources.join("; "))),
    unique(people.map(p => {
      const roles = unique([...(p.roles || []), ...(p.role ? [p.role] : [])].map(plainRole)).join(", ");
      const type = isOrganizationContact(p) ? `Organization${roles ? ` (${roles})` : ""}` : roles || "Contact type unknown";
      return line(type, p.name, personProof(p));
    })),
  ];
  lists.forEach((list, index) => {
    if (list.length) fields[HUBSPOT_CONTACT_FIELDS[index].name] = list.join("\n");
  });

  const flagged = new Set(safeJsonArray(lead.people).filter(raw => raw.is_outreach_contact === true)
    .flatMap(raw => normalizePersonContactCandidates(raw)).map(p => p.name.toLowerCase()));
  const claimed = new Set<string>();
  const outreach = people
    .map((person, index) => ({ person, index, title: outreachTitle(person, flagged.has(person.name.toLowerCase())) }))
    .flatMap(item => item.title ? [{ ...item, title: item.title }] : [])
    .map(item => {
      const own = (c: AttributedContact) => local(c) && c.names.some(name => name.toLowerCase() === item.person.name.toLowerCase());
      return { ...item, email: emails.filter(own), phone: phones.filter(own) };
    })
    // Owners first, then people we can reach, then original order.
    .sort((a, b) => a.title.rank - b.title.rank ||
      Number(!(b.email.length || b.phone.length)) - Number(!(a.email.length || a.phone.length)) || a.index - b.index)
    .slice(0, MAX_HUBSPOT_PEOPLE)
    .map(({ person, title, email: personEmails, phone: personPhones }): HubSpotPerson => {
      // One email identifies one HubSpot contact; never give two people the same address.
      const email = personEmails.find(c => !claimed.has(c.value.toLowerCase()));
      if (email) claimed.add(email.value.toLowerCase());
      const phone = personPhones[0];
      const parts = person.name.split(/\s+/).filter(Boolean);
      const lastname = parts.length > 1 ? parts[parts.length - 1].slice(0, 100) : undefined;
      const firstname = (parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0] || "").slice(0, 100) || undefined;
      return {
        name: person.name,
        ...(firstname ? { firstname } : {}),
        ...(lastname ? { lastname } : {}),
        jobtitle: title.jobtitle,
        ...(email ? { email: email.value } : {}),
        ...(phone ? { phone: phone.value } : {}),
        sources: [
          line(title.jobtitle, person.name, personProof(person)),
          ...(email ? [line(`${title.jobtitle} email`, email.value, sourceText(email.sources))] : []),
          ...(phone ? [line(`${title.jobtitle} phone`, phone.value, sourceText(phone.sources))] : []),
        ].join("\n"),
      };
    });

  const email = bestBusiness(emails);
  const businessPhone = bestBusiness(phones);
  const businessSources = [
    ...emails.filter(c => c.value === email).map(c => line("Business email", c.value, sourceText(c.sources))),
    ...phones.filter(c => c.value === businessPhone).map(c => line("Business phone", c.value, sourceText(c.sources))),
  ].join("\n");
  return {
    email,
    businessPhone,
    // The company line never uses an owner's personal phone unless nothing else exists.
    phone: businessPhone || outreach.find(p => p.phone)?.phone,
    website: Array.from(websites.keys())[0],
    fields,
    people: outreach,
    businessSources,
  };
}
