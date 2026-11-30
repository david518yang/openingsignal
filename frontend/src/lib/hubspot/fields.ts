import { contactRolePresentation, contactRoleQualification } from "@/lib/contact-presentation";
import { attributeContacts, contactKey, type AttributedContact, type ContactSource } from "@/lib/contact-attribution";
import { formatContactProvenance, normalizeEmails, normalizeOutreachEmails, normalizePhoneNumbers } from "@/lib/restaurant-contacts";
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
import { personDisplaySources } from "@/lib/customer-source-links";
import { instagramVerification } from "@/lib/instagram-verification";
import { contactChannelRoleTitle, contactRoleLabel, isUncertainRole, readContactRole } from "@/lib/contact-roles";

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
const clean = (value: string) => value.replace(/\s+/g, " ").trim();

/** Every CRM line names what the value is and where it came from, on one line. */
const line = (type: string, value: string, source: string) =>
  `${clean(type)} · ${clean(value)} · Source: ${clean(source) || "not recorded"}`;

// Pipeline source keys (e.g. "analysis_contact_v1:fbn_filing") mapped to plain words.
// Order matters: the first match wins.
const SOURCE_RULES: Array<[RegExp, string]> = [
  [/\bfbn\b|fictitious business/, "FBN filing"],
  [/franchise tax/, "State franchise tax record"],
  [/secretary of state|\bsos\b|sunbiz|bizfile|division of corporations/, "Secretary of State filing"],
  [/\btabc\b/, "TABC license"],
  [/\babc\b/, "ABC license"],
  [/sales tax|comptroller|outlet/, "Sales tax permit"],
  [/planning|ceqa|\bcup\b|ocfa|zoning/, "Planning record"],
  [/plan check|plan review|\bdehq?\b|\bdph\b|\beh\b|\bdbpr\b|health|food facility/, "Health permit"],
  [/building|accela|hansen|energov|\bpermit/, "Building permit"],
  [/business licen/, "Business license"],
  [/business (filing|entity)/, "Business entity filing"],
  [/business directory/, "Business directory"],
  [/public notice/, "Public notice"],
  [/google maps|\bgmaps\b/, "Google Maps"],
  [/yelp/, "Yelp listing"],
  [/instagram/, "Instagram"],
  [/facebook/, "Facebook"],
  [/newsletter/, "OpeningSignal review"],
  [/press|article|news|media feed|eater|whatnow|culturemap/, "Press article"],
  [/public record/, "Public records"],
  [/website|web presence/, "Restaurant website"],
  [/manual|audit|\bqc\b|triage|repair|restore|polish|verify|\bfix\b|quality gate|verified source|correction/, "OpeningSignal review"],
  [/research|search|lookup|enrichment|agentic|gemini|skiptrace|\bweb\b/, "Web research"],
];

const HOST = /^(?:www\d?\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})$/i;

// Government portals whose host name alone does not say what the record is.
const HOST_LABELS: Array<[RegExp, string]> = [
  [/(^|\.)myfloridalicense\.com$/, "Florida license record"],
  [/(^|\.)accela\.com$/, "City permit portal"],
  [/(^|\.)sunbiz\.org$/, "Florida Division of Corporations"],
];

/** A host name as a place: a known portal name ("ABC license"), else the bare host. */
const plainHost = (host: string) => {
  const bare = host.toLowerCase().replace(/^www\d?\./, "");

  const known = HOST_LABELS.find(([pattern]) => pattern.test(bare))?.[1] ||
    formatContactProvenance({ source_url: `https://${bare}/` });

  return known && !HOST.test(known) ? known : bare;
};

// Our own placeholder labels say nothing a URL cannot say better.
const PLACEHOLDER = /^(name source|name and role source|source|unknown|generic|contacts?)$/i;

