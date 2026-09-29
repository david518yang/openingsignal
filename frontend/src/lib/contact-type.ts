import { contactRolePresentation, plainContactSource, type PlainContactSource } from "@/lib/contact-presentation";
import type { ContactSource } from "@/lib/contact-attribution";

export type ContactType =
  | "Owner" | "Owner/registrant" | "Business" | "Brand/HQ line" | "Registered agent"
  | "Permit applicant" | "Permit expediter/designer" | "Permit holder contact"
  | "Licensee" | "Contractor" | "Filing contact" | "Other location" | "Unverified";

const norm = (value: string) => value.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

/** A stored `contact_type` (written by the backend) mapped to one customer type. */
function typeFromStored(values: string[]): ContactType | null {
  for (const value of values.map(norm).filter(Boolean)) {
    if (/\b(brand|hq|headquarters|corporate)\b/.test(value)) return "Brand/HQ line";
    if (/^(business|business contact|business phone|business email|restaurant|main line)$/.test(value)) return "Business";
    if (/\b(registered agent|agent service|agent for service|filing agent)\b/.test(value)) return "Registered agent";
    if (/\b(expedit|designer|architect)\w*/.test(value)) return "Permit expediter/designer";
    if (/\b(permit applicant|permit contact|plan check requester|applicant)\b/.test(value)) return "Permit applicant";
    if (/\bpermit holder\b/.test(value)) return "Permit holder contact";
    if (/\b(owner registrant|registrant)\b/.test(value)) return "Owner/registrant";
    if (/^(owner|owner operator|co owner)$/.test(value)) return "Owner";
    if (/\blicensee\b/.test(value)) return "Licensee";
    if (/\bcontractor\b/.test(value)) return "Contractor";
    if (/\bfiling contact\b/.test(value)) return "Filing contact";
  }
  return null;
}

/**
 * Who a phone or email reaches, from its recorded roles alone. Null when no
 * role says. An ownership role is not enough on its own: `contactLineParts`
 * calls a line the owner's only when its name matches an owner on the lead.
 */
export function contactTypeLabel(roles: string[]): ContactType | null {
  const text = roles.join(" ; ").replace(/_/g, " ");
  if (!text.replace(/[\s;]/g, "")) return null;
  if (contactRolePresentation(roles).uncertain) return "Unverified";
  if (/agent for service|registered agent|authorized agent|filing agent|^\s*agent\s*$/im.test(roles.join("\n").replace(/_/g, " "))) return "Registered agent";
  if (/\b(expediter|expeditor|designer|architect)\b/i.test(text)) return "Permit expediter/designer";
  if (/\b(contractor|contracting|builder|construction|engineer|licensed professional)\b/i.test(text)) return "Contractor";
  if (roles.some(role => /^(business|business contact|business phone|business email|restaurant|general business|main line)$/i.test(role.replace(/_/g, " ").trim()))) return "Business";
  if (/\b(permit contact|applicant)\b/i.test(text)) return "Permit applicant";
  if (/\blicensee\b/i.test(text)) return "Licensee";
  if (/\b(filing contact|signatory|taxpayer|registrant|business license contact)\b/i.test(text)) return "Filing contact";
  return null;
}

const TOLL_FREE = /^(8(00|33|44|55|66|77|88))\d{7}$/;
const PLAN_CHECK = /(dehq|deh food plan|dph food plan|food plan check|plan check|plan review)/;
const EXPEDITER_DOMAIN = /@[^@]*(permit|design|arch|expedit|consult)/i;

/** The phone digits without a leading US country code. */
function phoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

/**
 * The type a line gets from where it was found, when nothing stored says.
 * The backend writes the same rules into `contact_type`.
 */
