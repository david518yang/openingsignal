import { homeLead } from "@/lib/home-based-lead";
import type { Json, JsonObject } from "@/lib/public-lead";
import { isRecordLink, withoutRecordLinks } from "@/lib/record-links";

/**
 * Takes a private person's street out of a proven home lead before it leaves
 * the server. The backend already does this when it writes the row
 * (`scripts/lib/home_based_leads.py`); this is the guard for a row it missed.
 * City, state, ZIP and a pin rounded to about 1 km stay.
 */

/** Names of fields that hold a place: `business_address`, `location_street_name`, `lat`. Not `email_address`. */
export const PLACE_FIELD =
  /(?<!e-?mail[ _-]?)address|street|place_?id|(?:^|_)(?:lat|lng|lon|long|latitude|longitude|coordinates?|geometry|geocode|geo|apn|ain|block|parcel(?:_\w+)?)$/i;

const MAP_LINK = /maps\.google|google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app|streetview/i;

const HOME_TEXT = "a home address";

const DIRECTIONS = new Set(["n", "s", "e", "w", "ne", "nw", "se", "sw", "north", "south", "east", "west"]);

const SUFFIX =
  "street|st|avenue|ave|av|boulevard|blvd|road|rd|drive|dr|lane|ln|court|ct|circle|cir|way|place|pl|terrace|ter|parkway|pkwy|highway|hwy|crossing|xing|trail|trl|loop";

const UNIT = String.raw`(?:,?\s*(?:(?:apt|unit|suite|ste)\b\.?\s*#?\s*[\w-]+|#\s*[\w-]+))?`;

const capital = (word: string): string => `${word[0].toUpperCase()}${word.slice(1)}|${word.toUpperCase()}`;

/** "418 N. Alder Street #2" in any text. Capitals only, so "2 trucks in place" stays. */
export const ANY_STREET = new RegExp(
  String.raw`\b\d+[A-Z]?\s+(?:[A-Z0-9][\w.'-]*\s+){1,4}?(?:${SUFFIX.split("|").map(capital).join("|")})\b\.?` +
    UNIT.replace("apt|unit|suite|ste", "[Aa]pt|APT|[Uu]nit|UNIT|[Ss]uite|SUITE|[Ss]te|STE"),
  "g"
);

/** The lead's own street, however it is written: house number, then the first word of the name. */
function ownStreet(address: string): RegExp | null {
  const [house, ...words] = address.split(",")[0].match(/[\w/]+/g) ?? [];
  const name = words.find((word) => !DIRECTIONS.has(word.toLowerCase()) && !/^\d\/\d$/.test(word));

  if (!house || !/^\d/.test(house) || !name) return null;

  // Both are runs of \w and "/", so neither holds a character with a meaning in a pattern.
  return new RegExp(
    String.raw`\b${house}\b[^\n;|]{0,14}?\b${name}\b(?:\.?\s+(?:${SUFFIX})\b\.?)*${UNIT}`,
    "gi"
  );
}

const isObject = (value: Json): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Every street written in a place field, at any depth. */
function streetsIn(value: Json, inPlaceField = false): string[] {
  if (typeof value === "string") return inPlaceField ? [value] : [];

  if (Array.isArray(value)) return value.flatMap((item) => streetsIn(item, inPlaceField));

  if (!isObject(value)) return [];

  return Object.entries(value).flatMap(([key, child]) => streetsIn(child, PLACE_FIELD.test(key)));
}

const isLinkText = (text: string): boolean => /^\s*https?:\/\//i.test(text);

/** A link writes the space as `%20`, `+`, `-` or `_`. */
const linkWords = (link: string): string => link.replace(/%20|%2C|[+_-]/gi, " ");

function cleanText(text: string, streets: readonly RegExp[]): string | undefined {
  const cleaned = (from: string): string =>
    streets.reduce((kept, street) => kept.replace(street, HOME_TEXT), from);

  if (!isLinkText(text)) return cleaned(withoutRecordLinks(text));

  const words = linkWords(text);

  return MAP_LINK.test(text) || isRecordLink(text) || cleaned(words) !== words ? undefined : text;
}

function withoutPlace(value: Json, streets: readonly RegExp[]): Json {
  if (typeof value === "string") return cleanText(value, streets);

  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const kept = withoutPlace(item, streets);

      return kept === undefined ? [] : [kept];
    });
  }

  if (!isObject(value)) return value;

  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) => {
      const kept = PLACE_FIELD.test(key) ? undefined : withoutPlace(child, streets);

      return kept === undefined ? [] : [[key, kept]];
    })
  );
}

const textOf = (value: Json): string | undefined => (typeof value === "string" ? value : undefined);

const rounded = (value: Json): number | null =>
  typeof value === "number" ? Math.round(value * 100) / 100 : null;

/** `lead` without its street when it is a proven home lead; every other lead comes back as it is. */
export function withoutHomeStreet(lead: JsonObject): JsonObject {
  // The last four digits of a ZIP+4 name one side of one block.
  const zip = textOf(lead.zip_code)?.trim().slice(0, 5);

  const home = homeLead({
    tags: Array.isArray(lead.tags) ? lead.tags.flatMap((tag) => (typeof tag === "string" ? [tag] : [])) : [],
    city: textOf(lead.city),
    state: textOf(lead.state),
    zip_code: zip,
  });

  if (!home) return lead;

  const streets = [
    ...streetsIn(lead).flatMap((address) => {
      const street = ownStreet(address);

      return street ? [street] : [];
    }),
    ANY_STREET,
  ];

  const { address, address_details: _details, lat, lon, tags, zip_code, ...rest } = lead;
  const out: JsonObject = { ...rest };
  const cleaned = withoutPlace(out, streets);
  const kept: JsonObject = isObject(cleaned) ? cleaned : {};
  kept.tags = tags;

  if (address !== undefined) kept.address = home.locationLine;

  if (zip_code !== undefined) kept.zip_code = zip ?? null;

  if (lat !== undefined) kept.lat = rounded(lat);

  if (lon !== undefined) kept.lon = rounded(lon);

  return kept;
}
