import {
  formatPhoneProvenance,
  normalizeOutreachEmails,
  normalizePhoneNumbers,
} from "@/lib/restaurant-contacts";
import { readContactRole, type ContactRole } from "@/lib/contact-roles";

export type ContactSource = { label: string; url: string | null };

export type AttributedContact = {
  kind: "phone" | "email";
  value: string;
  names: string[];
  companies?: string[];
  roles: string[];
  sources: ContactSource[];
  /** Raw source slugs and types recorded on the channel, for plain-word source labels. */
  origins?: string[];
  /** Stored `contact_type` values, for the line's contact type. */
  contactTypes?: string[];
  /** A phone that no observation confirms: every one is stored as `verification_status: unverified`. */
  unverified?: boolean;
  /** Backend role class, confidence and provenance of the first labelled entry. */
  contactRole?: ContactRole;
};

/** Role marker for a channel stored with `is_outreach_contact: false`. */
const HELD_ROLE = "Not an outreach contact";

/** Held back from outreach upstream: shown in the detail panel, never counted as a way to reach the lead. */
export function isHeldContact(contact: { roles: string[] }): boolean {
  return contact.roles.includes(HELD_ROLE);
}

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const array = (v: unknown): unknown[] => {
  if (Array.isArray(v)) return v;

  if (typeof v === "string") {
    try {
      return array(JSON.parse(v));
    } catch {
      return [];
    }
  }

  return [];
};

export function contactKey(kind: "phone" | "email", value: string): string {
  if (kind === "email") return value.trim().toLowerCase();
  const digits = value.replace(/\D/g, "");

  return digits.length === 11 && digits.startsWith("1")
    ? digits.slice(1)
    : digits;
}