function typeFromOrigin(input: {
  kind: "phone" | "email"; value?: string; origins: string[]; source: PlainContactSource | null;
  named: boolean; sharedNumbers?: ReadonlySet<string>;
}): ContactType | null {
  const origins = input.origins.map(origin => origin.toLowerCase().replace(/[_:/|-]+/g, " "));
  const has = (pattern: RegExp) => origins.some(origin => pattern.test(origin));
  if (input.kind === "phone" && input.value) {
    const digits = phoneDigits(input.value);
    if (TOLL_FREE.test(digits) || input.sharedNumbers?.has(digits)) return "Brand/HQ line";
  }
  // Google Maps or the lead's own website. A website tag counts only when its
  // linked page is the lead's verified site, which `source` already checks.
  if (!input.named && (input.source === "Google Maps" || input.source === "Business website")) return "Business";
  if (has(PLAN_CHECK)) {
    return input.kind === "email" && input.value && EXPEDITER_DOMAIN.test(input.value) ? "Permit expediter/designer" : "Permit applicant";
  }
  if (has(/\bhealth inspection\b/)) return "Permit holder contact";
  if (has(/\bbusiness license\b/) || has(/\bca sos\b/)) return "Owner/registrant";
  // Web research is an owner's line only when its name matches an owner on
  // the lead, which `contactLineParts` checks first. Otherwise it is unconfirmed.
  return null;
}

export type ContactLineParts = {
  type: ContactType | null;
  /** "Owner phone", "Business email", "Phone · contact type not confirmed". */
  title: string;
  /** Plain-word source; null when nothing was recorded. */
  source: PlainContactSource | null;
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function titleFor(type: ContactType, kind: "phone" | "email"): string {
  const noun = kind === "phone" ? "phone" : "email";
  if (type === "Brand/HQ line") return kind === "phone" ? "Brand/HQ line" : "Brand/HQ email";
  if (type === "Permit holder contact") return `Permit holder ${noun}`;
  return `${type} ${noun}`;
}

/**
 * Type and source for one phone or email line. Order: the name of an owner
 * listed on this lead, then another location's line, then a stored
 * `contact_type`, then an explicit role, then where the line was found.
 * Anything else says the type is not confirmed.
 */
export function contactLineParts(input: {
  kind: "phone" | "email";
  value?: string;
  roles: string[];
  contactTypes?: string[];
  names?: string[];
  sources: ContactSource[];
  origins?: string[];
  /** Owners named on this lead, with or without a linked record. */
  ownerNames?: string[];
  /** Numbers (10 digits) that appear on two or more leads. */
  sharedNumbers?: ReadonlySet<string>;
  website?: string | string[] | null;
}): ContactLineParts {
  const Noun = input.kind === "phone" ? "Phone" : "Email";
  const source = plainContactSource(input.sources, input.origins, input.website);
  const names = input.names ?? [];
  const nameIsOwner = names.some(name => (input.ownerNames ?? []).some(owner => sameName(name, owner)));
  const fromRoles = contactTypeLabel(input.roles);
  if (fromRoles === "Unverified") return { type: fromRoles, title: `${Noun} · role not verified`, source };

  // A line attributed to a named owner of this lead is the owner's, whatever
  // record it came from (a filing agent is often the owner).
  let type: ContactType | null = nameIsOwner ? "Owner" : null;
  if (!type && input.roles.some(role => /other location/i.test(role))) type = "Other location";
  if (!type) type = typeFromStored(input.contactTypes ?? []);
  if (!type) type = fromRoles;
  if (!type) type = typeFromOrigin({ kind: input.kind, value: input.value, origins: input.origins ?? [], source, named: names.length > 0, sharedNumbers: input.sharedNumbers });
  if (type) return { type, title: titleFor(type, input.kind), source };
  // A recorded role that is none of the types above ("Managing member", "Chef") still says who it is.
  const role = contactRolePresentation(input.roles.filter(r => !/^not an outreach contact$/i.test(r))).label;
  return { type: null, title: role ? `${role} ${input.kind}` : `${Noun} · contact type not confirmed`, source };
}
