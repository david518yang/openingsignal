/**
 * Who a person, phone or email on a lead is, and where it came from, as the
 * backend labels it.
 *
 * Backend `scripts/lib/contact_roles.py` (`label_lead_contacts`, openingsignal_backend
 * PR #1093) stores on every people[] / phone_numbers[] / emails[] entry:
 *   role_class       one of CONTACT_ROLE_CLASSES
 *   role_confidence  0-1
 *   role_basis       the rule that decided it ("record_field:health_plan_check.requester")
 *   provenance       { source_type, source_label, source, source_url, record_id, source_field }
 * and holds a non-owner at confidence >= 0.7 with `is_outreach_contact=false`.
 *
 * Rows written before that deploy carry none of these keys: every reader here
 * returns null for them and callers keep their older role inference.
 */

export const CONTACT_ROLE_CLASSES = [
  "owner", "operator", "principal", "registered_agent", "filer", "applicant",
  "expediter", "architect", "contractor", "landlord", "realtor", "press_mention",
  "prior_tenant", "business_line", "unknown",
] as const;

export type ContactRoleClass = (typeof CONTACT_ROLE_CLASSES)[number];

const ROLE_CLASS_SET: ReadonlySet<string> = new Set(CONTACT_ROLE_CLASSES);

/** backend contact_roles.OWNER_CLASSES: the person a rep should call. */
export const OWNER_ROLE_CLASSES: ReadonlySet<ContactRoleClass> = new Set<ContactRoleClass>(["owner", "operator", "principal"]);

/**
 * Clear non-owners: backend contact_roles.HOLD_CLASSES (held from outreach at
 * confidence >= 0.7). A paid person lookup never runs on them, whatever the
 * confidence: a people-search on the architect, the agent service, the
 * expediter, the landlord or the prior tenant buys that person's phone, not
 * the owner's. Owner, operator, principal, unknown and press_mention stay
 * enrichable (a chef an article names is often the owner).
 */
export const NON_OWNER_ROLE_CLASSES = new Set<ContactRoleClass>([
  "registered_agent", "filer", "applicant", "expediter", "architect", "contractor",
  "landlord", "realtor", "prior_tenant",
]);

/** Same threshold as backend contact_roles.HOLD_MIN_CONFIDENCE. */
export const ROLE_CONFIDENT_AT = 0.7;

const PERSON_LABELS: Record<ContactRoleClass, string> = {
  owner: "Owner",
  operator: "Operator",
  principal: "Officer / member (filing)",
  registered_agent: "Registered agent",
  filer: "Filing signer",
  applicant: "Permit applicant",
  expediter: "Permit expediter",
  architect: "Architect / designer",
  contractor: "Contractor",
  landlord: "Landlord",
  realtor: "Realtor / broker",
  press_mention: "Named in press",
  prior_tenant: "Prior tenant",
  business_line: "Business",
  unknown: "Unverified",
};

export interface ContactProvenance {
  sourceType: string | null;
  /** Backend plain label ("Secretary of State filing", "Health permit"). */
  sourceLabel: string | null;
  source: string | null;
  url: string | null;
  recordId: string | null;
  field: string | null;
}

