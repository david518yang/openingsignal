export type RestaurantEmail = {
  address?: string | null;
  source?: string | null;
  person_name?: string | null;
  notes?: string | null;
};

export type RestaurantPhoneNumber = {
  number: string;
  source?: string | null;
  sources?: string[];
  person_name?: string | null;
  notes?: string | null;
};

type RawEmail = {
  address?: unknown;
  email?: unknown;
  source?: unknown;
  person_name?: unknown;
  person?: unknown;
  notes?: unknown;
  label?: unknown;
  type?: unknown;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

// Some legacy/hard-locked rows store {email, person, label} or {email, type}.
// Map either to the canonical {address, person_name, notes, source} shape.
function coerceEmail(raw: unknown): RestaurantEmail | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as RawEmail;
  const address = asString(r.address) ?? asString(r.email);
  if (!address) return null;
  return {
    address,
    person_name: asString(r.person_name) ?? asString(r.person),
    source: asString(r.source),
    notes: asString(r.notes) ?? asString(r.label) ?? asString(r.type),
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

  const digits = number.replace(/\D/g, "");
  if (digits.length < 7) return null;

  return number;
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

const WEBSITE_NOTE_RE = /^website:\s*https?:\/\//i;

/** True when notes only carry a website URL already reflected in the source label. */
export function isWebsiteOnlyPhoneNote(notes: string | null | undefined): boolean {
  const value = cleanString(notes);
  return Boolean(value && WEBSITE_NOTE_RE.test(value));
}

/** Human-readable label for a phone `source` (+ optional notes hint). */
export function formatPhoneSourceLabel(
  source: string,
  notes?: string | null,
): string {
  const normalized = source.trim().toLowerCase();
  const notesLower = (notes || "").trim().toLowerCase();

  if (
    normalized.startsWith("web_presence") ||
    notesLower.startsWith("website:") ||
    notesLower.includes("official website")
  ) {
    return "Official website";
  }
  if (normalized === "google_maps") return "Google Maps";
  if (normalized.startsWith("agentic_contact_search")) return "Web search";
  if (normalized === "web_research" || normalized === "web_search") {
    return "Web search";
  }
  if (normalized.startsWith("abc_licenses")) return "ABC license";
  if (normalized.startsWith("business_license")) return "Business license";
  if (normalized.startsWith("health_inspection")) return "Health permit";
  if (normalized.startsWith("skiptrace")) return "Contact lookup";

  const withoutPrefix = normalized.includes(":")
    ? normalized.slice(normalized.indexOf(":") + 1)
    : normalized;
  return withoutPrefix
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Subtitle under a phone: optional person name + formatted source labels. */
export function formatPhoneContactSubtitle(phone: RestaurantPhoneNumber): string | null {
  const rawSources = phone.sources?.length
    ? phone.sources
    : phone.source
      ? [phone.source]
      : [];
  const labels = Array.from(
    new Set(rawSources.map((source) => formatPhoneSourceLabel(source, phone.notes))),
  );
  const parts = [phone.person_name, ...labels].filter(
    (part): part is string => Boolean(part && String(part).trim()),
  );
  return parts.length ? parts.join(" · ") : null;
}

export function normalizePhoneNumbers(raw: unknown): RestaurantPhoneNumber[] {
  const rows = parseArray(raw);
  const merged = new Map<string, RestaurantPhoneNumber>();

  for (const row of rows) {
    const record = asRecord(row);
    const number =
      typeof row === "string"
        ? normalizePhoneNumberText(row)
        : normalizePhoneNumberText(record?.number) ||
          normalizePhoneNumberText(record?.phone) ||
          normalizePhoneNumberText(record?.phone_number);
    if (!number) continue;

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
      cleanString(record?.name) ||
      cleanString(record?.full_name);
    const notes = existing?.notes || cleanString(record?.notes);

    merged.set(key, {
      number: existing?.number || number,
      source: sources[0] || existing?.source || cleanString(record?.source),
      sources: sources.length ? sources : undefined,
      person_name: personName || null,
      notes: notes || null,
    });
  }

  return Array.from(merged.values());
}
