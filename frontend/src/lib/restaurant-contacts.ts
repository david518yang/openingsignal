export type RestaurantEmail = {
  address?: string | null;
  source?: string | null;
  person_name?: string | null;
  notes?: string | null;
};

function isRestaurantEmail(value: unknown): value is RestaurantEmail {
  return !!value && typeof value === "object";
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