export interface ContactRole {
  roleClass: ContactRoleClass;
  confidence: number | null;
  basis: string | null;
  provenance: ContactProvenance | null;
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function httpUrl(value: unknown): string | null {
  const candidate = text(value);

  if (!candidate || !/^https?:\/\//i.test(candidate)) return null;

  try {
    const url = new URL(candidate);

    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

/** The backend `provenance` object, or null when absent or empty. */
export function readContactProvenance(value: unknown): ContactProvenance | null {
  const raw = record(value);

  if (!raw) return null;

  const out: ContactProvenance = {
    sourceType: text(raw.source_type),
    sourceLabel: text(raw.source_label),
    source: text(raw.source),
    url: httpUrl(raw.source_url),
    recordId: text(raw.record_id),
    field: text(raw.source_field),
  };

  return Object.values(out).some(Boolean) ? out : null;
}

export function isContactRoleClass(value: unknown): value is ContactRoleClass {
  return typeof value === "string" && ROLE_CLASS_SET.has(value);
}

/** Role label fields of one stored entry; null for rows the backend has not labelled. */
export function readContactRole(entry: unknown): ContactRole | null {
  const raw = record(entry);

  if (!raw || !isContactRoleClass(raw.role_class)) return null;

  const confidence = typeof raw.role_confidence === "number" && Number.isFinite(raw.role_confidence)
    ? raw.role_confidence : null;

  return {
    roleClass: raw.role_class,
    confidence,
    basis: text(raw.role_basis),
    provenance: readContactProvenance(raw.provenance),
  };
}

/** The stored keys, copied verbatim, for normalizers that rebuild entries. */
export function contactRoleFields(raw: Record<string, unknown> | null | undefined): {
  role_class?: ContactRoleClass;
  role_confidence?: number;
  role_basis?: string;
  role_filled?: string[];
  provenance?: Record<string, unknown>;
} {
  if (!raw || !isContactRoleClass(raw.role_class)) return {};

  return {
    role_class: raw.role_class,
    ...(typeof raw.role_confidence === "number" ? { role_confidence: raw.role_confidence } : {}),
    ...(text(raw.role_basis) ? { role_basis: text(raw.role_basis)! } : {}),
    ...(Array.isArray(raw.role_filled) ? { role_filled: raw.role_filled.filter((v): v is string => typeof v === "string") } : {}),
    ...(record(raw.provenance) ? { provenance: record(raw.provenance)! } : {}),
  };
}

export function isOwnerRoleClass(roleClass: ContactRoleClass | null | undefined): boolean {
  return Boolean(roleClass && OWNER_ROLE_CLASSES.has(roleClass));
}

/** True when the backend says the class itself is uncertain (below the hold threshold). */
export function isUncertainRole(role: Pick<ContactRole, "roleClass" | "confidence">): boolean {
  return role.roleClass !== "unknown" && role.roleClass !== "press_mention" && role.confidence !== null && role.confidence < ROLE_CONFIDENT_AT;
}

/** "Owner", "Permit applicant", "Landlord", "Prior tenant", "Unverified". */
export function contactRoleLabel(role: Pick<ContactRole, "roleClass">): string {
  return PERSON_LABELS[role.roleClass];
}

/**
 * Title for a phone or email: "Owner phone", "Business email", "Shared/expediter
 * line", or plain "Phone" when the recipient is not settled. A line on several unrelated leads
 * (`role_basis = shared_line`) is said to be shared, whatever its class.
 */
export function contactChannelRoleTitle(role: Pick<ContactRole, "roleClass" | "basis">, kind: "phone" | "email"): string {
  const noun = kind === "phone" ? "phone" : "email";

  if (role.roleClass === "expediter" || (role.basis === "shared_line" && role.roleClass !== "business_line"))
    return kind === "phone" ? "Shared/expediter line" : "Shared/expediter email";

  if (role.basis === "shared_line") return kind === "phone" ? "Shared line (several businesses)" : "Shared email (several businesses)";

  if (role.roleClass === "unknown") return kind === "phone" ? "Phone" : "Email";

  if (role.roleClass === "prior_tenant") return `Prior tenant / other business ${noun}`;

  return `${PERSON_LABELS[role.roleClass]} ${noun}`;
}

export type ContactFrom = { label: string; url: string | null };

/**
 * Short "from: <source>" for an entry. The backend provenance wins; older rows
 * fall back to the caller's best recorded source. Null when nothing is known.
 */
export function contactFrom(provenance: ContactProvenance | null, fallback?: ContactFrom | null): ContactFrom | null {
  if (provenance) {
    // A generic web word names the site it links to.
    const generic = !provenance.sourceLabel || /^(public web|web search)$/i.test(provenance.sourceLabel.trim());
    const label = (generic && provenance.url ? hostLabel(provenance.url) : null) ?? provenance.sourceLabel;

    if (label) return { label, url: provenance.url ?? fallback?.url ?? null };
  }

  return fallback ?? null;
}

function hostLabel(url: string): string | null {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}

export type EnrichDecision =
  | { allowed: true }
  | { allowed: false; reason: "non_owner_role"; roleClass: ContactRoleClass };

/** Paid Enrich never runs on a clear non-owner; unlabelled rows keep the older rules. */
export function enrichDecisionForRole(entry: { role_class?: unknown }): EnrichDecision {
  if (!isContactRoleClass(entry.role_class) || !NON_OWNER_ROLE_CLASSES.has(entry.role_class)) return { allowed: true };

  return { allowed: false, reason: "non_owner_role", roleClass: entry.role_class };
}
