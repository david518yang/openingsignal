function normalizeSignalToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
}

export function getRestaurantSignalStatus(value: unknown): string | null {
  if (typeof value === "string") {
    const normalized = normalizeSignalToken(value);

    return normalized.length > 0 ? normalized : null;
  }

  if (typeof value === "boolean") {
    return value ? "present" : null;
  }

  if (typeof value === "number") {
    return value !== 0 ? "present" : null;
  }

  return null;
}

export function hasRestaurantSignal(value: unknown): boolean {
  return getRestaurantSignalStatus(value) !== null;
}

export function restaurantSignalMatches(
  value: unknown,
  expected: string[]
): boolean {
  const status = getRestaurantSignalStatus(value);

  if (!status) return false;

  const allowed = new Set(expected.map(normalizeSignalToken));

  return allowed.has(status);
}

export function formatRestaurantSignalLabel(value: unknown): string | null {
  const status = getRestaurantSignalStatus(value);

  if (!status) return null;

  if (status === "present") return "Present";

  return status.replace(/-/g, " ").replace(/\b\w/g, (match) => match.toUpperCase());
}

export function hasAlcoholLicenseSignal(value: unknown): boolean {
  return hasRestaurantSignal(value);
}
