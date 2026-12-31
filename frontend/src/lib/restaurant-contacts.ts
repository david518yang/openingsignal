import { articleHostFromUrl } from "@/lib/article-source";
import { contactRoleFields, isContactRoleClass, type ContactRoleClass } from "@/lib/contact-roles";
import { isDialablePhone, isRejectedPhone, nationalDigits, publishablePhones, type PhoneObservation } from "@/lib/phone-gate";

/** Backend role label carried on a channel (contact_roles.label_channel); absent on older rows. */
type ChannelRoleFields = {
  role_class?: ContactRoleClass;
  role_confidence?: number;
  role_basis?: string;
  role_filled?: string[];
  provenance?: Record<string, unknown>;
};

export type RestaurantEmail = ChannelRoleFields & {
  company_name?: string | null;
  role?: string | null;
  roles?: string[];
  contact_type?: string | null;
  location_scope?: string | null;
  is_outreach_contact?: boolean;
  attribution_sources?: (Record<string, unknown> & {url: string | null; label: string})[];
  address?: string | null;
  source?: string | null;
  sources?: string[];
  person_name?: string | null;
  notes?: string | null;
  source_url?: string | null;
  source_title?: string | null;
  source_type?: string | null;
  verification_status?: string | null;
  evidence_id?: string | null;
  source_field?: string | null;
  role_evidence?: Record<string, unknown>[];
};

export type RestaurantPhoneNumber = ChannelRoleFields & {
  company_name?: string | null;
  role?: string | null;
  roles?: string[];
  contact_type?: string | null;
  location_scope?: string | null;
  is_outreach_contact?: boolean;
  attribution_sources?: {url: string | null; label: string}[];
  number: string;
  source?: string | null;
  sources?: string[];
  person_name?: string | null;
  notes?: string | null;
  source_url?: string | null;
  source_title?: string | null;
  source_type?: string | null;
  verification_status?: string | null;
};

type RawEmail = {
  company_name?: unknown;
  role?: unknown;
  roles?: unknown;
  contact_type?: unknown;
  location_scope?: unknown;
  is_outreach_contact?: unknown;
  address?: unknown;
  email?: unknown;
  source?: unknown;
  sources?: unknown;
  attribution_sources?: unknown;
  name?: unknown;
  full_name?: unknown;
  person_name?: unknown;
  person?: unknown;
  notes?: unknown;
  label?: unknown;
  type?: unknown;
  source_url?: unknown;
  source_title?: unknown;
  source_type?: unknown;
  verification_status?: unknown;
  evidence_id?: unknown;
  source_field?: unknown;
  role_evidence?: unknown;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/** Pipeline run tags like `web_check_20260823` — not a place a rep can visit. */
export function isSyntheticWebCheckSource(value: unknown): boolean {
  if (typeof value !== "string") return false;

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  return normalized === "web_check" || normalized.startsWith("web_check_");
}

/**
 * Discovery / overlay identifiers. Title-casing them produced customer copy
 * like "Atlanta Metro Preopen Sources V1". Named portals stay mapped; these
 * slugs are not a place a rep can visit.
 */
export function isPipelineSourceSlug(value: unknown): boolean {
  if (typeof value !== "string") return false;

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  if (!normalized) return false;

  if (isSyntheticWebCheckSource(normalized)) return true;

  if (/preopen_sources|_sources_v\d+$/.test(normalized)) return true;

  if (/(^|_)(pipeline|overlay|enrichment_run)(_|$)/.test(normalized)) return true;

  return false;
}

// Some legacy/hard-locked rows store {email, person, label} or {email, type}.
// Map either to the canonical {address, person_name, notes, source} shape.
function coerceEmail(raw: unknown): RestaurantEmail | null {
  if (typeof raw === "string") raw = {address: raw};

  if (!raw || typeof raw !== "object") return null;
  const r = raw as RawEmail;
  const address = asString(r.address) ?? asString(r.email);

  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim())) return null;

  return {
    // Retain explicit provenance aliases (source_urls, source_record_url,
    // source_field, citation roles/notes) before canonicalizing known fields.
    ...(raw as Record<string, unknown>),
    address: address.trim(),
    ...(asString(r.company_name) ? {company_name: asString(r.company_name)} : {}),
    role: asString(r.role),
    roles: normalizeSourceList(r.roles),
    contact_type: asString(r.contact_type),
    location_scope: asString(r.location_scope),
    is_outreach_contact: typeof r.is_outreach_contact === "boolean" ? r.is_outreach_contact : undefined,
    attribution_sources: parseArray(r.attribution_sources).flatMap(value => {
      const source = asRecord(value);

      return source ? [{...source, url: asString(source.url) ?? asString(source.source_url), label: asString(source.label) || ""}] : [];
    }),
    person_name: asString(r.person_name) ?? asString(r.person) ?? asString(r.name) ?? asString(r.full_name),
    source: asString(r.source),
    sources: normalizeSourceList(r.sources,r.source),
    notes: asString(r.notes) ?? asString(r.label) ?? asString(r.type),
    source_url: asString(r.source_url),
    source_title: asString(r.source_title),
    ...contactRoleFields(asRecord(raw)),
    source_type: asString(r.source_type),
    verification_status: asString(r.verification_status),
    evidence_id: asString(r.evidence_id),
    source_field: asString(r.source_field),
    role_evidence: Array.isArray(r.role_evidence) ? r.role_evidence.filter((claim): claim is Record<string, unknown> => asRecord(claim) !== null) : undefined,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;

  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

const NON_PHONE_NUMBER_LABELS = new Set([
  "n a",
  "na",
  "no contact",
  "no contact available",
  "no phone",
  "no phone number",
  "none",
  "not available",
  "unavailable",
  "unknown",
]);

export function normalizePhoneNumberText(value: unknown): string | null {
  const number = cleanString(value);

  if (!number) return null;

  const labelKey = number.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  if (NON_PHONE_NUMBER_LABELS.has(labelKey)) return null;

  return isDialablePhone(number) ? number : null;
}

function phoneKey(value: string): string {
  return value.replace(/\D/g, "");
}

function normalizeSourceList(...values: unknown[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const rows = Array.isArray(value) ? value : [value];

    for (const row of rows) {
      const source = cleanString(row);

      if (!source) continue;
      const key = source.toLowerCase();

      if (seen.has(key)) continue;
      seen.add(key);
      output.push(source);
    }
  }

  return output;
}

export function normalizeEmails(raw: unknown): RestaurantEmail[] {
  if (!raw) return [];

  const arr =
    typeof raw === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(raw);

            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })()
      : Array.isArray(raw)
      ? raw
      : [];

  return arr
    .map(coerceEmail)
    .filter((e): e is RestaurantEmail => e !== null);
}