/** A source label a customer can read: never a pipeline key, placeholder or bare "www." host. */
export function plainSourceLabel(raw: string, url: string | null = null): string {
  const label = clean(raw);

  if (url && (!label || PLACEHOLDER.test(label) || HOST.test(label))) {
    const fromUrl = formatContactProvenance({ source_url: url }) || (HOST.test(label) ? label : "Linked record");

    return HOST.test(fromUrl) ? plainHost(fromUrl) : fromUrl;
  }

  const host = label.match(HOST);

  if (host) return plainHost(host[1]);

  if (!label || PLACEHOLDER.test(label)) return "OpeningSignal research";
  // Mixed case, spaced text is a title or a written note, already plain.
  const slug = /_/.test(label) || /^[a-z0-9-]+:/.test(label) || label === label.toLowerCase();

  if (!slug) return label;
  // A host inside a key ("web_research:tcpalm.com", "web (site.com)") is the place to look.
  const inner = label.match(/(?:^|[\s:(])((?:www\d?\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|gov|us|biz|co|info|news|business))\b/i);

  if (inner) return plainHost(inner[1]);
  const words = label.toLowerCase().replace(/_v\d+\b/g, " ").replace(/[_:()]+/g, " ").replace(/\s+/g, " ").trim();

  for (const [pattern, plain] of SOURCE_RULES) if (pattern.test(words)) return plain;

  // Lower-case written notes read fine in sentence case; single keys do not.
  if (!/[_:]/.test(label) && words.includes(" ")) return words.charAt(0).toUpperCase() + words.slice(1);

  return "OpeningSignal research";
}

/** One entry per link; a label without a link is kept only when no linked entry says the same. */
const sourceText = (sources: ContactSource[]) => {
  const byKey = new Map<string, string>();
  const labels = new Set<string>();
  const plain = sources.map(s => ({ url: s.url, label: plainSourceLabel(s.label || "", s.url) }));

  for (const s of plain) if (s.url && !byKey.has(s.url)) { byKey.set(s.url, `${s.label}: ${s.url}`); labels.add(s.label.toLowerCase()); }

  for (const s of plain) if (!s.url && !labels.has(s.label.toLowerCase())) { byKey.set(`label:${s.label.toLowerCase()}`, s.label); labels.add(s.label.toLowerCase()); }

  return Array.from(byKey.values()).join("; ");
};

const ACRONYM = /^(CEO|CFO|COO|CTO|SVP|EVP|VP|GM|LLC|FBN|ABC|DBA)$/;

function plainRole(role: string): string {
  const text = clean(role.replace(/_/g, " "));

  const cased = text === text.toUpperCase()
    ? text.split(" ").map(word => ACRONYM.test(word.replace(/[^A-Z]/g, "")) ? word : word.toLowerCase()).join(" ")
    : text;

  return cased.charAt(0).toUpperCase() + cased.slice(1);
}

/** Filing role lists ("MANAGER, MEMBER") become separate, de-duplicated roles. */
const splitRoles = (roles: string[]) => unique(roles.flatMap(role => role.split(/\s*,\s*/).flatMap(part => plainRole(part) || [])));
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

// An ABC stockholding disclosure is not a human contact or a company owner.
const STOCK_EXCHANGE_DISCLOSURE = /^publicly\s+traded\s+on\s+(?:the\s+)?(?:NYSE|NASDAQ)(?:\s+stock\s+exchange)?$/i;
const NON_OUTREACH_NAME = /\b(agent|architect|contractor|engineer|expedit\w*|project manager|director of leasing|advisor|consultant)\b/i;
const NAME_SUFFIX = /^(jr|sr|ii|iii|iv|v|md|phd|esq)\.?$/i;

/** First and last name; filings often write "LAST, FIRST MIDDLE". */
export function splitPersonName(name: string): { firstname?: string; lastname?: string } {
  const comma = name.match(/^([^,]+),\s*(.+)$/);
  // "John Smith, Jr." keeps Smith as the last name; the suffix is not a name part.
  const ordered = !comma ? name : NAME_SUFFIX.test(comma[2].trim()) ? comma[1] : `${comma[2]} ${comma[1]}`;
  const parts = ordered.split(/\s+/).filter(Boolean);
  const lastname = parts.length > 1 ? parts[parts.length - 1].slice(0, 100) : undefined;
  const firstname = (parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0] || "").slice(0, 100) || undefined;

  return { ...(firstname ? { firstname } : {}), ...(lastname ? { lastname } : {}) };
}

