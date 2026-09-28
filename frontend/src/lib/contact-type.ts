import { contactRolePresentation, plainContactSource, type PlainContactSource } from "@/lib/contact-presentation";
import type { ContactSource } from "@/lib/contact-attribution";
import { isOwnershipRole } from "@/lib/contact-quality";

export type ContactType = "Owner" | "Business" | "Contractor" | "Registered agent" | "Filing contact" | "Unverified";

/** Who a phone or email reaches, from its recorded roles. Null when no role says. */
export function contactTypeLabel(roles: string[]): ContactType | null {
  const text = roles.join(" ; ").replace(/_/g, " ");
  if (!text.replace(/[\s;]/g, "")) return null;
  if (contactRolePresentation(roles).uncertain) return "Unverified";
  if (isOwnershipRole(roles)) return "Owner";
  if (/registered agent|agent for service|authorized agent|filing agent|^\s*agent\s*$/im.test(roles.join("\n").replace(/_/g, " "))) return "Registered agent";
  if (/\b(contractor|contracting|builder|construction|architect|designer|engineer|expediter|licensed professional)\b/i.test(text)) return "Contractor";
  if (roles.some(role => /^(business|business contact|business phone|business email|restaurant|general business|main line)$/i.test(role.replace(/_/g, " ").trim()))) return "Business";
  if (/\b(filing contact|permit contact|licensee|applicant|signatory|taxpayer|registrant|business license contact)\b/i.test(text)) return "Filing contact";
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

/**
 * Type and source for one phone or email line. A channel attributed to an
 * identified owner reads "Owner phone". A listing or website number with no
 * name and no role is the business line. Anything else keeps its recorded
 * role, or says the type is not confirmed rather than leaving it blank.
 */
export function contactLineParts(input: {
  kind: "phone" | "email";
  roles: string[];
  names?: string[];
  sources: ContactSource[];
  origins?: string[];
  ownerNames?: string[];
  website?: string | string[] | null;
}): ContactLineParts {
  const noun = input.kind === "phone" ? "phone" : "email";
  const Noun = input.kind === "phone" ? "Phone" : "Email";
  const source = plainContactSource(input.sources, input.origins, input.website);
  const names = input.names ?? [];
  let type = contactTypeLabel(input.roles);
  if (type !== "Unverified" && names.some(name => (input.ownerNames ?? []).some(owner => sameName(name, owner)))) type = "Owner";
  if (!type && !names.length && !input.roles.length && (source === "Google Maps" || source === "Business website")) type = "Business";
  if (type === "Unverified") return { type, title: `${Noun} · role not verified`, source };
  if (type) return { type, title: `${type} ${noun}`, source };
  const role = contactRolePresentation(input.roles).label;
  return { type, title: role ? `${role} ${noun}` : `${Noun} · contact type not confirmed`, source };
}