/** Explicit saved exclusions, never ordinary uncertainty or a mailbox name. */
export function isExcludedEmail(email: RestaurantEmail): boolean {
  return email.is_outreach_contact === false
    || /^other[ _-]location$/i.test(email.location_scope?.trim() || "")
    || /^(held|rejected|revoked|superseded|candidate|conflict)(?:$|[ _-])/i.test(email.verification_status?.trim() || "");
}

function emailProofUrls(email: RestaurantEmail): string[] {
  return [email.source_url, ...(email.attribution_sources || []).map(source => source.url)].flatMap(value => {
    try {
      const url = new URL(value || "");

      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return [];
      url.hash = "";
      url.protocol = "https:"; // http/https aliases are not independent proof

      for (const key of Array.from(url.searchParams.keys())) {
        if (/^utm_|^(gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
      }

      url.hostname = url.hostname.replace(/^www\./i, "");
      url.pathname = url.pathname.replace(/\/+$/, "") || "/";

      return [url.href];
    } catch { return []; }
  });
}

/** A rejection of a person association need not reject a separately proved business inbox. */
function independentBusinessEmail(email: RestaurantEmail, rejected: RestaurantEmail): boolean {
  if (!rejected.person_name || email.person_name || email.is_outreach_contact !== true
    || email.verification_status?.trim().toLowerCase() !== "verified"
    || !/^(business|business_contact|business_email|brand_hq|brand|corporate)$/i.test(email.contact_type || "")) return false;
  const roles = [email.role, ...(email.roles || [])].filter((role): role is string => Boolean(role));

  if (roles.some(role => !/^(business(?:[ _](?:contact|email|inquiries))?|general[ _]inquiries|brand(?:[ _]hq)?|corporate)$/i.test(role))) return false;
  const rejectedUrls = new Set(emailProofUrls(rejected));

  // Both observations need their own recorded proof. A new flag on an
  // untraced duplicate or the same rejected page cannot manufacture clearance.
  return rejectedUrls.size > 0 && emailProofUrls(email).some(url => !rejectedUrls.has(url));
}

/** Active channels only; normalization above remains lossless for audit/context. */
export function normalizeOutreachEmails(raw: unknown): RestaurantEmail[] {
  const emails = normalizeEmails(raw);
  const rejected = emails.filter(isExcludedEmail);

  return emails.filter(email => !isExcludedEmail(email) && rejected
    .filter(candidate => candidate.address?.trim().toLowerCase() === email.address?.trim().toLowerCase())
    .every(candidate => independentBusinessEmail(email, candidate)));
}

const WEBSITE_NOTE_RE = /^website:\s*https?:\/\//i;
const HTTP_URL_RE = /https?:\/\/[^\s"'<>]+/i;
const AGENTIC_NOTE_RE = /^agentic_contact_search:\s*(https?:\/\/.+)/i;

const GENERIC_NOTE_LABELS = new Set([
  "web research",
  "web research finding",
  "agentic_contact_search",
  "agentic contact search",
  "gemini contact enrichment",
  "web search",
  "website",
  "scraped page",
]);

function extractUrlFromNotes(notes: string | null | undefined): string | null {
  const value = cleanString(notes);

  if (!value) return null;
  const websiteMatch = value.match(/^website:\s*(https?:\/\/.+)/i);

  if (websiteMatch?.[1]) return websiteMatch[1].trim();
  const agenticMatch = value.match(AGENTIC_NOTE_RE);

  if (agenticMatch?.[1]) return agenticMatch[1].trim();
  const httpMatch = value.match(HTTP_URL_RE);

  return httpMatch?.[0] ?? null;
}

function provenanceFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (host.includes("instagram.com")) {
      if (path.includes("/p/") || path.includes("/reel/")) return "Instagram post";

      return "Instagram profile";
    }

    if (host.includes("facebook.com") || host.includes("fb.com")) {
      if (path.includes("/posts/") || path.includes("/reel/")) return "Facebook post";

      return "Facebook page";
    }

    if (host.includes("yelp.com")) return "Yelp listing";

    if (host.includes("google.com") && path.includes("/maps")) return "Google Maps";

    if (host.includes("maps.google")) return "Google Maps";

    if (host.includes("tiktok.com")) return "TikTok";

    if (host.includes("linkedin.com")) return "LinkedIn";

    if (host.includes("tripadvisor.")) return "TripAdvisor";

    if (host.includes("opentable.com")) return "OpenTable";

    if (host.includes("doordash.com")) return "DoorDash";

    if (host.includes("ubereats.com")) return "Uber Eats";

    if (host.includes("indeed.com")) return "Indeed job post";

    if (host.includes("craigslist.org")) return "Craigslist post";

    if (host.includes("abc.ca.gov")) return "ABC license";

    if (host.includes("bizfileonline.sos.ca.gov")) return "CA Secretary of State";

    if (host.includes("data.lacity.org")) return "LA City permit record";

    if (host.includes("sla.ny.gov")) return "NY liquor license";

    if (host.includes("eater.com") || host.includes("whatnow.com") || host.includes("patch.com")) {
      return "Press article";
    }

    if (host.endsWith(".gov")) return "Government record";

    if (/\.(pdf|doc|docx)(\?|$)/i.test(path)) return "Public document";

    return host;
  } catch {
    return null;
  }
}

function provenanceFromSource(source: string, notes?: string | null): string | null {
  if (isSyntheticWebCheckSource(source)) return null;

  const host = articleHostFromUrl(source);

  if (host) return host;

  const normalized = source.trim().toLowerCase();
  const notesLower = (notes || "").trim().toLowerCase();

  if (normalized.startsWith("web_presence")) return "Official website";

  if (normalized.startsWith("google_maps")) return "Google Maps";

  if (normalized.startsWith("dekalb_hansen")) return "DeKalb County Hansen";

  if (normalized.startsWith("atlanta_accela")) return "Atlanta Accela";

  if (normalized.includes("tabc")) return "TABC";

  if (normalized.includes("healthspace")) return "HealthSpace";

  if (normalized.includes("sales_tax") || normalized.includes("comptroller")) {
    return "Sales tax permit";
  }

  if (normalized.startsWith("abc_licenses")) return "ABC license";

  if (normalized.startsWith("business_license")) return "Business license";

  if (normalized.startsWith("health_inspection")) return "Health permit";

  if (normalized.startsWith("building_permits")) return "Building permit";

  if (normalized.startsWith("press_coverage") || normalized === "media_feed") {
    return "Press article";
  }

  if (normalized.startsWith("instagram_analysis") || normalized.includes("instagram_profile")) {
    return "Instagram profile";
  }

  if (normalized.startsWith("skiptrace")) return "Verified contact lookup";

  if (normalized.startsWith("gemini_contact_enrichment")) return "Web lookup";

  if (normalized.startsWith("agentic_contact_search")) return "Web lookup";

  if (normalized === "web_research:official_website") return "Official website";

  if (normalized === "web_research" || normalized === "web_search") {
    if (notesLower.includes("instagram")) return "Instagram profile";

    return "Web research result";
  }

  if (normalized.startsWith("ca_sos")) return "CA Secretary of State";

  if (normalized.startsWith("fbn_filing")) return "FBN filing";

  const withoutPrefix = normalized.includes(":")
    ? normalized.slice(normalized.indexOf(":") + 1)
    : normalized;

  if (isPipelineSourceSlug(normalized) || isPipelineSourceSlug(withoutPrefix)) {
    return null;
  }

  // Remaining snake_case identifiers are pipeline names, not customer copy.
  if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(withoutPrefix)) {
    return null;
  }

  return withoutPrefix;
}

