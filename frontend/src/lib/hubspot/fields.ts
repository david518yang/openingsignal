import { attributeContacts, type AttributedContact } from "@/lib/contact-attribution";
import { normalizeEmails, normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { collectNormalizedPersonContacts, isOrganizationContact } from "@/lib/person-contacts";
import { firstPartyWebsiteFromMapsRecord, isFirstPartyWebsiteUrl, websiteUrlFromValue } from "@/lib/lead-links";
import { instagramHandle } from "@/lib/instagram-evidence";

export const HUBSPOT_CONTACT_FIELDS = [
  { name: "openingsignal_emails", label: "OpeningSignal emails" },
  { name: "openingsignal_phone_numbers", label: "OpeningSignal phone numbers" },
  { name: "openingsignal_websites", label: "OpeningSignal websites" },
  { name: "openingsignal_instagram_accounts", label: "OpeningSignal Instagram accounts" },
  { name: "openingsignal_people", label: "OpeningSignal people and sources" },
] as const;
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const unique = (values: string[]) => Array.from(new Map(values.map(value => [value.toLowerCase(), value])).values());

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
  const business = (c: AttributedContact) => c.names.length === 0 && c.roles.length > 0 && c.roles.every(r => /^(business|business contact|business phone|business email|restaurant|general business)$/i.test(r.replace(/_/g," ")));
  const describe = (c: AttributedContact) => [c.value + (c.names.length ? ` (${c.names.join("; ")})` : ""),
    c.roles.length ? c.roles.map(r => r.replace(/_/g," ")).join("; ") : "Contact type unknown",
    c.sources.length ? "Source: " + c.sources.map(s => s.url ? `${s.label}: ${s.url}` : s.label).join("; ") : "Source unknown"].join(" | ");
  const websites: string[] = [];
  const accounts: string[] = [];
  const addWebsite = (value: unknown) => { const url = website(value); if (url) websites.push(url); };
  const addInstagram = (value: unknown) => { const url = instagram(value); if (url) accounts.push(url); };
  addInstagram(lead.instagram_handle);
  addInstagram(lead.instagram_url);
  for (const [source, payload] of Object.entries(record(lead.evidence))) {
    const data = record(payload);
    if (source.split(":")[0] === "web_presence") {
      // Only resolved official links, never search candidates or press accounts.
      for (const value of [data.best_website_url, data.official_website, data.website_url, data.website, data.has_website]) addWebsite(value);
      addInstagram(data.best_instagram_url);
      addInstagram(data.best_instagram_handle);
      const social = record(record(data.social_media).instagram);
      addInstagram(social.url);
      addInstagram(social.handle);
    }
    if (source.split(":")[0] === "google_maps") addWebsite(firstPartyWebsiteFromMapsRecord(data));
  }
  const email = emails.find(business)?.value;
  const phone = phones.find(business)?.value;
  const fields: Record<string, string> = {};
  const lists = [
    unique(emails.map(describe)),
    unique(phones.map(describe)),
    unique(websites), unique(accounts),
    unique(people.map(p => {
      const roles = [...(p.roles || []), ...(p.role ? [p.role] : [])];
      const sources = [...(p.attribution_sources || []), ...(p.source_url ? [{url:p.source_url,label:p.source_title || "Name source"}] : [])];
      const proof = sources.length ? sources.map(s => s.url ? `${s.label}: ${s.url}` : s.label).join("; ") : [...(p.sources || []), ...(p.contact_sources || [])].join("; ");
      const subject = isOrganizationContact(p) ? `Organization: ${p.name}` : p.name;
      return `${subject} | ${roles.length ? unique(roles).map(r => r.replace(/_/g," ")).join("; ") : "Contact type unknown"} | Name source: ${proof || "unavailable"}`;
    })),
  ];
  HUBSPOT_CONTACT_FIELDS.forEach((field, index) => {
    if (lists[index].length) fields[field.name] = lists[index].join("\n");
  });
  return { email, phone, website: websites[0], fields };
}