export function contactSourceUrl(value: unknown): string | null {
  const candidate = text(value);

  if (!/^https?:\/\//i.test(candidate)) return null;

  try {
    const url = new URL(candidate);

    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}

function urlsInText(value: unknown): string[] {
  return (text(value).match(/https?:\/\/[^\s<>"']+/gi) ?? [])
    .map((v) => contactSourceUrl(v.replace(/[),.;]+$/, "")))
    .filter((v): v is string => !!v);
}

function namesOf(value: Record<string, unknown>, person = false): string[] {
  const name =
    text(value.person_name) ||
    text(value.person) ||
    (person ? text(value.name) || text(value.full_name) : "");

  return name && !/^(unknown( person)?|n\/?a|none|owner|contact)$/i.test(name)
    ? [name]
    : [];
}

function sourceOf(
  value: Record<string, unknown>,
  fallback = "",
): ContactSource[] {
  const urls = [
    value.source_url,
    value.source_record_url,
    value.fetch_url,
    value.pdf_url,
    value.detail_url,
    value.article_url,
    value.url,
    ...array(value.source_urls),
  ].flatMap((url) => contactSourceUrl(url) || []);

  urls.push(...urlsInText(value.notes), ...urlsInText(value.source));

  const label = formatPhoneProvenance({
    number: "",
    source: text(value.source) || fallback,
    source_title: text(value.source_title),
    source_url: urls[0],
    sources: array(value.sources).filter(
      (v): v is string => typeof v === "string",
    ),
  });

  const output: ContactSource[] = urls.map((url) => ({
    url,
    label:
      text(value.source_title) || new URL(url).hostname.replace(/^www\./, ""),
  }));

  if (!output.length) {
    if (label) output.push({ url: null, label });

    for (const source of array(value.sources)) {
      const sourceLabel = formatPhoneProvenance({
        number: "",
        source: text(source),
      });

      if (sourceLabel && !output.some((item) => item.label === sourceLabel)) {
        output.push({ url: null, label: sourceLabel });
      }
    }
  }

  for (const raw of array(value.attribution_sources)) {
    const r = record(raw),
      // Backend evidence rows retain source_url; older frontend rows use url.
      // Both are explicit provenance values, so never infer a URL from a slug.
      url = contactSourceUrl(r.url) ?? contactSourceUrl(r.source_url),
      label = text(r.label) || text(r.source_title);

    if (url || label)
      output.push({ url, label: label || new URL(url!).hostname });
  }

  return output;
}

function merge(
  target: AttributedContact,
  names: string[],
  sources: ContactSource[],
  roles: string[] = [],
) {
  for (const role of roles)
    if (role && !target.roles.includes(role)) target.roles.push(role);

  for (const name of names)
    if (!target.names.some((n) => n.toLowerCase() === name.toLowerCase()))
      target.names.push(name);

  for (const source of sources)
    if (
      !target.sources.some((s) =>
        source.url ? s.url === source.url : !s.url && s.label === source.label,
      )
    )
      target.sources.push(source);
}

/** Recover attribution only for already-attached exact contacts, never new contacts.
 * Walk explicit contact fields, not page prose, search candidates or copied lead context.
 * A source URL must belong to the contact's record or its enclosing source document.
 */
export function attributeContacts(input: {
  phone_numbers?: unknown;
  emails?: unknown;
  evidence?: unknown;
}): AttributedContact[] {
  const found = new Map<string, AttributedContact>();

  function attached(
    kind: "phone" | "email",
    value: string,
    raw: Record<string, unknown>,
  ) {
    const key = `${kind}:${contactKey(kind, value)}`;
    let item = found.get(key);

    if (!item) {
      item = { kind, value, names: [], roles: [], sources: [], origins: [] };
      found.set(key, item);
    }

    for (const origin of [text(raw.source), text(raw.source_type), ...array(raw.sources).map(text)]) {
      if (origin && !item.origins?.includes(origin)) (item.origins ??= []).push(origin);
    }

    const unverified = text(raw.verification_status).toLowerCase() === "unverified";
    item.unverified = unverified && item.unverified !== false;
    const role = readContactRole(raw);

    if (role && !item.contactRole) item.contactRole = role;
    const storedType = text(raw.contact_type);

    if (storedType && !item.contactTypes?.includes(storedType)) (item.contactTypes ??= []).push(storedType);
    // Company attribution is not a person identity or an owner assertion.
    const company = text(raw.company_name);

    if (company && !(item.companies ?? []).some(name => name.toLowerCase() === company.toLowerCase())) {
      (item.companies ??= []).push(company);
    }

    merge(
      item,
      namesOf(raw),
      sourceOf(raw),
      [text(raw.role), text(raw.contact_type), ...(raw.location_scope === "other_location" ? ["Other location"] : []), ...(raw.is_outreach_contact === false ? [HELD_ROLE] : []), ...(kind === "email" && text(raw.verification_status).toLowerCase() === "unverified" ? ["Unverified"] : []), ...array(raw.roles).map(text), ...(text(raw.notes).toLowerCase() === "property_owner" ? ["Property owner"] : [])].filter(Boolean),
    );
  }

  // One rejected observation blocks a number, so judge the whole list first.
  const publishable = new Set(
    normalizePhoneNumbers(input.phone_numbers).map((phone) => contactKey("phone", phone.number)),
  );

  // Read each entry separately so deduplication cannot discard its second URL.
  for (const raw of array(input.phone_numbers))
    for (const phone of normalizePhoneNumbers([raw]))
      if (publishable.has(contactKey("phone", phone.number)))
        attached("phone", phone.number, { ...record(raw), ...phone });

  for (const email of normalizeOutreachEmails(input.emails))
    if (email.address)
      attached("email", email.address, email as Record<string, unknown>);

  const contactFields: Record<string, "phone" | "email"> = {
    phone: "phone",
    phones: "phone",
    phone_number: "phone",
    phone_numbers: "phone",
    email: "email",
    emails: "email",
    email_address: "email",
  };

  const containers = new Set([
    "record",
    "records",
    "extraction",
    "website_scrape",
    "contact_info",
    "contacts",
    "people",
    "owners",
    "officers",
    "documents",
  ]);

  function walk(
    raw: unknown,
    source: string,
    inherited: ContactSource[] = [],
    depth = 0,
    person = false,
  ) {
    if (depth > 6) return;

    if (Array.isArray(raw)) {
      for (const r of raw) walk(r, source, inherited, depth + 1, person);

      return;
    }

    const r = record(raw);

    if (
      text(r._method).startsWith("thin_web_enrich") ||
      ["kill", "keep"].includes(text(record(r.classification).decision)) ||
      (text(record(r.evidence_gate).relevance) && text(record(r.evidence_gate).relevance) !== "evidence") ||
      ["stale_historical", "superseded_by_newer"].includes(text(r.freshness_state)) ||
      r.revoked_at ||
      r.rejected_at ||
      r.rejected_reason ||
      r.found === false ||
      r.accepted === false ||
      r.same_location === false
    )
      return;

    const own = sourceOf(r, source),
      sources = own.some((s) => s.url)
        ? own
        : inherited.length
          ? inherited
          : own;

    for (const [field, kind] of Object.entries(contactFields)) {
      const v = r[field];

      for (const entry of Array.isArray(v) ? v : [v]) {
        const e = record(entry);

        const value =
          typeof entry === "string"
            ? entry
            : text(
                kind === "phone"
                  ? e.number || e.phone || e.phone_number
                  : e.address || e.email || e.email_address,
              );

        if (!value) continue;
        const target = found.get(`${kind}:${contactKey(kind, value)}`);

        if (!target) continue;

        if (
          e.revoked_at ||
          e.rejected_at ||
          e.rejected_reason ||
          e.accepted === false ||
          e.found === false ||
          e.same_location === false
        )
          continue;
        const explicit = sourceOf(e);
        merge(
          target,
          [...namesOf(r, person), ...namesOf(e, true)],
          explicit.some((s) => s.url) ? explicit : [...sources, ...explicit],
          [
            text(r.role),
            ...array(r.roles).map(text),
            text(e.role),
            ...array(e.roles).map(text),
          ].filter(Boolean),
        );
      }
    }

    for (const key of Array.from(containers))
      if (r[key])
        walk(
          r[key],
          source,
          sources,
          depth + 1,
          ["people", "owners", "officers", "contacts"].includes(key),
        );
  }

  for (const [source, payload] of Object.entries(
    Array.isArray(record(input).contact_attribution)
      ? {}
      : record(input.evidence),
  )) {
    if (
      /manual_|triage|audit|round|reverify_attempt|skiptrace|enrichment|contact_search/i.test(
        source,
      )
    )
      continue;
    walk(payload, source);
  }

  // The detail API recovers from the original accepted records, before evidence
  // envelopes are flattened for display. Merge only the matching attached value.
  for (const raw of array(record(input).contact_attribution)) {
    const r = record(raw),
      kind = r.kind;

    if (kind !== "phone" && kind !== "email") continue;
    const target = found.get(`${kind}:${contactKey(kind, text(r.value))}`);

    if (target)
      merge(
        target,
        array(r.names).map(text).filter(Boolean),
        sourceOf({ attribution_sources: r.sources }),
        array(r.roles).map(text).filter(Boolean),
      );
  }

  return Array.from(found.values());
}