/** Plain job title and priority for an outreach person, or null when not one. */
function outreachTitle(person: NormalizedPersonContact, flagged: boolean): { jobtitle: string; rank: number } | null {
  if (person.name === UNKNOWN_PERSON_NAME || person.contact_name_quality === "unknown_person" || isOrganizationContact(person)) return null;

  // Plan-check rows put the job in the name ("Architect David Wick", "Matt Clark, Agent").
  if (NON_OUTREACH_NAME.test(person.name) || STOCK_EXCHANGE_DISCLOSURE.test(person.name)) return null;
  const roles = unique([...(person.roles || []), ...(person.role ? [person.role] : [])]);

  // A landlord or property owner on the same record is never the restaurant's owner.
  if (roles.some(role => /property|landlord|contractor|architect|engineer|expedit\w*|designer|consultant|broker/i.test(role))) return null;
  const qualification = contactRoleQualification(roles, person);

  if (qualification.qualified) {
    if (contactRolePresentation(roles, person).external || roles.some(role => /\b(held|agent)\b/i.test(role))) return null;
    // Keep the sourced person, without exporting a current ownership assertion.
    const label = contactRolePresentation(roles, person).label;
    const title = `${label || "Contact"} (${qualification.note})`;

    return { jobtitle: title.length <= 100 ? title : qualification.note, rank: 3 };
  }

  // Held and unverified roles never make someone the restaurant's owner.
  const usable = roles.filter(role => !/unverified|held/i.test(role));
  const has = (pattern: RegExp) => usable.some(role => pattern.test(role.replace(/_/g, " ")));

  if (has(/^co[ -]?owner$/i)) return { jobtitle: "Co-owner", rank: 0 };

  if (has(/\b(owner|proprietor)\b/i)) return { jobtitle: "Owner", rank: 0 };

  // Partnership or an investment role does not establish restaurant ownership.
  if (has(/\b(partner|stockholder|shareholder)\b/i)) return { jobtitle: splitRoles(usable).join(", ").slice(0, 100), rank: 1 };

  // Founding a brand does not establish current ownership of this location.
  if (has(/\bco[ -]?founder\b/i)) return { jobtitle: "Co-founder", rank: 0 };

  if (has(/\bfounder\b/i)) return { jobtitle: "Founder", rank: 0 };

  if (has(/\b(operator|franchisee|licensee)\b/i)) return { jobtitle: splitRoles(usable).join(", ").slice(0, 100), rank: 1 };
  // Culinary leadership is a restaurant job, not a corporate filing officer.
  const culinaryDirector = usable.find(role => /^(culinary director|director of culinary(?: operations)?)$/i.test(role.replace(/_/g, " ").trim()));

  if (culinaryDirector) return { jobtitle: plainRole(culinaryDirector), rank: 2 };

  if (has(/\b(officer|director|president|ceo|cfo|coo|chief|secretary|treasurer|member|principal|chair(man|woman)?)\b/i)) {
    // Eligibility stays the same; the native title retains the recorded job(s).
    const titles = splitRoles(usable).filter(role => /\b(officer|director|president|ceo|cfo|coo|chief|secretary|treasurer|member|manager|svp|evp|vp|principal|chair(man|woman)?)\b/i.test(role));

    return { jobtitle: titles.join(", ").slice(0, 100), rank: 2 };
  }

  // A bare manager may be a restaurant manager, so it is not called an officer.
  if (has(/\bmanager\b/i)) return { jobtitle: "Manager", rank: 2 };

  // An explicit outreach flag keeps its role, but agents and contractors are not outreach people.
  if (!flagged || roles.some(role => /\bagent\b|contractor|architect|engineer|expediter|designer/i.test(role))) return null;
  // A job title carries the role only, never notes, emails, links or the company after a comma.
  const first = plainRole((usable[0] || "").replace(/\([^)]*\)|\S+@\S+|https?:\/\/\S+/g, "").split(",")[0]).slice(0, 100);

  return { jobtitle: first || "Contact", rank: 3 };
}

