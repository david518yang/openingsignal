type JsonRecord = Record<string, unknown>;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asDigitString(value: unknown): string | null {
  if (typeof value === "string") {
    const text = value.trim();

    return /^\d+$/.test(text) ? text : null;
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isSafeInteger(value)
  ) {
    return String(value);
  }

  return null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function extractStreetAddress(
  rawAddress: unknown,
  city?: unknown,
  state?: unknown,
  zip?: unknown
): string {
  const address = toText(rawAddress);

  if (!address) return "";

  const parts = [city, state, zip].flatMap((value) => {
    const part = toText(value);

    return part ? [escapeRegExp(part)] : [];
  });

  if (parts.length === 0) return address;

  const suffixPattern = new RegExp(
    "(?:^|[,\\s]+)" + parts.join("[,\\s]+") + "\\s*$",
    "i"
  );

  return address
    .replace(suffixPattern, "")
    .replace(/,\s*$/, "")
    .trim();
}

export function hasStreetAddress(
  rawAddress: unknown,
  city?: unknown,
  state?: unknown,
  zip?: unknown
): boolean {
  const street = extractStreetAddress(rawAddress, city, state, zip);

  if (!street) return false;

  const hasStreetNumber = /\b\d{1,7}(?:-\d{1,7})?\s+[a-z0-9]/i.test(street);

  const hasStreetSuffix =
    /\b(aly|alley|ave|avenue|blvd|boulevard|cir|circle|ct|court|dr|drive|hwy|highway|ln|lane|loop|mall|pike|pl|place|pkwy|parkway|rd|road|row|sq|square|st|street|ter|terrace|trl|trail|way)\b/i.test(
      street
    );

  return hasStreetNumber || hasStreetSuffix;
}

export function formatDisplayAddress(
  rawAddress: unknown,
  city?: unknown,
  state?: unknown,
  zip?: unknown,
  options?: { includeZip?: boolean }
): string | null {
  if (!hasStreetAddress(rawAddress, city, state, zip)) return null;

  const street = extractStreetAddress(rawAddress, city, state, zip);
  const cityText = toText(city);
  const stateText = toText(state);
  const zipText = toText(zip);
  const includeZip = options?.includeZip ?? !zipText.includes(",");
  const parts = [street, cityText, stateText, ...(includeZip ? [zipText] : [])];
  const formatted = parts.flatMap((part) => part.trim() || []).join(", ");

  return formatted || null;
}

export function hasVerifiedGoogleMapsPlace(record: unknown): boolean {
  if (!record || typeof record !== "object") return false;
  const googleMaps = record as JsonRecord;

  if (googleMaps.found === false || googleMaps.found === "false") return false;

  if (asString(googleMaps.invalidated_reason)) return false;

  return Boolean(
    asString(googleMaps.place_id) ||
      asString(googleMaps.google_maps_url) ||
      asString(googleMaps.url) ||
      asString(googleMaps.maps_url) ||
      asDigitString(googleMaps.cid) != null
  );
}

export function getGoogleMapsUrl(
  record: unknown,
  queryName?: string | null
): string | null {
  if (!hasVerifiedGoogleMapsPlace(record)) return null;
  const googleMaps = record as JsonRecord;

  const stored =
    asString(googleMaps.google_maps_url) ??
    asString(googleMaps.url) ??
    asString(googleMaps.maps_url);

  if (stored) return stored;

  const cid = asDigitString(googleMaps.cid);

  if (cid) return `https://www.google.com/maps?cid=${encodeURIComponent(cid)}`;

  const placeId = asString(googleMaps.place_id);

  if (!placeId) return null;
  const query = queryName?.trim() || asString(googleMaps.name) || "restaurant";

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${encodeURIComponent(placeId)}`;
}

export function hasValidCoordinates(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    !(lat === 0 && lon === 0)
  );
}

export function hasMappableLocation(options: {
  lat: unknown;
  lon: unknown;
  address?: unknown;
  city?: unknown;
  state?: unknown;
  zip?: unknown;
  googleMaps?: unknown;
}): boolean {
  return (
    hasValidCoordinates(options.lat, options.lon) &&
    (hasStreetAddress(options.address, options.city, options.state, options.zip) ||
      hasVerifiedGoogleMapsPlace(options.googleMaps))
  );
}
