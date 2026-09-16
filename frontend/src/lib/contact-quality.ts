import { attributeContacts } from "@/lib/contact-attribution";
import { collectNormalizedPersonContacts, safeJsonArray, UNKNOWN_PERSON_NAME } from "@/lib/person-contacts";

type Input = { owner_from_filing?: boolean; people?: unknown; phone_numbers?: unknown; emails?: unknown };
const official = /(^|[^a-z])(business[ _-]?license|abc|fbn|sos|secretary of state|liquor[ _-]?license|filing|dbpr|comptroller)([^a-z]|$)/i;
export function isDecisionMakerRole(roles: string[]): boolean {
  const text = roles.join(" ").replace(/_/g, " ");
  return !/property|landlord|registered agent|contractor|architect|applicant/i.test(text) && /\b(owner|operator|founder|proprietor|partner)\b/i.test(text);
}
export function contactQuality(input: Input) {
  const people = collectNormalizedPersonContacts(input);
  const owners = people.filter(p => p.name !== UNKNOWN_PERSON_NAME && !p.normalization_warnings?.includes("entity_name") && isDecisionMakerRole([...(p.roles || []), p.role || ""]));
  // Require named decision-maker evidence, never a filing attached elsewhere on the lead.
  const ownerFromFiling = input.owner_from_filing ?? safeJsonArray(input.people).some(raw => {
    const p = collectNormalizedPersonContacts({people:[raw]})[0];
    if (!p || p.name === UNKNOWN_PERSON_NAME || p.normalization_warnings?.includes("entity_name") || !isDecisionMakerRole([...(p.roles || []),p.role || ""])) return false;
    return official.test([...(p.sources || []), ...(p.contact_sources || []), p.source_type || "", ...(p.attribution_sources || []).map(s => s.label)].join(" "));
  });
  const channels = attributeContacts(input);
  const businessOnly = channels.length > 0 && channels.every(c => c.names.length === 0 && c.roles.length > 0 && c.roles.every(r => /^(business|business contact|business phone|business email|restaurant|general business)$/i.test(r.replace(/_/g, " "))));
  const hasDirect = channels.length > 0 || people.some(p => p.phone || p.email || p.phone_numbers?.length || p.emails?.length);
  return { ownerIdentified: owners.length > 0 || ownerFromFiling, ownerFromFiling, label: ownerFromFiling ? "Owner identified · filing" : owners.length ? "Owner identified" : businessOnly ? "Business contact only" : hasDirect ? "Contact available · check role" : people.length ? "Named contact · no phone/email" : "No direct contact yet", tone: owners.length ? "text-emerald-700" : hasDirect ? "text-sky-700" : "text-gray-500" };
}