export function hubspotContactFields(lead: Record<string, unknown>) {
  const people = collectNormalizedPersonContacts({ people: lead.people, phone_numbers: lead.phone_numbers, emails: lead.emails });

  const contacts = attributeContacts({
    phone_numbers: [...normalizePhoneNumbers(lead.phone_numbers), ...people.flatMap(p => [
      ...(p.phone_numbers || []).map(c => ({...c, person_name: c.person_name || p.name, roles: c.roles?.length ? c.roles : c.role ? [] : p.roles, role: c.role || (c.roles?.length ? undefined : p.role), location_scope: c.location_scope || p.location_scope})),
      ...(p.phone ? [{number:p.phone, person_name:p.name, roles:p.roles, role:p.role}] : []),
    ])],
    emails: [...normalizeOutreachEmails(lead.emails), ...people.flatMap(p => [
      ...(p.emails || []).map(c => ({...c, person_name:c.person_name || p.name, roles:c.roles?.length ? c.roles : c.role ? [] : p.roles, role:c.role || (c.roles?.length ? undefined : p.role), location_scope:c.location_scope || p.location_scope})),
      ...(p.email ? [{address:p.email, person_name:p.name, roles:p.roles, role:p.role}] : []),
    ])],
  });

  const emails = contacts.filter(c => c.kind === "email" && c.value.length <= 254);
  const phones = contacts.filter(c => c.kind === "phone");
  const local = (c: AttributedContact) => !c.roles.includes("Other location") && !c.roles.includes("Not an outreach contact");

  // Inspect each raw observation before normalization can merge duplicate values.
  const blockedInquiryChannels = new Set([
    ...normalizeOutreachEmails(lead.emails).filter(raw => /rejected|revoked|held|unverified|conflict|candidate|superseded/i.test(String(raw.verification_status || "")))
      .flatMap(raw => normalizeEmails([raw]).map(c => `email:${contactKey("email", c.address || "")}`)),
    ...safeJsonArray(lead.phone_numbers).filter(raw => /rejected|revoked|held|unverified|conflict|candidate|superseded/i.test(String(raw.verification_status || "")))
      .flatMap(raw => normalizePhoneNumbers([raw]).map(c => `phone:${contactKey("phone", c.number)}`)),
  ]);

  // A general-inquiries label alone does not establish a business mailbox.
  const businessRoles = (c: AttributedContact) => c.roles.every(role => BUSINESS_ROLE.test(role.replace(/_/g, " ")) ||
    (/^general inquiries$/i.test(role) && !blockedInquiryChannels.has(`${c.kind}:${contactKey(c.kind, c.value)}`) && c.contactTypes?.some(type => BUSINESS_ROLE.test(type.replace(/_/g, " "))) &&
      c.sources.some(source => source.url)));

  const business = (c: AttributedContact) => c.names.length === 0 && local(c) && c.roles.length > 0 && businessRoles(c);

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

  // A labelled line says whose it is from the backend role class ("Unverified phone",
  // "Permit applicant email"), never from a guess on its source.
  const channelType = (c: AttributedContact) =>
    (c.contactRole ? contactChannelRoleTitle(c.contactRole, c.kind) + (isUncertainRole(c.contactRole) ? " (unconfirmed)" : "")
      : c.roles.length ? splitRoles(c.roles).join(", ") : "Contact type unknown") + (c.names.length ? ` (${c.names.join("; ")})` : "");

  const describe = (c: AttributedContact) => line(channelType(c), c.value, sourceText(c.sources));
  const websites = new Map<string, string[]>();
  const accounts = new Map<string, string[]>();

  const add = (list: Map<string, string[]>, url: string | null, source: string) => {
    if (url) list.set(url, unique([...(list.get(url) || []), source]));
  };

  // Same rule as the detail panel: only the lead's own handle, or an account an
  // Instagram evidence row verified (street/zip/official link), goes out as the
  // lead's account. Any other candidate is exported marked unverified.
  const igVerification = instagramVerification(lead);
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

    const claims = personDisplaySources(sources, [], (p.role_evidence || []).map(claim => ({
      field: `${splitRoles(claim.roles).join(", ") || "Role"} role`, sources: claim.sources,
    })));

    return claims.map(source => `${source.fields.join(" · ")}: ${sourceText([source])}`).join("; ") ||
      unique([...(p.sources || []), ...(p.contact_sources || [])].map(source => plainSourceLabel(source))).join("; ");
  };

  const fields: Record<string, string> = {};

  const lists = [
    unique(emails.map(describe)),
    unique(phones.map(describe)),
    Array.from(websites, ([url, sources]) => line("Website", url, sources.join("; "))),
    Array.from(accounts, ([url, sources]) => line(
      // `instagram()` returns https://www.instagram.com/<handle>/
      igVerification.isVerified(url.split("/")[3]) ? "Instagram" : "Instagram (unverified)", url, sources.join("; "))),
    unique(people.map(p => {
      const roles = splitRoles([...(p.roles || []), ...(p.role ? [p.role] : [])]).join(", ");
      const labelled = readContactRole(p);
      const classLabel = labelled ? contactRoleLabel(labelled) + (isUncertainRole(labelled) ? " (unconfirmed)" : "") : "";

      const type = STOCK_EXCHANGE_DISCLOSURE.test(p.name) ? "Filing disclosure"
        : isOrganizationContact(p) ? `Organization${classLabel || roles ? ` (${classLabel || roles})` : ""}`
        : classLabel ? (roles && roles.toLowerCase() !== classLabel.toLowerCase() ? `${classLabel} (listed as ${roles})` : classLabel)
        : roles || "Contact type unknown";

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
      Number(!(a.email.length || a.phone.length)) - Number(!(b.email.length || b.phone.length)) || a.index - b.index)
    .slice(0, MAX_HUBSPOT_PEOPLE)
    .map(({ person, title, email: personEmails, phone: personPhones }): HubSpotPerson => {
      // One email identifies one HubSpot contact; never give two people the same address.
      const email = personEmails.find(c => !claimed.has(c.value.toLowerCase()));

      if (email) claimed.add(email.value.toLowerCase());
      const phone = personPhones[0];

      const channelRole = (contact: AttributedContact) => {
        const roles = splitRoles(contact.roles);
        // Normalization may add the person's job alongside a channel's own
        // purpose. A hiring/business/filing role must stay the channel label.
        const specific = roles.filter(role => role.toLowerCase() !== title.jobtitle.toLowerCase());

        return (specific.length ? specific : roles).join(", ") || title.jobtitle;
      };

      return {
        name: person.name,
        ...splitPersonName(person.name),
        jobtitle: title.jobtitle,
        ...(email ? { email: email.value } : {}),
        ...(phone ? { phone: phone.value } : {}),
        sources: [
          line(title.jobtitle, person.name, personProof(person)),
          ...(contactRoleQualification([...(person.roles || []), person.role || ""], person).qualified ? [
            `Recorded role: ${contactRolePresentation([...(person.roles || []), person.role || ""], person).label}`,
            ...[person.notes, person.source_quote].flatMap(note => note ? [`Role context: ${clean(note)}`] : []),
          ] : []),
          ...(email ? [line(`${channelRole(email)} email`, email.value, sourceText(email.sources))] : []),
          ...(phone ? [line(`${channelRole(phone)} phone`, phone.value, sourceText(phone.sources))] : []),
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
    // A person's direct line belongs on that contact, not on the company.
    phone: businessPhone,
    website: Array.from(websites.keys())[0],
    fields,
    people: outreach,
    businessSources,
  };
}
