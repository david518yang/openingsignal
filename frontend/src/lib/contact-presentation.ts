import { isPipelineSourceSlug } from "@/lib/restaurant-contacts";
import type { ContactSource } from "@/lib/contact-attribution";

const unspecified = /^(unknown(?: contact| person)?|contact(?: type unknown)?|business|agent|n\/?a|none|unassigned)$/i;
const externalRole = /\b(city|county|municipal|planner|planning|plan review|permit|applicant|licensed professional|consultant|contractor|architect|engineer|landlord|property owner|development partner|project partner|registered agent|agent for service of process|authorized agent employee|filing agent|filing contact)\b/i;
const uncertainRole = /\b(likely|inferred|possible|potential|unverified|suspected)\b/i;

/** Role labels describe the evidence; they never infer ownership from a filing. */
export function contactRolePresentation(rawRoles: string[]) {
  const roles = Array.from(new Set(rawRoles.filter(role => !isPipelineSourceSlug(role)).flatMap(role => uncertainRole.test(role.replace(/_/g, " ")) ? [role] : role.split(/[;,/|]/)).map(role => role.replace(/_/g, " ").replace(/\s+/g, " ").trim())
    .filter(role => role && !unspecified.test(role))));
  const displayRoles = roles.filter((role, index) =>
    roles.findIndex(candidate => candidate.toLowerCase() === role.toLowerCase()) === index
    && !(role.toLowerCase() === "contractor" && roles.some(candidate => /^general contractor$/i.test(candidate)))
    && !(role.toLowerCase() === "filing contact" && roles.some(candidate => /^permit filing contact$/i.test(candidate))));
  const agentOnly = rawRoles.some(role => /^agent$/i.test(role.trim())) && roles.length === 0;
  const operator = roles.some(role => !externalRole.test(role) && !uncertainRole.test(role) && /\b(owner|founder|operator|managing member)\b/i.test(role));
  const external = !operator && (agentOnly || roles.some(role => externalRole.test(role) || /not an outreach contact|other location/i.test(role)));
  return {
    label: displayRoles.map(role => role === role.toUpperCase() && role.length > 4 ? role.toLowerCase() : role)
      .map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(" · ") || (agentOnly ? "Agent listed in source" : ""),
    external,
    uncertain: roles.some(role => uncertainRole.test(role)),
    note: external ? "Operator relationship not confirmed" : "",
  };
}

function sourceKind(source: ContactSource, website?: string | string[] | null): string | null {
  let url: URL | null = null;
  try { if (source.url) url = new URL(source.url); } catch { /* no usable link */ }
  const label = source.label.toLowerCase();
  // Directory pages may have been incorrectly marked official_website upstream.
  if (url && (/(^|\.)glaaacc\.org$/i.test(url.hostname) || /\/list\/member\//i.test(url.pathname))) return "directory";
  if (/chamber|directory/i.test(label)) return "directory";
  if (url && /(^|\.)(google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl)$/i.test(url.hostname)) return "Google Maps";
  if (/google maps|google listing/i.test(label)) return "Google Maps";
  if (url && /(^|\.)myfloridalicense\.com$/i.test(url.hostname)) return "public record";
  if ((url && /\.(gov|gov\.[a-z]{2})$/i.test(url.hostname)) || /license|licence|permit|filing|secretary of state|public record/i.test(label)) return "public record";
  if (url && website) for (const verified of (Array.isArray(website) ? website : [website])) {
    try { if (url.hostname.replace(/^www\./, "") === new URL(verified).hostname.replace(/^www\./, "")) return "website"; } catch { /* invalid stored URL */ }
  }
  return null;
}

export function contactChannelLabel(kind: "phone" | "email", sources: ContactSource[], website?: string | string[] | null) {
  const noun = kind === "phone" ? "Number" : "Email";
  const origin = sources.map(source => sourceKind(source, website)).find(Boolean);
  if (origin) return `${noun} from ${origin}`;
  return sources.length ? `${noun} listed in source` : `${kind === "phone" ? "Number" : "Email"} · source not recorded`;
}

export function contactSourceLabel(source: ContactSource): string {
  try {
    const url = source.url ? new URL(source.url) : null;
    if (url && /(^|\.)myfloridalicense\.com$/i.test(url.hostname)) {
      return /\/HR_plan_review\.csv$/i.test(url.pathname) ? "Florida DBPR plan review" : "Florida DBPR";
    }
  } catch { /* preserve the recorded source below */ }
  const kind = sourceKind(source);
  if (kind === "directory") return "Business directory";
  if (kind === "Google Maps") return "Google Maps";
  if (/^(official website|business website|website)$/i.test(source.label.trim())) {
    try { if (source.url) return new URL(source.url).hostname.replace(/^www\./, ""); } catch { /* neutral fallback */ }
    return "Website source not verified";
  }

  // Long legal entity titles describe the subject, not the provenance.
  if (/\b(llc|inc\.?|dba)\b/i.test(source.label) && source.url) {
    try { return new URL(source.url).hostname.replace(/^www\./, ""); } catch { /* preserve label */ }
  }
  return source.label;
}
