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

function isRestaurantEmail(value: unknown): value is RestaurantEmail {
  return !!value && typeof value === "object";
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

  if (Array.isArray(raw)) {
    return raw.filter(isRestaurantEmail);
  }

  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isRestaurantEmail) : [];
    } catch {
      return [];
    }
  }

  return [];
}

export function normalizePhoneNumbers(raw: unknown): RestaurantPhoneNumber[] {
  const rows = parseArray(raw);
  const merged = new Map<string, RestaurantPhoneNumber>();

  for (const row of rows) {
    const record = asRecord(row);
    const number =
      typeof row === "string"
        ? row.trim()
        : cleanString(record?.number) ||
          cleanString(record?.phone) ||
          cleanString(record?.phone_number);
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
