import { isPipelineSourceSlug } from "@/lib/restaurant-contacts";
import type { ContactSource } from "@/lib/contact-attribution";
import { isNoLinkUrl } from "@/lib/customer-source-links";

const unspecified = /^(unknown(?: contact| person)?|contact(?: type unknown)?|business|agent|n\/?a|none|unassigned)$/i;
const externalRole = /\b(city|county|municipal|planner|planning|plan review|permit|applicant|licensed professional|consultant|contractor|architect|engineer|landlord|property owner|development partner|project partner|registered agent|agent for service of process|authorized agent employee|filing agent|filing contact)\b/i;
const uncertainRole = /\b(likely|inferred|possible|potential|unverified|suspected)\b/i;

/** Explicit role limits are evidence, not disposable formatting. */
export interface ContactRoleContext {
  role_verified?: boolean;
  owner_verified?: boolean;
  role_scope?: string | null;
  location_scope?: string | null;
  notes?: string | null;
  source_quote?: string | null;
}

export function contactRoleQualification(roles: string[], context: ContactRoleContext = {}) {
  const roleText = roles.join(" ").replace(/_/g, " ");
  const text = [roleText, context.notes, context.source_quote].filter(Boolean).join(" ");
  const historical = /\b(historical|former|previous|ex[- ](?:owner|founder|operator))\b|\bin\s*(?:19|20)\d{2}\b/i.test(roleText);

  const brandScope = /\b(brand|group|corporate)[ /-]*(?:level|scope)|\bbrand\/group\b/i.test(roleText)
    || /\b(brand|group|corporate)\b/i.test([context.role_scope, context.location_scope].join(" ").replace(/_/g, " "));

  const unconfirmed = uncertainRole.test(roleText) || /\b(?:ownership|owner|role|relationship)\s+(?:is\s+)?(?:unconfirmed|not (?:independently )?(?:confirmed|verified|implied|established))\b/i.test(text);

  // A reviewed owner/founder is the owner, including one verified for the
  // brand rather than a particular door. No scope caveats for them.
  const reviewedOwner = context.role_verified === true && context.owner_verified === true
    && !historical && !unconfirmed
    && !externalRole.test(roleText) && /\b(owner|founder|operator|proprietor)\b/i.test(roleText);

  const qualified = context.role_verified === false || historical || (brandScope && !reviewedOwner) || unconfirmed;

  const note = reviewedOwner ? ""
    : [historical ? "Historical role" : "", brandScope ? "Brand/group scope" : "", qualified ? "Current location role unconfirmed" : ""].filter(Boolean).join(" · ");

  // What the contact card says: stated limits only, never "unconfirmed" hedges.
  const displayNote = [historical ? "Historical role" : "", brandScope && !reviewedOwner ? "Brand-level role" : ""].filter(Boolean).join(" · ");

  return { qualified, historical, brandScope, reviewedOwner, note, displayNote };
}