/** True when notes only carry a website URL already reflected in the source label. */
export function isWebsiteOnlyPhoneNote(notes: string | null | undefined): boolean {
  const value = cleanString(notes);

  return Boolean(value && WEBSITE_NOTE_RE.test(value));
}

/**
 * Customer-facing contact source. Hostnames stay as hostnames; pipeline
 * tokens like `web_check_20260823` are dropped so a stored URL or a
 * host-like source (`saltgrass.com`) can win.
 */
export function humanizeContactSourceLabel(
  value: string | null | undefined
): string | null {
  const text = value?.trim();

  if (!text) return null;

  if (/^https?:\/\//i.test(text)) return null;

  if (isSyntheticWebCheckSource(text) || isPipelineSourceSlug(text)) return null;
  const host = articleHostFromUrl(text);

  if (host) return host;

  const cleaned = text
    .split(":")[0]
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || isSyntheticWebCheckSource(cleaned) || isPipelineSourceSlug(cleaned)) {
    return null;
  }

  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

type ContactProvenanceFields = {
  source?: string | null;
  sources?: string[] | null;
  source_url?: string | null;
  source_title?: string | null;
  notes?: string | null;
};

export function formatContactProvenance(
  fields: ContactProvenanceFields
): string | null {
  const notes = cleanString(fields.notes);
  const url = cleanString(fields.source_url) || extractUrlFromNotes(notes);

  const rawSources = fields.sources?.length
    ? fields.sources
    : fields.source
      ? [fields.source]
      : [];

  if (url) {
    const fromUrl = provenanceFromUrl(url);

    if (fromUrl) return fromUrl;
  }

  for (const source of rawSources) {
    const host = articleHostFromUrl(source);

    if (host) return host;
  }

  const sourceTitle = cleanString(fields.source_title);

  if (sourceTitle && !isSyntheticWebCheckSource(sourceTitle)) {
    const titled = humanizeContactSourceLabel(sourceTitle);

    if (titled) return titled;
  }

  for (const source of rawSources) {
    const label = provenanceFromSource(source, notes);

    if (label) return label;
  }

  if (
    notes &&
    !GENERIC_NOTE_LABELS.has(notes.toLowerCase()) &&
    !isSyntheticWebCheckSource(notes)
  ) {
    return humanizeContactSourceLabel(notes) ?? notes;
  }

  return null;
}

/** Best-effort human label for where a phone number came from. */
export function formatPhoneProvenance(phone: RestaurantPhoneNumber): string | null {
  return formatContactProvenance(phone);
}

/** @deprecated Prefer formatPhoneProvenance — kept for callers passing source only. */
export function formatPhoneSourceLabel(
  source: string,
  notes?: string | null,
): string {
  return (
    provenanceFromUrl(extractUrlFromNotes(notes) || "") ||
    provenanceFromSource(source, notes) ||
    "Contact source"
  );
}

/** Subtitle under a phone: optional person name + where the number came from. */
export function formatPhoneContactSubtitle(phone: RestaurantPhoneNumber): string | null {
  const provenance = formatPhoneProvenance(phone);

  const parts = [phone.person_name, provenance].filter(
    (part): part is string => Boolean(part && String(part).trim()),
  );

  return parts.length ? parts.join(" · ") : null;
}

/** Hide notes already represented by the provenance subtitle. */
export function shouldDisplayPhoneNotes(phone: RestaurantPhoneNumber): boolean {
  const notes = cleanString(phone.notes);

  if (!notes) return false;

  if (isWebsiteOnlyPhoneNote(notes)) return false;

  if (AGENTIC_NOTE_RE.test(notes)) return false;

  if (GENERIC_NOTE_LABELS.has(notes.toLowerCase())) return false;

  if (HTTP_URL_RE.test(notes)) return false;
  const provenance = formatPhoneProvenance(phone);

  if (provenance && notes.toLowerCase() === provenance.toLowerCase()) return false;

  return true;
}

type PhoneRow = { number: string; record: Record<string, unknown> | null; observation: PhoneObservation };

function phoneRows(raw: unknown): PhoneRow[] {
  return parseArray(raw).flatMap((row) => {
    const record = asRecord(row);

    const number =
      typeof row === "string"
        ? normalizePhoneNumberText(row)
        : normalizePhoneNumberText(record?.number) ||
          normalizePhoneNumberText(record?.phone) ||
          normalizePhoneNumberText(record?.phone_number);

    if (!number) return [];

    const observation: PhoneObservation = {
      number,
      sources: normalizeSourceList(record?.source, record?.sources, record?.source_type),
      roleClass: isContactRoleClass(record?.role_class) ? record.role_class : null,
      descriptions: normalizeSourceList(
        record?.role, record?.roles, record?.contact_role, record?.contact_type, record?.company_name,
        record?.person_name, record?.person, record?.name, record?.label, record?.type, record?.notes
      ),
      verificationStatus: cleanString(record?.verification_status),
      rejected: Boolean(record?.revoked_at || record?.rejected_at || record?.rejected_reason || record?.accepted === false),
      candidate: record?.candidate === true,
    };

    return [{ number, record, observation }];
  });
}

/** Ten-digit numbers with an explicit rejection that no trusted observation clears. */
export function rejectedPhoneDigits(raw: unknown): Set<string> {
  const rows = phoneRows(raw);
  const kept = new Set(publishablePhones(rows).map(({ number }) => nationalDigits(number)));

  return new Set(rows.flatMap(({ number, observation }) => {
    const digits = nationalDigits(number);

    return digits && isRejectedPhone(observation) && !kept.has(digits) ? [digits] : [];
  }));
}

/**
 * The phones a customer may see, one per number. See `phone-gate.ts` for what
 * is left out. Safe to run twice: the server and the browser both call it.
 */
export function normalizePhoneNumbers(raw: unknown): RestaurantPhoneNumber[] {
  const merged = new Map<string, RestaurantPhoneNumber>();

  for (const { number, record } of publishablePhones(phoneRows(raw))) {
    const key = phoneKey(number) || number.toLowerCase();
    const existing = merged.get(key);

    const sources = normalizeSourceList(
      existing?.sources,
      existing?.source,
      record?.sources,
      record?.source
    );

    const personName =
      existing?.person_name ||
      cleanString(record?.person_name) ||
      cleanString(record?.person) ||
      cleanString(record?.name) ||
      cleanString(record?.full_name);

    const notes = existing?.notes || cleanString(record?.notes);
    const sourceUrl = existing?.source_url || cleanString(record?.source_url);
    const sourceTitle = existing?.source_title || cleanString(record?.source_title);
    const sourceType = existing?.source_type || cleanString(record?.source_type);

    const verificationStatus =
      existing?.verification_status || cleanString(record?.verification_status);

    merged.set(key, {
      attribution_sources: [
        ...(existing?.attribution_sources ?? []),
        ...(Array.isArray(record?.attribution_sources) ? record.attribution_sources : []),
        ...(cleanString(record?.source_url) ? [{url:cleanString(record?.source_url)!,label:cleanString(record?.source_title)||""}] : []),
      ],
      number: existing?.number || number,
      ...((existing?.company_name || cleanString(record?.company_name)) ? {company_name: existing?.company_name || cleanString(record?.company_name)} : {}),
      role: existing?.role || cleanString(record?.role),
      roles: normalizeSourceList(existing?.roles, existing?.role, record?.roles, record?.role),
      contact_type: existing?.contact_type || cleanString(record?.contact_type),
      location_scope: existing?.location_scope || cleanString(record?.location_scope),
      is_outreach_contact: existing?.is_outreach_contact === false || record?.is_outreach_contact === false ? false : undefined,
      source: sources[0] || existing?.source || cleanString(record?.source),
      sources: sources.length ? sources : undefined,
      person_name: personName || null,
      notes: notes || null,
      source_url: sourceUrl || null,
      source_title: sourceTitle || null,
      source_type: sourceType || null,
      verification_status: verificationStatus || null,
      // The first labelled observation of a number keeps its role and provenance.
      ...(existing?.role_class ? contactRoleFields(existing as unknown as Record<string, unknown>) : contactRoleFields(record)),
    });
  }

  return Array.from(merged.values());
}
