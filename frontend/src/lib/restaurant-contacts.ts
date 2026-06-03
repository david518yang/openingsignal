export type RestaurantEmail = {
  address?: string | null;
  source?: string | null;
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
