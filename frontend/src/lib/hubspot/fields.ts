import { normalizeEmails, normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import { firstPartyWebsiteFromMapsRecord, isFirstPartyWebsiteUrl, websiteUrlFromValue } from "@/lib/lead-links";
import { instagramHandle } from "@/lib/instagram-evidence";

export const HUBSPOT_CONTACT_FIELDS = [
  { name: "openingsignal_emails", label: "OpeningSignal emails" },
  { name: "openingsignal_phone_numbers", label: "OpeningSignal phone numbers" },
  { name: "openingsignal_websites", label: "OpeningSignal websites" },
  { name: "openingsignal_instagram_accounts", label: "OpeningSignal Instagram accounts" },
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
  const emails = normalizeEmails([
    ...normalizeEmails(lead.emails),
    ...people.filter(p => p.email).map(p => ({ address: p.email, person_name: p.name })),
  ]).filter(e => e.address!.trim().length <= 254);
  const phones = normalizePhoneNumbers([
    ...normalizePhoneNumbers(lead.phone_numbers),
    ...people.filter(p => p.phone).map(p => ({ number: p.phone, person_name: p.name })),
  ]);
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
  const email = (emails.find(e => !e.person_name) || emails[0])?.address?.trim();
  const phone = (phones.find(p => !p.person_name) || phones[0])?.number;
  const fields: Record<string, string> = {};
  const lists = [
    unique(emails.map(e => `${e.address!.trim()}${e.person_name ? ` (${e.person_name})` : ""}`)),
    unique(phones.map(p => `${p.number}${p.person_name ? ` (${p.person_name})` : ""}`)),
    unique(websites), unique(accounts),
  ];
  HUBSPOT_CONTACT_FIELDS.forEach((field, index) => {
    if (lists[index].length) fields[field.name] = lists[index].join("\n");
  });
  return { email, phone, website: websites[0], fields };
}