/** Role labels describe the evidence; they never infer ownership from a filing. */
export function contactRolePresentation(rawRoles: string[], context: ContactRoleContext = {}) {
  const qualification = contactRoleQualification(rawRoles, context);

  const roles = Array.from(new Set(rawRoles.flatMap((role) => {
    if (isPipelineSourceSlug(role)) return [];
    const parts = (qualification.qualified || uncertainRole.test(role.replace(/_/g, " "))) ? [role] : role.split(/[;,/|]/);

    return parts.flatMap((part) => {
      const label = part.replace(/_/g, " ").replace(/\s+/g, " ").trim();

      return label && !unspecified.test(label) ? [label] : [];
    });
  })));

  const displayRoles = roles.filter((role, index) =>
    roles.findIndex(candidate => candidate.toLowerCase() === role.toLowerCase()) === index
    && !(role.toLowerCase() === "contractor" && roles.some(candidate => /^general contractor$/i.test(candidate)))
    && !(role.toLowerCase() === "filing contact" && roles.some(candidate => /^permit filing contact$/i.test(candidate))));

  const agentOnly = rawRoles.some(role => /^agent$/i.test(role.trim())) && roles.length === 0;
  const operator = !qualification.qualified && roles.some(role => !externalRole.test(role) && !uncertainRole.test(role) && /\b(owner|founder|operator|managing member)\b/i.test(role));
  const external = !operator && (agentOnly || roles.some(role => externalRole.test(role) || /not an outreach contact|other location/i.test(role)));

  return {
    label: displayRoles.map(role => role === role.toUpperCase() && role.length > 4 ? role.toLowerCase() : role)
      .map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(" · ") || (agentOnly ? "Agent listed in source" : ""),
    external,
    uncertain: qualification.qualified,
    // No hedge text on the card: the amber role label already marks a non-owner.
    note: external ? "" : qualification.note,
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

  return `${kind === "phone" ? "Phone" : "Email"} available`;
}

function siteHost(url: string | null | undefined): string | null {
  if (isNoLinkUrl(url)) return null;

  try { return url ? new URL(url).hostname.replace(/^www\./, "") : null; } catch { return null; }
}

/**
 * The words for a cited source. A government record keeps its record title and
 * Google Maps its name; any other linked page is just its site ("thelocolemon.com"),
 * not a page title or a generic "Public web".
 */
export function contactSourceLabel(source: ContactSource): string {
  try {
    const url = source.url ? new URL(source.url) : null;

    if (url && /(^|\.)myfloridalicense\.com$/i.test(url.hostname)) {
      return /\/HR_plan_review\.csv$/i.test(url.pathname) ? "Florida DBPR plan review" : "Florida DBPR";
    }
  } catch { /* preserve the recorded source below */ }

  const kind = sourceKind(source);

  if (kind === "Google Maps") return "Google Maps";
  const host = siteHost(source.url);

  if (host && kind !== "public record") return host;

  // A filing mirror / lead seller (NO_LINK_HOSTS) gets no link and no host name.
  if (kind === "directory" || isNoLinkUrl(source.url)) return "Business directory";

  if (/^(official website|business website|website)$/i.test(source.label.trim())) return "Website";

  return source.label;
}

/** A generic source word ("Public web", "Web search") names its site when one is linked. */
export function sourceWord(label: string, url?: string | null): string {
  return /^(public web|web search)$/i.test(label.trim()) ? siteHost(url) ?? label : label;
}

export type PlainContactSource =
  | "Secretary of State filing" | "Liquor license" | "Health permit" | "Building permit"
  | "Business filing" | "Public record" | "Google Maps" | "Instagram" | "Press"
  | "Business website" | "Web search" | "Contact lookup" | "Public web";

// First match wins, so specific records come before the generic search lanes
// that found them (`contact_enrichment_v1:ca_sos` is a Secretary of State filing).
const PLAIN_SOURCE_RULES: [RegExp, PlainContactSource][] = [
  [/\b(pdl|peopledatalabs|searchbug|trestle|provider lookup|skiptrace|verified contact lookup)\b/, "Contact lookup"],
  [/\b(ca sos|in sos|sos|secretary of state|bizfile\w*|statement of information)\b/, "Secretary of State filing"],
  [/\b(abc|abc\.ca\.gov|tabc|liquor|alcohol|beer permit|sla\.ny\.gov)\b/, "Liquor license"],
  [/\b(health\w*|dph|deh|dehq|ehs|food plan check|dbpr|plan review|food permit)\b/, "Health permit"],
  [/\b(building\w*|accela|energov|hansen|trade permits?|permit center)\b/, "Building permit"],
  [/\b(business licen[cs]es?|business filings?|business registration|registered business|business entity|franchise tax|fbn|fictitious business|sales tax|comptroller|hdl|filing)\b/, "Business filing"],
  [/\b(permits?|licen[cs]es?|public records?|government record|planning|entitlement|trademark|uspto)\b/, "Public record"],
  [/\b(google maps|google listing|gmaps)\b/, "Google Maps"],
  [/\binstagram\b/, "Instagram"],
  [/\b(press|media feed|article|news|eater|whatnow|patch)\b/, "Press"],
  [/\b(web presence|official website|business website|operator site|website)\b/, "Business website"],
  [/\b(contact search|contact enrichment|web research|web search|web lookup|serper|gemini)\b/, "Web search"],
];

export function plainSourceFromText(value: string): PlainContactSource | null {
  const text = value.toLowerCase().replace(/[_:/|-]+/g, " ");

  return PLAIN_SOURCE_RULES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

function plainSourceFromLink(source: ContactSource, website?: string | string[] | null): PlainContactSource | "directory" | null {
  const kind = sourceKind(source, website);

  if (kind === "directory") return "directory";

  if (kind === "Google Maps") return "Google Maps";

  if (kind === "website") return "Business website";
  let host = "";

  try { if (source.url) host = new URL(source.url).hostname.toLowerCase(); } catch { /* label only */ }

  // Without a link the label is our own provenance wording ("ABC license").
  if (!host) return plainSourceFromText(source.label);

  if (/(^|\.)instagram\.com$/.test(host)) return "Instagram";

  if (/(^|\.)(eater\.com|whatnow\.com|patch\.com)$/.test(host)) return "Press";

  // A government page title names the record type; other page titles name the business.
  if (kind === "public record") return plainSourceFromText(source.label) ?? "Public record";

  return null;
}

/**
 * One plain-word answer to "where did this come from?" for a phone, email or
 * owner. Recorded links win over stored slugs; a directory page never passes
 * as the business's own site. Null only when nothing was recorded at all.
 */
export function plainContactSource(
  sources: ContactSource[],
  origins: string[] = [],
  website?: string | string[] | null,
): PlainContactSource | null {
  const fromLinks = sources.map(source => plainSourceFromLink(source, website));
  const specific = fromLinks.find((kind): kind is PlainContactSource => !!kind && kind !== "directory" && kind !== "Public record" && kind !== "Public web");

  if (specific) return specific;

  if (fromLinks.includes("directory")) return "Public web";
  const fromOrigins = origins.map(plainSourceFromText).find(Boolean);

  // Research may discover an official record; the linked government record
  // remains the evidence source, rather than the search that found it.
  if (fromLinks.includes("Public record") && (!fromOrigins || ["Web search", "Public web", "Contact lookup", "Business website"].includes(fromOrigins))) return "Public record";

  // A stored "official website" tag is not proof: a linked page must match a verified site.
  if (fromOrigins === "Business website" && sources.some(source => source.url)) return "Public web";

  if (fromOrigins) return fromOrigins;

  if (fromLinks.includes("Public record")) return "Public record";

  return sources.length || origins.length ? "Public web" : null;
}
