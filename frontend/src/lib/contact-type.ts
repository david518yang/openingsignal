import { contactRolePresentation, plainContactSource, type PlainContactSource } from "@/lib/contact-presentation";
import type { ContactSource } from "@/lib/contact-attribution";
import { contactChannelRoleTitle, isUncertainRole, type ContactRole, type ContactRoleClass } from "@/lib/contact-roles";

export type ContactType =
  | "Owner" | "Owner/registrant" | "Business" | "Brand/HQ line" | "Registered agent"
  | "Permit applicant" | "Permit contact" | "Permit expediter/designer" | "Permit holder contact"
  | "Licensee" | "Contractor" | "Filing contact" | "Other location" | "Hiring" | "Unverified";

const norm = (value: string) => value.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

/** A stored `contact_type` (written by the backend) mapped to one customer type. */
function typeFromStored(values: string[]): ContactType | null {
  for (const value of values.map(norm).filter(Boolean)) {
    if (/\b(brand|hq|headquarters|corporate)\b/.test(value)) return "Brand/HQ line";
    if (/^(business|business contact|business phone|business email|restaurant|main line)$/.test(value)) return "Business";
    if (/\b(registered agent|agent service|agent for service|filing agent)\b/.test(value)) return "Registered agent";
    if (/\b(expedit|designer|architect)\w*/.test(value)) return "Permit expediter/designer";
    if (/\b(permit applicant|applicant)\b/.test(value)) return "Permit applicant";
    if (/\b(permit contact|plan check requester)\b/.test(value)) return "Permit contact";
    if (/\bpermit holder\b/.test(value)) return "Permit holder contact";
    if (/\b(owner registrant|registrant)\b/.test(value)) return "Owner/registrant";
    if (/^(owner|owner operator|co owner)$/.test(value)) return "Owner";
    if (/\blicensee\b/.test(value)) return "Licensee";
    if (/\bcontractor\b/.test(value)) return "Contractor";
    if (/\b(hiring|recruiting|recruitment|careers)\b/.test(value)) return "Hiring";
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
  if (/\b(hiring|recruiting|recruitment|careers)\b/i.test(text)) return "Hiring";
  if (/\bapplicant\b/i.test(text)) return "Permit applicant";
  if (/\bpermit contact\b/i.test(text)) return "Permit contact";
  if (/\blicensee\b/i.test(text)) return "Licensee";
  if (/\b(filing contact|signatory|taxpayer|registrant|business license contact)\b/i.test(text)) return "Filing contact";
  return null;
}

/** A filing supplies provenance, not proof of the recipient's role. */
function typeFromOrigin(input: {
  kind: "phone" | "email"; value?: string; origins: string[]; source: PlainContactSource | null;
  named: boolean; sharedNumbers?: ReadonlySet<string>;
}): ContactType | null {
  const origins = input.origins.map(origin => origin.toLowerCase().replace(/[_:/|-]+/g, " "));
  const has = (pattern: RegExp) => origins.some(origin => pattern.test(origin));
  // Google Maps or the lead's own website. A website tag counts only when its
  // linked page is the lead's verified site, which `source` already checks.
  if (!input.named && (input.source === "Google Maps" || input.source === "Business website")) return "Business";
  if (has(/\b(plan check|plan review|health inspection|business license|ca sos|dehq|food plan)\b/)) return "Filing contact";
  return null;
}

export type ContactLineParts = {
  type: ContactType | null;
  /** "Owner phone", "Business email", "Phone · contact type not confirmed". */
  title: string;
  /** Plain-word source; null when nothing was recorded. */
  source: PlainContactSource | string | null;
  /** Link to the record the value came from, when one was stored. */
  sourceUrl?: string | null;
  /** Backend role class, when the line was labelled. */
  roleClass?: ContactRoleClass;
};

const ROLE_CLASS_TYPES: Partial<Record<ContactRoleClass, ContactType>> = {
  owner: "Owner", business_line: "Business", unknown: "Unverified", prior_tenant: "Other location",
  registered_agent: "Registered agent", applicant: "Permit applicant", expediter: "Permit expediter/designer",
  architect: "Permit expediter/designer", contractor: "Contractor", filer: "Filing contact",
};

/**
 * A line the backend labelled (contact_roles.label_channel) says who it reaches
 * from its role class, ahead of any inference from roles, stored types or the
 * source: an `unknown` Maps number is "Unverified phone", never "Business".
 */
function partsFromRole(role: ContactRole, kind: "phone" | "email", inferredSource: PlainContactSource | null, sources: ContactSource[]): ContactLineParts {
  const stored = role.provenance?.sourceLabel;
  const source = stored && stored !== "Public web" ? stored : inferredSource ?? stored ?? null;
  const title = contactChannelRoleTitle(role, kind) + (isUncertainRole(role) ? " (unconfirmed)" : "");
  return {
    type: ROLE_CLASS_TYPES[role.roleClass] ?? null,
    title,
    source,
    sourceUrl: role.provenance?.url ?? sources.find(item => item.url)?.url ?? null,
    roleClass: role.roleClass,
  };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function titleFor(type: ContactType, kind: "phone" | "email"): string {
  const noun = kind === "phone" ? "phone" : "email";
  if (type === "Brand/HQ line") return kind === "phone" ? "Brand/HQ line" : "Brand/HQ email";
  if (type === "Permit holder contact") return `Permit holder ${noun}`;
  return `${type} ${noun}`;
}

/** Explicit channel scope and roles take priority; source alone never asserts ownership. */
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
  /** Backend role label of the line, when stored. */
  contactRole?: ContactRole | null;
}): ContactLineParts {
  const Noun = input.kind === "phone" ? "Phone" : "Email";
  const source = plainContactSource(input.sources, input.origins, input.website);
  if (input.contactRole) return partsFromRole(input.contactRole, input.kind, source, input.sources);
  const firstUrl = input.sources.find(item => item.url)?.url;
  const linked = firstUrl ? { sourceUrl: firstUrl } : {};
  const names = input.names ?? [];
  const nameIsOwner = names.some(name => (input.ownerNames ?? []).some(owner => sameName(name, owner)));
  const fromRoles = contactTypeLabel(input.roles);
  if (fromRoles === "Unverified") return { type: fromRoles, title: `${Noun} · role not verified`, source, ...linked };

  if ([...input.roles, ...(input.contactTypes ?? [])].some(role => /other[ _]location/i.test(role)))
    return { type: "Other location", title: titleFor("Other location", input.kind), source, ...linked };
  if (input.roles.some(role => /not an outreach contact|held|excluded/i.test(role)))
    return { type: "Unverified", title: `${Noun} · not an outreach contact`, source, ...linked };
  const stored = typeFromStored(input.contactTypes ?? []);
  // A shared business, recruiting, agent or project channel stays in that role,
  // even when the filing also names a restaurant owner.
  let type: ContactType | null = fromRoles || (stored && !["Owner", "Owner/registrant"].includes(stored) ? stored : null);
  const ownerRole = [...input.roles, ...(input.contactTypes ?? [])].some(role => /\b(owner|proprietor|registrant)\b/i.test(role.replace(/_/g, " ")));
  if (!type && nameIsOwner && ownerRole) type = "Owner";
  if (!type) type = typeFromOrigin({ kind: input.kind, value: input.value, origins: input.origins ?? [], source, named: names.length > 0, sharedNumbers: input.sharedNumbers });
  if (type) return { type, title: titleFor(type, input.kind), source, ...linked };
  // A recorded role that is none of the types above ("Managing member", "Chef") still says who it is.
  const role = contactRolePresentation(input.roles.filter(r => !/^not an outreach contact$/i.test(r) && !/\b(owner|proprietor|registrant)\b/i.test(r))).label;
  return { type: null, title: role ? `${role} ${input.kind}` : `${Noun} · contact type not confirmed`, source, ...linked };
}
